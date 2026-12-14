"""PDF & CSV Report Generation and structured preview endpoints."""

from typing import Optional
from fastapi import APIRouter, Depends, HTTPException, Query, Response
from sqlalchemy.orm import Session

from app.database import get_db
from app.models import (
    ConservationAction,
    EncroachmentEvent,
    HistoricalSnapshot,
    LandUseObservation,
    PollutionHotspot,
    VegetationObservation,
    WaterQualityObservation,
    Wetland,
)
from app.policy_engine import evaluate_policy_gaps
from app.report_generator import generate_wetland_csv_text, generate_wetland_pdf_bytes

router = APIRouter(prefix="/api/reports", tags=["Reports"])


@router.get("/preview/{wetland_id}")
def preview_report_data(wetland_id: int, db: Session = Depends(get_db)):
    w = db.query(Wetland).filter(Wetland.id == wetland_id).first()
    if not w:
        raise HTTPException(status_code=404, detail="Wetland not found.")

    latest_wq = (
        db.query(WaterQualityObservation)
        .filter(WaterQualityObservation.wetland_id == w.id)
        .order_by(WaterQualityObservation.recorded_date.desc())
        .first()
    )
    latest_veg = (
        db.query(VegetationObservation)
        .filter(VegetationObservation.wetland_id == w.id)
        .order_by(VegetationObservation.recorded_date.desc())
        .first()
    )
    latest_lulc = (
        db.query(LandUseObservation)
        .filter(LandUseObservation.wetland_id == w.id)
        .order_by(LandUseObservation.year.desc())
        .first()
    )
    snapshots = (
        db.query(HistoricalSnapshot)
        .filter(HistoricalSnapshot.wetland_id == w.id)
        .order_by(HistoricalSnapshot.snapshot_year.asc())
        .all()
    )
    enc = db.query(EncroachmentEvent).filter(EncroachmentEvent.wetland_id == w.id).all()
    pol = db.query(PollutionHotspot).filter(PollutionHotspot.wetland_id == w.id).all()
    cons = db.query(ConservationAction).filter(ConservationAction.wetland_id == w.id).all()
    policy = evaluate_policy_gaps(w, db)

    area_delta_pct = (
        round(((w.area_km2 - w.baseline_area_km2) / w.baseline_area_km2) * 100.0, 2)
        if w.baseline_area_km2 > 0
        else 0.0
    )

    return {
        "wetland": {
            "id": w.id,
            "code": w.code,
            "name": w.name,
            "country": w.country,
            "region": w.region,
            "latitude": w.latitude,
            "longitude": w.longitude,
            "area_km2": w.area_km2,
            "baseline_area_km2": w.baseline_area_km2,
            "area_change_pct": area_delta_pct,
            "health_status": w.health_status,
            "health_score": w.health_score,
            "water_quality_score": w.water_quality_score,
            "vegetation_ndvi": w.vegetation_ndvi,
            "encroachment_risk_score": w.encroachment_risk_score,
            "pollution_severity_score": w.pollution_severity_score,
            "data_source": w.data_source,
            "latest_dataset_date": str(w.latest_dataset_date),
            "is_demonstration_data": w.is_demonstration_data,
        },
        "water_quality": (
            {
                "date": str(latest_wq.recorded_date),
                "ph": latest_wq.ph,
                "do": latest_wq.dissolved_oxygen_mg_l,
                "turbidity": latest_wq.turbidity_ntu,
                "nitrate": latest_wq.nitrate_mg_l,
                "phosphate": latest_wq.phosphate_mg_l,
                "score": latest_wq.water_quality_score,
                "classification": latest_wq.pollution_classification,
            }
            if latest_wq
            else None
        ),
        "vegetation": (
            {
                "date": str(latest_veg.recorded_date),
                "coverage_pct": latest_veg.coverage_pct,
                "ndvi_mean": latest_veg.ndvi_mean,
                "loss_pct": latest_veg.vegetation_loss_pct,
                "recovery_pct": latest_veg.vegetation_recovery_pct,
            }
            if latest_veg
            else None
        ),
        "land_use": (
            {
                "year": latest_lulc.year,
                "wetland_pct": latest_lulc.wetland_pct,
                "agriculture_pct": latest_lulc.agriculture_pct,
                "urban_pct": latest_lulc.urban_pct,
                "water_bodies_pct": latest_lulc.water_bodies_pct,
            }
            if latest_lulc
            else None
        ),
        "historical_span": (
            f"{snapshots[0].snapshot_year}–{snapshots[-1].snapshot_year}" if snapshots else "N/A"
        ),
        "encroachment_count": len(enc),
        "pollution_count": len(pol),
        "conservation_count": len(cons),
        "policy_recommendations": policy["identified_problems"],
    }


@router.get("/pdf/{wetland_id}")
def download_wetland_pdf(wetland_id: int, db: Session = Depends(get_db)):
    w = db.query(Wetland).filter(Wetland.id == wetland_id).first()
    if not w:
        raise HTTPException(status_code=404, detail="Wetland not found.")
    pdf_bytes = generate_wetland_pdf_bytes(w, db)
    safe_code = w.code.replace(" ", "_")
    return Response(
        content=pdf_bytes,
        media_type="application/pdf",
        headers={"Content-Disposition": f'attachment; filename="Wetland_Report_{safe_code}.pdf"'},
    )


@router.get("/csv")
def download_wetlands_csv(
    wetland_id: Optional[int] = Query(default=None),
    db: Session = Depends(get_db),
):
    query = db.query(Wetland)
    if wetland_id is not None:
        query = query.filter(Wetland.id == wetland_id)
    wetlands = query.order_by(Wetland.name.asc()).all()
    if not wetlands:
        raise HTTPException(status_code=404, detail="No wetlands found for export.")
    csv_text = generate_wetland_csv_text(wetlands, db)
    fname = f"Wetland_Report_{wetlands[0].code}.csv" if wetland_id else "Global_Wetlands_Report.csv"
    return Response(
        content=csv_text,
        media_type="text/csv",
        headers={"Content-Disposition": f'attachment; filename="{fname}"'},
    )
