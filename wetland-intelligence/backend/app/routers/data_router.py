"""Data Management: CSV & GeoJSON upload, validation, search/filter, and sample templates."""

import csv
from datetime import date, datetime
import io
import json
from pathlib import Path
from fastapi import APIRouter, Depends, File, Form, HTTPException, Query, Response, UploadFile, status
from sqlalchemy.orm import Session

from app.alert_engine import evaluate_wetland_thresholds
from app.auth import get_current_user
from app.database import get_db
from app.gis_engine import validate_and_normalize_geojson_geometry
from app.models import (
    UploadedDataset,
    User,
    VegetationObservation,
    WaterQualityObservation,
    Wetland,
)
from app.routers.monitoring_router import _compute_wqi

router = APIRouter(prefix="/api/data", tags=["Data Management"])

SAMPLE_DIR = Path(__file__).resolve().parents[2] / "sample_datasets"


@router.get("/datasets")
def list_datasets(
    search: str = Query(default=""),
    dataset_format: str = Query(default="All"),
    db: Session = Depends(get_db),
):
    query = db.query(UploadedDataset)
    if search.strip():
        query = query.filter(UploadedDataset.dataset_name.ilike(f"%{search.strip()}%"))
    if dataset_format != "All":
        query = query.filter(UploadedDataset.dataset_format == dataset_format)
    rows = query.order_by(UploadedDataset.uploaded_at.desc()).all()
    return {
        "items": [
            {
                "id": d.id,
                "dataset_name": d.dataset_name,
                "dataset_format": d.dataset_format,
                "target_module": d.target_module,
                "record_count": d.record_count,
                "validation_status": d.validation_status,
                "validation_notes": d.validation_notes,
                "source_citation": d.source_citation,
                "is_demonstration_data": d.is_demonstration_data,
                "uploaded_at": d.uploaded_at.isoformat(),
            }
            for d in rows
        ]
    }


@router.post("/upload-csv", status_code=status.HTTP_201_CREATED)
async def upload_csv_dataset(
    file: UploadFile = File(...),
    target_module: str = Form(...),  # water_quality | vegetation
    source_citation: str = Form("Uploaded CSV Dataset"),
    is_demonstration_data: bool = Form(True),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    if target_module not in {"water_quality", "vegetation"}:
        raise HTTPException(
            status_code=400,
            detail="target_module must be 'water_quality' or 'vegetation'.",
        )

    raw_bytes = await file.read()
    try:
        text = raw_bytes.decode("utf-8-sig")
    except UnicodeDecodeError as exc:
        raise HTTPException(status_code=400, detail="CSV file must be UTF-8 encoded.") from exc

    reader = csv.DictReader(io.StringIO(text))
    rows = list(reader)
    if not rows:
        raise HTTPException(status_code=400, detail="Uploaded CSV contains no data rows.")

    wetland_by_code = {w.code: w for w in db.query(Wetland).all()}
    wetland_by_id = {str(w.id): w for w in db.query(Wetland).all()}
    ingested = 0
    errors: list[str] = []

    for idx, row in enumerate(rows, start=2):
        w_key = (row.get("wetland_code") or row.get("wetland_id") or "").strip()
        wetland = wetland_by_code.get(w_key) or wetland_by_id.get(w_key)
        if not wetland:
            errors.append(f"Row {idx}: unknown wetland '{w_key}'")
            continue

        try:
            rec_date = datetime.strptime(row["recorded_date"].strip(), "%Y-%m-%d").date()
            if target_module == "water_quality":
                ph = float(row["ph"])
                do_val = float(row["dissolved_oxygen_mg_l"])
                turb = float(row["turbidity_ntu"])
                no3 = float(row["nitrate_mg_l"])
                po4 = float(row["phosphate_mg_l"])
                temp = float(row["water_temp_c"])
                if not (0 <= ph <= 14):
                    raise ValueError("pH out of 0-14 bounds")
                score, cls = _compute_wqi(ph, do_val, turb, no3, po4)
                db.add(
                    WaterQualityObservation(
                        wetland_id=wetland.id,
                        recorded_date=rec_date,
                        station_name=(row.get("station_name") or "CSV-Station").strip(),
                        ph=ph,
                        dissolved_oxygen_mg_l=do_val,
                        turbidity_ntu=turb,
                        nitrate_mg_l=no3,
                        phosphate_mg_l=po4,
                        water_temp_c=temp,
                        water_quality_score=score,
                        pollution_classification=cls,
                        data_source=source_citation,
                        is_demonstration_data=is_demonstration_data,
                    )
                )
                wetland.water_quality_score = score
                wetland.latest_dataset_date = max(wetland.latest_dataset_date, rec_date)
                evaluate_wetland_thresholds(wetland, db)
            else:
                cov = float(row["coverage_pct"])
                ndvi = float(row["ndvi_mean"])
                if not (0 <= cov <= 100) or not (-1 <= ndvi <= 1):
                    raise ValueError("Vegetation metrics out of bounds")
                db.add(
                    VegetationObservation(
                        wetland_id=wetland.id,
                        recorded_date=rec_date,
                        season=(row.get("season") or "Observed").strip(),
                        coverage_pct=cov,
                        vegetation_loss_pct=float(row.get("vegetation_loss_pct") or 0.0),
                        vegetation_recovery_pct=float(row.get("vegetation_recovery_pct") or 0.0),
                        ndvi_mean=ndvi,
                        dominant_species=row.get("dominant_species"),
                        satellite_source=source_citation,
                        spatial_resolution_m=float(row.get("spatial_resolution_m") or 10.0),
                        is_demonstration_data=is_demonstration_data,
                    )
                )
                wetland.vegetation_ndvi = ndvi
                wetland.latest_dataset_date = max(wetland.latest_dataset_date, rec_date)
                evaluate_wetland_thresholds(wetland, db)
            ingested += 1
        except Exception as exc:
            errors.append(f"Row {idx}: {exc}")

    status_label = "Validated" if ingested > 0 and not errors else ("Partial" if ingested > 0 else "Failed")
    dataset_log = UploadedDataset(
        dataset_name=file.filename or "upload.csv",
        dataset_format="CSV",
        target_module=target_module,
        record_count=ingested,
        validation_status=status_label,
        validation_notes="; ".join(errors[:5]) if errors else "All rows validated and ingested.",
        source_citation=source_citation,
        is_demonstration_data=is_demonstration_data,
        uploaded_by=current_user.id,
    )
    db.add(dataset_log)
    db.commit()

    if ingested == 0:
        raise HTTPException(status_code=400, detail=f"CSV validation failed: {'; '.join(errors[:5])}")

    return {
        "dataset_id": dataset_log.id,
        "ingested_records": ingested,
        "validation_status": status_label,
        "warnings": errors[:10],
    }


@router.post("/upload-geojson", status_code=status.HTTP_201_CREATED)
async def upload_geojson_dataset(
    file: UploadFile = File(...),
    source_citation: str = Form("Uploaded GeoJSON Boundary"),
    is_demonstration_data: bool = Form(True),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    raw_bytes = await file.read()
    try:
        parsed = json.loads(raw_bytes.decode("utf-8"))
    except Exception as exc:
        raise HTTPException(status_code=400, detail=f"Invalid GeoJSON file: {exc}") from exc

    features = (
        parsed.get("features", [])
        if parsed.get("type") == "FeatureCollection"
        else ([parsed] if parsed.get("type") == "Feature" else [])
    )
    if not features:
        raise HTTPException(status_code=400, detail="GeoJSON must be a Feature or FeatureCollection.")

    updated_or_created = 0
    errors: list[str] = []

    for idx, feat in enumerate(features, start=1):
        props = feat.get("properties") or {}
        geom_str = json.dumps(feat.get("geometry") or {})
        ok, norm_geom, meta = validate_and_normalize_geojson_geometry(geom_str)
        if not ok:
            errors.append(f"Feature {idx}: {norm_geom}")
            continue

        code = str(props.get("code") or f"WL-GEO-{idx:03d}").strip()
        existing = db.query(Wetland).filter(Wetland.code == code).first()
        if existing:
            existing.boundary_geojson = norm_geom
            existing.latitude = meta["centroid_lat"]
            existing.longitude = meta["centroid_lon"]
            if props.get("area_km2"):
                existing.area_km2 = float(props["area_km2"])
            existing.data_source = source_citation
            existing.is_demonstration_data = is_demonstration_data
        else:
            name = str(props.get("name") or f"Imported Wetland {code}").strip()
            area = float(props.get("area_km2") or max(meta["approx_area_km2"], 1.0))
            db.add(
                Wetland(
                    code=code,
                    name=name,
                    ramsar_id=props.get("ramsar_id"),
                    country=str(props.get("country") or "Unknown"),
                    state_province=props.get("state_province"),
                    nearest_city=props.get("nearest_city"),
                    region=str(props.get("region") or "Global"),
                    wetland_type=str(props.get("wetland_type") or "Inland Wetland"),
                    protection_status=str(props.get("protection_status") or "Monitored Boundary"),
                    latitude=meta["centroid_lat"],
                    longitude=meta["centroid_lon"],
                    boundary_geojson=norm_geom,
                    area_km2=area,
                    baseline_area_km2=float(props.get("baseline_area_km2") or area),
                    health_status=str(props.get("health_status") or "Moderate"),
                    health_score=float(props.get("health_score") or 65.0),
                    water_quality_score=float(props.get("water_quality_score") or 65.0),
                    vegetation_ndvi=float(props.get("vegetation_ndvi") or 0.5),
                    encroachment_risk_score=float(props.get("encroachment_risk_score") or 30.0),
                    pollution_severity_score=float(props.get("pollution_severity_score") or 30.0),
                    data_source=source_citation,
                    is_demonstration_data=is_demonstration_data,
                    latest_dataset_date=date.today(),
                    description=props.get("description") or "Imported via GeoJSON boundary upload.",
                )
            )
        updated_or_created += 1

    log = UploadedDataset(
        dataset_name=file.filename or "boundaries.geojson",
        dataset_format="GeoJSON",
        target_module="wetland_boundaries",
        record_count=updated_or_created,
        validation_status="Validated" if updated_or_created > 0 and not errors else "Partial",
        validation_notes="; ".join(errors[:5]) if errors else "Shapely WGS84 polygon validation passed.",
        source_citation=source_citation,
        is_demonstration_data=is_demonstration_data,
        uploaded_by=current_user.id,
    )
    db.add(log)
    db.commit()

    if updated_or_created == 0:
        raise HTTPException(status_code=400, detail=f"GeoJSON validation failed: {'; '.join(errors)}")

    return {
        "dataset_id": log.id,
        "processed_features": updated_or_created,
        "warnings": errors[:10],
    }


@router.get("/sample/{filename}")
def download_sample_dataset(filename: str):
    allowed = {
        "wetlands_sample.geojson",
        "water_quality_observations.csv",
        "vegetation_ndvi_series.csv",
    }
    if filename not in allowed:
        raise HTTPException(status_code=404, detail="Sample dataset not found.")
    file_path = SAMPLE_DIR / filename
    if not file_path.exists():
        raise HTTPException(status_code=404, detail="Sample file missing on server.")
    media = "application/geo+json" if filename.endswith(".geojson") else "text/csv"
    return Response(
        content=file_path.read_text(encoding="utf-8"),
        media_type=media,
        headers={"Content-Disposition": f'attachment; filename="{filename}"'},
    )
