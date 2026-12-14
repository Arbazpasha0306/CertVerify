"""Five environmental monitoring modules: Water Quality, Vegetation, Land-Use, Encroachment, Waste & Pollution."""

from typing import Optional
from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy.orm import Session

from app.alert_engine import evaluate_wetland_thresholds
from app.auth import get_current_user
from app.database import get_db
from app.models import (
    EncroachmentEvent,
    LandUseObservation,
    PollutionHotspot,
    User,
    VegetationObservation,
    WaterQualityObservation,
    Wetland,
)
from app.schemas import EncroachmentCreate, PollutionCreate, VegetationCreate, WaterQualityCreate

router = APIRouter(prefix="/api/monitoring", tags=["Environmental Monitoring"])


def _compute_wqi(ph: float, do: float, turb: float, no3: float, po4: float) -> tuple[float, str]:
    """Compute standardized 0-100 Water Quality Score and pollution class."""
    score = 100.0
    score -= min(20.0, abs(ph - 7.3) * 10.0)
    if do < 7.0:
        score -= min(30.0, (7.0 - do) * 8.0)
    score -= min(20.0, max(0.0, turb - 10.0) * 0.35)
    score -= min(20.0, max(0.0, no3 - 3.0) * 1.3)
    score -= min(15.0, max(0.0, po4 - 0.15) * 12.0)
    score = round(max(5.0, min(98.0, score)), 1)

    if score >= 78:
        cls = "Clean / Oligotrophic"
    elif score >= 60:
        cls = "Moderately Impacted"
    elif score >= 45:
        cls = "Polluted"
    else:
        cls = "Severely Polluted"
    return score, cls


@router.get("/water-quality")
def list_water_quality(wetland_id: Optional[int] = Query(default=None), db: Session = Depends(get_db)):
    query = db.query(WaterQualityObservation)
    if wetland_id is not None:
        query = query.filter(WaterQualityObservation.wetland_id == wetland_id)
    rows = query.order_by(WaterQualityObservation.recorded_date.asc()).all()
    w_map = {w.id: w.name for w in db.query(Wetland).all()}
    return {
        "items": [
            {
                "id": r.id,
                "wetland_id": r.wetland_id,
                "wetland_name": w_map.get(r.wetland_id, ""),
                "recorded_date": str(r.recorded_date),
                "station_name": r.station_name,
                "ph": r.ph,
                "dissolved_oxygen_mg_l": r.dissolved_oxygen_mg_l,
                "turbidity_ntu": r.turbidity_ntu,
                "nitrate_mg_l": r.nitrate_mg_l,
                "phosphate_mg_l": r.phosphate_mg_l,
                "water_temp_c": r.water_temp_c,
                "water_quality_score": r.water_quality_score,
                "pollution_classification": r.pollution_classification,
                "data_source": r.data_source,
                "is_demonstration_data": r.is_demonstration_data,
            }
            for r in rows
        ]
    }


@router.post("/water-quality", status_code=status.HTTP_201_CREATED)
def add_water_quality(
    payload: WaterQualityCreate,
    _user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    w = db.query(Wetland).filter(Wetland.id == payload.wetland_id).first()
    if not w:
        raise HTTPException(status_code=404, detail="Wetland not found.")

    score, cls = _compute_wqi(
        payload.ph,
        payload.dissolved_oxygen_mg_l,
        payload.turbidity_ntu,
        payload.nitrate_mg_l,
        payload.phosphate_mg_l,
    )
    obs = WaterQualityObservation(
        wetland_id=payload.wetland_id,
        recorded_date=payload.recorded_date,
        station_name=payload.station_name,
        ph=payload.ph,
        dissolved_oxygen_mg_l=payload.dissolved_oxygen_mg_l,
        turbidity_ntu=payload.turbidity_ntu,
        nitrate_mg_l=payload.nitrate_mg_l,
        phosphate_mg_l=payload.phosphate_mg_l,
        water_temp_c=payload.water_temp_c,
        water_quality_score=score,
        pollution_classification=cls,
        data_source=payload.data_source,
        is_demonstration_data=payload.is_demonstration_data,
    )
    db.add(obs)
    w.water_quality_score = score
    w.latest_dataset_date = max(w.latest_dataset_date, payload.recorded_date)
    db.commit()
    db.refresh(obs)
    alerts = evaluate_wetland_thresholds(w, db)
    return {
        "id": obs.id,
        "water_quality_score": score,
        "pollution_classification": cls,
        "triggered_alerts": alerts,
    }


@router.get("/vegetation")
def list_vegetation(wetland_id: Optional[int] = Query(default=None), db: Session = Depends(get_db)):
    query = db.query(VegetationObservation)
    if wetland_id is not None:
        query = query.filter(VegetationObservation.wetland_id == wetland_id)
    rows = query.order_by(VegetationObservation.recorded_date.asc()).all()
    w_map = {w.id: w.name for w in db.query(Wetland).all()}
    return {
        "items": [
            {
                "id": r.id,
                "wetland_id": r.wetland_id,
                "wetland_name": w_map.get(r.wetland_id, ""),
                "recorded_date": str(r.recorded_date),
                "season": r.season,
                "coverage_pct": r.coverage_pct,
                "vegetation_loss_pct": r.vegetation_loss_pct,
                "vegetation_recovery_pct": r.vegetation_recovery_pct,
                "ndvi_mean": r.ndvi_mean,
                "ndvi_min": r.ndvi_min,
                "ndvi_max": r.ndvi_max,
                "dominant_species": r.dominant_species,
                "satellite_source": r.satellite_source,
                "spatial_resolution_m": r.spatial_resolution_m,
                "is_demonstration_data": r.is_demonstration_data,
            }
            for r in rows
        ]
    }


@router.post("/vegetation", status_code=status.HTTP_201_CREATED)
def add_vegetation(
    payload: VegetationCreate,
    _user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    w = db.query(Wetland).filter(Wetland.id == payload.wetland_id).first()
    if not w:
        raise HTTPException(status_code=404, detail="Wetland not found.")
    obs = VegetationObservation(
        wetland_id=payload.wetland_id,
        recorded_date=payload.recorded_date,
        season=payload.season,
        coverage_pct=payload.coverage_pct,
        vegetation_loss_pct=payload.vegetation_loss_pct,
        vegetation_recovery_pct=payload.vegetation_recovery_pct,
        ndvi_mean=payload.ndvi_mean,
        ndvi_min=round(max(-1.0, payload.ndvi_mean - 0.15), 2),
        ndvi_max=round(min(1.0, payload.ndvi_mean + 0.15), 2),
        dominant_species=payload.dominant_species,
        satellite_source=payload.satellite_source,
        spatial_resolution_m=payload.spatial_resolution_m,
        is_demonstration_data=payload.is_demonstration_data,
    )
    db.add(obs)
    w.vegetation_ndvi = payload.ndvi_mean
    w.latest_dataset_date = max(w.latest_dataset_date, payload.recorded_date)
    db.commit()
    alerts = evaluate_wetland_thresholds(w, db)
    return {"id": obs.id, "ndvi_mean": obs.ndvi_mean, "triggered_alerts": alerts}


@router.get("/land-use")
def list_land_use(wetland_id: Optional[int] = Query(default=None), db: Session = Depends(get_db)):
    query = db.query(LandUseObservation)
    if wetland_id is not None:
        query = query.filter(LandUseObservation.wetland_id == wetland_id)
    rows = query.order_by(LandUseObservation.year.asc()).all()
    w_map = {w.id: w.name for w in db.query(Wetland).all()}
    return {
        "items": [
            {
                "id": r.id,
                "wetland_id": r.wetland_id,
                "wetland_name": w_map.get(r.wetland_id, ""),
                "year": r.year,
                "wetland_pct": r.wetland_pct,
                "agriculture_pct": r.agriculture_pct,
                "urban_pct": r.urban_pct,
                "forest_pct": r.forest_pct,
                "water_bodies_pct": r.water_bodies_pct,
                "industrial_pct": r.industrial_pct,
                "conversion_near_boundary_km2": r.conversion_near_boundary_km2,
                "classification_source": r.classification_source,
                "spatial_resolution_m": r.spatial_resolution_m,
                "is_demonstration_data": r.is_demonstration_data,
            }
            for r in rows
        ]
    }


@router.get("/encroachment")
def list_encroachment(wetland_id: Optional[int] = Query(default=None), db: Session = Depends(get_db)):
    query = db.query(EncroachmentEvent)
    if wetland_id is not None:
        query = query.filter(EncroachmentEvent.wetland_id == wetland_id)
    rows = query.order_by(EncroachmentEvent.risk_score.desc()).all()
    w_map = {w.id: w.name for w in db.query(Wetland).all()}
    return {
        "items": [
            {
                "id": r.id,
                "wetland_id": r.wetland_id,
                "wetland_name": w_map.get(r.wetland_id, ""),
                "detected_date": str(r.detected_date),
                "title": r.title,
                "category": r.category,
                "observation_type": r.observation_type,
                "risk_score": r.risk_score,
                "affected_area_ha": r.affected_area_ha,
                "latitude": r.latitude,
                "longitude": r.longitude,
                "description": r.description,
                "verification_status": r.verification_status,
                "data_source": r.data_source,
                "is_demonstration_data": r.is_demonstration_data,
            }
            for r in rows
        ]
    }


@router.post("/encroachment", status_code=status.HTTP_201_CREATED)
def add_encroachment(
    payload: EncroachmentCreate,
    _user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    w = db.query(Wetland).filter(Wetland.id == payload.wetland_id).first()
    if not w:
        raise HTTPException(status_code=404, detail="Wetland not found.")
    ev = EncroachmentEvent(
        wetland_id=payload.wetland_id,
        detected_date=payload.detected_date,
        title=payload.title,
        category=payload.category,
        observation_type=payload.observation_type,
        risk_score=payload.risk_score,
        affected_area_ha=payload.affected_area_ha,
        latitude=payload.latitude,
        longitude=payload.longitude,
        description=payload.description,
        verification_status=(
            "Verified" if payload.observation_type == "Verified Field Observation" else "Pending Field Check"
        ),
        data_source=payload.data_source,
        is_demonstration_data=payload.is_demonstration_data,
    )
    db.add(ev)
    w.encroachment_risk_score = max(w.encroachment_risk_score, payload.risk_score)
    db.commit()
    alerts = evaluate_wetland_thresholds(w, db)
    return {"id": ev.id, "triggered_alerts": alerts}


@router.get("/pollution")
def list_pollution(wetland_id: Optional[int] = Query(default=None), db: Session = Depends(get_db)):
    query = db.query(PollutionHotspot)
    if wetland_id is not None:
        query = query.filter(PollutionHotspot.wetland_id == wetland_id)
    rows = query.order_by(PollutionHotspot.severity_score.desc()).all()
    w_map = {w.id: w.name for w in db.query(Wetland).all()}
    return {
        "items": [
            {
                "id": r.id,
                "wetland_id": r.wetland_id,
                "wetland_name": w_map.get(r.wetland_id, ""),
                "reported_date": str(r.reported_date),
                "hotspot_name": r.hotspot_name,
                "pollution_type": r.pollution_type,
                "severity": r.severity,
                "severity_score": r.severity_score,
                "affected_area_km2": r.affected_area_km2,
                "latitude": r.latitude,
                "longitude": r.longitude,
                "intervention_recommendation": r.intervention_recommendation,
                "status": r.status,
                "data_source": r.data_source,
                "is_demonstration_data": r.is_demonstration_data,
            }
            for r in rows
        ]
    }


@router.post("/pollution", status_code=status.HTTP_201_CREATED)
def add_pollution(
    payload: PollutionCreate,
    _user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    w = db.query(Wetland).filter(Wetland.id == payload.wetland_id).first()
    if not w:
        raise HTTPException(status_code=404, detail="Wetland not found.")
    spot = PollutionHotspot(
        wetland_id=payload.wetland_id,
        reported_date=payload.reported_date,
        hotspot_name=payload.hotspot_name,
        pollution_type=payload.pollution_type,
        severity=payload.severity,
        severity_score=payload.severity_score,
        affected_area_km2=payload.affected_area_km2,
        latitude=payload.latitude,
        longitude=payload.longitude,
        intervention_recommendation=payload.intervention_recommendation,
        status="Active",
        data_source=payload.data_source,
        is_demonstration_data=payload.is_demonstration_data,
    )
    db.add(spot)
    w.pollution_severity_score = max(w.pollution_severity_score, payload.severity_score)
    db.commit()
    alerts = evaluate_wetland_thresholds(w, db)
    return {"id": spot.id, "triggered_alerts": alerts}
