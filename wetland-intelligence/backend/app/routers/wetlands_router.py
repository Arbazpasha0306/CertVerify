"""Wetland registry, GIS GeoJSON multi-layer, location discovery, and QGIS export endpoints."""

from datetime import date
import json
from typing import Optional
from fastapi import APIRouter, Depends, HTTPException, Query, Response, status
from sqlalchemy import or_
from sqlalchemy.orm import Session

from app.auth import get_current_user, require_admin
from app.database import get_db
from app.gis_engine import (
    build_qgis_feature_collection,
    generate_organic_polygon_geojson,
    haversine_km,
    validate_and_normalize_geojson_geometry,
)
from app.models import (
    Alert,
    ConservationAction,
    EncroachmentEvent,
    LandUseObservation,
    PollutionHotspot,
    User,
    VegetationObservation,
    WaterQualityObservation,
    Wetland,
)
from app.schemas import WetlandCreate, WetlandUpdate

router = APIRouter(prefix="/api/wetlands", tags=["Wetlands & GIS"])


def _serialize_wetland(w: Wetland) -> dict:
    area_change_pct = (
        round(((w.area_km2 - w.baseline_area_km2) / w.baseline_area_km2) * 100.0, 2)
        if w.baseline_area_km2 > 0
        else 0.0
    )
    return {
        "id": w.id,
        "code": w.code,
        "name": w.name,
        "ramsar_id": w.ramsar_id,
        "country": w.country,
        "state_province": w.state_province,
        "nearest_city": w.nearest_city,
        "region": w.region,
        "wetland_type": w.wetland_type,
        "protection_status": w.protection_status,
        "latitude": w.latitude,
        "longitude": w.longitude,
        "area_km2": w.area_km2,
        "baseline_area_km2": w.baseline_area_km2,
        "area_change_pct": area_change_pct,
        "health_status": w.health_status,
        "health_score": w.health_score,
        "water_quality_score": w.water_quality_score,
        "vegetation_ndvi": w.vegetation_ndvi,
        "encroachment_risk_score": w.encroachment_risk_score,
        "pollution_severity_score": w.pollution_severity_score,
        "data_source": w.data_source,
        "is_demonstration_data": w.is_demonstration_data,
        "latest_dataset_date": str(w.latest_dataset_date),
        "description": w.description,
    }


@router.get("")
def list_wetlands(
    search: Optional[str] = Query(default=None),
    country: Optional[str] = Query(default=None),
    state: Optional[str] = Query(default=None),
    city: Optional[str] = Query(default=None),
    region: Optional[str] = Query(default=None),
    health_status: Optional[str] = Query(default=None),
    lat: Optional[float] = Query(default=None, ge=-90, le=90),
    lon: Optional[float] = Query(default=None, ge=-180, le=180),
    radius_km: float = Query(default=500.0, gt=0, le=20000),
    db: Session = Depends(get_db),
):
    """Search wetlands by name, country, state/province, city, region, status, or coordinates."""
    query = db.query(Wetland)

    if search:
        term = f"%{search.strip()}%"
        query = query.filter(
            or_(
                Wetland.name.ilike(term),
                Wetland.country.ilike(term),
                Wetland.state_province.ilike(term),
                Wetland.nearest_city.ilike(term),
                Wetland.code.ilike(term),
            )
        )
    if country:
        query = query.filter(Wetland.country.ilike(f"%{country.strip()}%"))
    if state:
        query = query.filter(Wetland.state_province.ilike(f"%{state.strip()}%"))
    if city:
        query = query.filter(Wetland.nearest_city.ilike(f"%{city.strip()}%"))
    if region and region != "All":
        query = query.filter(Wetland.region == region)
    if health_status and health_status != "All":
        query = query.filter(Wetland.health_status == health_status)

    wetlands = query.order_by(Wetland.name.asc()).all()

    results = []
    for w in wetlands:
        item = _serialize_wetland(w)
        if lat is not None and lon is not None:
            dist = haversine_km(lat, lon, w.latitude, w.longitude)
            if dist > radius_km:
                continue
            item["distance_km"] = dist
        results.append(item)

    if lat is not None and lon is not None:
        results.sort(key=lambda x: x.get("distance_km", 999999))

    return {"items": results, "total": len(results)}


@router.get("/discover")
def discover_nearby_wetlands(
    lat: float = Query(..., ge=-90, le=90),
    lon: float = Query(..., ge=-180, le=180),
    limit: int = Query(default=5, ge=1, le=20),
    db: Session = Depends(get_db),
):
    """Location-based wetland discovery ranked by great-circle distance from coordinates."""
    wetlands = db.query(Wetland).all()
    ranked = []
    for w in wetlands:
        item = _serialize_wetland(w)
        item["distance_km"] = haversine_km(lat, lon, w.latitude, w.longitude)
        ranked.append(item)
    ranked.sort(key=lambda x: x["distance_km"])
    return {"query_coordinates": {"lat": lat, "lon": lon}, "nearest": ranked[:limit]}


@router.get("/geojson")
def get_all_gis_layers(
    layer: str = Query(
        default="all",
        description="all | wetland_boundaries | vegetation_coverage | water_bodies | land_use | pollution_hotspots | encroachment_zones | conservation_projects",
    ),
    export_qgis: bool = Query(default=False),
    db: Session = Depends(get_db),
):
    """Return GeoJSON FeatureCollections for the 7 independent GIS layers or QGIS export."""
    wetlands = db.query(Wetland).all()
    wetland_map = {w.id: w for w in wetlands}

    # 1. Wetland boundaries
    boundary_features = []
    vegetation_features = []
    water_body_features = []
    land_use_features = []

    for w in wetlands:
        geom = json.loads(w.boundary_geojson)
        props = _serialize_wetland(w)
        boundary_features.append({"type": "Feature", "geometry": geom, "properties": props})

        # Vegetation overlay polygon (slightly inset / attributed with NDVI)
        veg_geom = json.loads(
            generate_organic_polygon_geojson(
                w.latitude + 0.01, w.longitude - 0.01, w.area_km2 * 0.72, seed_offset=w.id + 10, scale_factor=0.82
            )
        )
        vegetation_features.append(
            {
                "type": "Feature",
                "geometry": veg_geom,
                "properties": {
                    "wetland_id": w.id,
                    "name": w.name,
                    "ndvi_mean": w.vegetation_ndvi,
                    "layer_type": "Vegetation Coverage",
                },
            }
        )

        # Water bodies overlay polygon
        water_geom = json.loads(
            generate_organic_polygon_geojson(
                w.latitude - 0.01, w.longitude + 0.01, w.area_km2 * 0.45, seed_offset=w.id + 20, scale_factor=0.62
            )
        )
        water_body_features.append(
            {
                "type": "Feature",
                "geometry": water_geom,
                "properties": {
                    "wetland_id": w.id,
                    "name": w.name,
                    "water_quality_score": w.water_quality_score,
                    "layer_type": "Water Bodies",
                },
            }
        )

        # Land use buffer polygon
        latest_lulc = (
            db.query(LandUseObservation)
            .filter(LandUseObservation.wetland_id == w.id)
            .order_by(LandUseObservation.year.desc())
            .first()
        )
        lulc_geom = json.loads(
            generate_organic_polygon_geojson(
                w.latitude, w.longitude, w.area_km2 * 1.35, seed_offset=w.id + 30, scale_factor=1.18
            )
        )
        land_use_features.append(
            {
                "type": "Feature",
                "geometry": lulc_geom,
                "properties": {
                    "wetland_id": w.id,
                    "name": w.name,
                    "dominant_pressure": (
                        "Urban/Industrial"
                        if latest_lulc and (latest_lulc.urban_pct + latest_lulc.industrial_pct) > 18
                        else ("Agricultural" if latest_lulc and latest_lulc.agriculture_pct > 20 else "Natural Buffer")
                    ),
                    "urban_pct": latest_lulc.urban_pct if latest_lulc else 0,
                    "agriculture_pct": latest_lulc.agriculture_pct if latest_lulc else 0,
                    "layer_type": "Land-Use Classification",
                },
            }
        )

    # 5. Pollution hotspots (Point)
    pollution_features = []
    for p in db.query(PollutionHotspot).all():
        w = wetland_map.get(p.wetland_id)
        pollution_features.append(
            {
                "type": "Feature",
                "geometry": {"type": "Point", "coordinates": [p.longitude, p.latitude]},
                "properties": {
                    "id": p.id,
                    "wetland_id": p.wetland_id,
                    "wetland_name": w.name if w else "",
                    "hotspot_name": p.hotspot_name,
                    "pollution_type": p.pollution_type,
                    "severity": p.severity,
                    "severity_score": p.severity_score,
                    "layer_type": "Pollution Hotspot",
                },
            }
        )

    # 6. Encroachment zones (Point + Buffer Polygon)
    encroachment_features = []
    for e in db.query(EncroachmentEvent).all():
        w = wetland_map.get(e.wetland_id)
        encroachment_features.append(
            {
                "type": "Feature",
                "geometry": {"type": "Point", "coordinates": [e.longitude, e.latitude]},
                "properties": {
                    "id": e.id,
                    "wetland_id": e.wetland_id,
                    "wetland_name": w.name if w else "",
                    "title": e.title,
                    "category": e.category,
                    "observation_type": e.observation_type,
                    "risk_score": e.risk_score,
                    "affected_area_ha": e.affected_area_ha,
                    "layer_type": "Encroachment Zone",
                },
            }
        )

    # 7. Conservation project locations (Point)
    conservation_features = []
    for c in db.query(ConservationAction).all():
        w = wetland_map.get(c.wetland_id)
        c_lat = c.latitude if c.latitude is not None else (w.latitude if w else 0.0)
        c_lon = c.longitude if c.longitude is not None else (w.longitude if w else 0.0)
        conservation_features.append(
            {
                "type": "Feature",
                "geometry": {"type": "Point", "coordinates": [c_lon, c_lat]},
                "properties": {
                    "id": c.id,
                    "wetland_id": c.wetland_id,
                    "wetland_name": w.name if w else "",
                    "project_title": c.project_title,
                    "authority": c.responsible_authority,
                    "status": c.status,
                    "effectiveness_score": c.effectiveness_score,
                    "layer_type": "Conservation Project",
                },
            }
        )

    layers_bundle = {
        "wetland_boundaries": build_qgis_feature_collection(
            boundary_features, "wetland_boundaries", "DEMONSTRATION & REFERENCE DATA (EPSG:4326)"
        ),
        "vegetation_coverage": build_qgis_feature_collection(
            vegetation_features, "vegetation_coverage", "Sentinel-2 NDVI Reference Layer (Demo)"
        ),
        "water_bodies": build_qgis_feature_collection(
            water_body_features, "water_bodies", "Surface Water Extent Layer (Demo)"
        ),
        "land_use": build_qgis_feature_collection(
            land_use_features, "land_use_classification", "LULC Buffer Classification (Demo)"
        ),
        "pollution_hotspots": build_qgis_feature_collection(
            pollution_features, "pollution_hotspots", "Pollution Monitoring Layer (Demo)"
        ),
        "encroachment_zones": build_qgis_feature_collection(
            encroachment_features, "encroachment_zones", "Encroachment Detection Layer (Demo)"
        ),
        "conservation_projects": build_qgis_feature_collection(
            conservation_features, "conservation_projects", "Conservation Projects Layer (Demo)"
        ),
    }

    if export_qgis:
        if layer != "all" and layer in layers_bundle:
            content = json.dumps(layers_bundle[layer], indent=2)
            fname = f"wetland_intelligence_{layer}.geojson"
        else:
            combined = (
                boundary_features
                + pollution_features
                + encroachment_features
                + conservation_features
            )
            content = json.dumps(
                build_qgis_feature_collection(
                    combined, "wetland_intelligence_qgis_export", "QGIS Multi-Layer Export (EPSG:4326)"
                ),
                indent=2,
            )
            fname = "wetland_intelligence_qgis_export.geojson"
        return Response(
            content=content,
            media_type="application/geo+json",
            headers={"Content-Disposition": f'attachment; filename="{fname}"'},
        )

    if layer != "all" and layer in layers_bundle:
        return layers_bundle[layer]
    return layers_bundle


@router.get("/{wetland_id}")
def get_wetland_details(wetland_id: int, db: Session = Depends(get_db)):
    """Return full wetland details and linked module records."""
    w = db.query(Wetland).filter(Wetland.id == wetland_id).first()
    if not w:
        raise HTTPException(status_code=404, detail="Wetland not found.")

    wq = (
        db.query(WaterQualityObservation)
        .filter(WaterQualityObservation.wetland_id == w.id)
        .order_by(WaterQualityObservation.recorded_date.asc())
        .all()
    )
    veg = (
        db.query(VegetationObservation)
        .filter(VegetationObservation.wetland_id == w.id)
        .order_by(VegetationObservation.recorded_date.asc())
        .all()
    )
    lulc = (
        db.query(LandUseObservation)
        .filter(LandUseObservation.wetland_id == w.id)
        .order_by(LandUseObservation.year.asc())
        .all()
    )
    enc = (
        db.query(EncroachmentEvent)
        .filter(EncroachmentEvent.wetland_id == w.id)
        .order_by(EncroachmentEvent.detected_date.desc())
        .all()
    )
    pol = (
        db.query(PollutionHotspot)
        .filter(PollutionHotspot.wetland_id == w.id)
        .order_by(PollutionHotspot.severity_score.desc())
        .all()
    )
    cons = (
        db.query(ConservationAction)
        .filter(ConservationAction.wetland_id == w.id)
        .all()
    )
    alerts = (
        db.query(Alert)
        .filter(Alert.wetland_id == w.id)
        .order_by(Alert.alert_date.desc())
        .all()
    )

    detail = _serialize_wetland(w)
    detail["boundary_geojson"] = json.loads(w.boundary_geojson)
    detail["water_quality"] = [
        {
            "id": x.id,
            "recorded_date": str(x.recorded_date),
            "station_name": x.station_name,
            "ph": x.ph,
            "dissolved_oxygen_mg_l": x.dissolved_oxygen_mg_l,
            "turbidity_ntu": x.turbidity_ntu,
            "nitrate_mg_l": x.nitrate_mg_l,
            "phosphate_mg_l": x.phosphate_mg_l,
            "water_temp_c": x.water_temp_c,
            "water_quality_score": x.water_quality_score,
            "pollution_classification": x.pollution_classification,
            "data_source": x.data_source,
        }
        for x in wq
    ]
    detail["vegetation"] = [
        {
            "id": x.id,
            "recorded_date": str(x.recorded_date),
            "season": x.season,
            "coverage_pct": x.coverage_pct,
            "vegetation_loss_pct": x.vegetation_loss_pct,
            "vegetation_recovery_pct": x.vegetation_recovery_pct,
            "ndvi_mean": x.ndvi_mean,
            "dominant_species": x.dominant_species,
            "satellite_source": x.satellite_source,
            "spatial_resolution_m": x.spatial_resolution_m,
        }
        for x in veg
    ]
    detail["land_use"] = [
        {
            "id": x.id,
            "year": x.year,
            "wetland_pct": x.wetland_pct,
            "agriculture_pct": x.agriculture_pct,
            "urban_pct": x.urban_pct,
            "forest_pct": x.forest_pct,
            "water_bodies_pct": x.water_bodies_pct,
            "industrial_pct": x.industrial_pct,
            "conversion_near_boundary_km2": x.conversion_near_boundary_km2,
            "classification_source": x.classification_source,
        }
        for x in lulc
    ]
    detail["encroachment_events"] = [
        {
            "id": x.id,
            "detected_date": str(x.detected_date),
            "title": x.title,
            "category": x.category,
            "observation_type": x.observation_type,
            "risk_score": x.risk_score,
            "affected_area_ha": x.affected_area_ha,
            "latitude": x.latitude,
            "longitude": x.longitude,
            "description": x.description,
            "verification_status": x.verification_status,
        }
        for x in enc
    ]
    detail["pollution_hotspots"] = [
        {
            "id": x.id,
            "reported_date": str(x.reported_date),
            "hotspot_name": x.hotspot_name,
            "pollution_type": x.pollution_type,
            "severity": x.severity,
            "severity_score": x.severity_score,
            "affected_area_km2": x.affected_area_km2,
            "latitude": x.latitude,
            "longitude": x.longitude,
            "intervention_recommendation": x.intervention_recommendation,
            "status": x.status,
        }
        for x in pol
    ]
    detail["conservation_actions"] = [
        {
            "id": x.id,
            "project_title": x.project_title,
            "responsible_authority": x.responsible_authority,
            "status": x.status,
            "action_category": x.action_category,
            "restoration_activities": x.restoration_activities,
            "pollution_control_measures": x.pollution_control_measures,
            "encroachment_prevention_measures": x.encroachment_prevention_measures,
            "applicable_regulations": x.applicable_regulations,
            "effectiveness_score": x.effectiveness_score,
        }
        for x in cons
    ]
    detail["alerts"] = [
        {
            "id": x.id,
            "alert_type": x.alert_type,
            "severity": x.severity,
            "alert_date": str(x.alert_date),
            "title": x.title,
            "status": x.status,
            "alert_origin": x.alert_origin,
        }
        for x in alerts
    ]
    return detail


@router.post("", status_code=status.HTTP_201_CREATED)
def create_wetland(
    payload: WetlandCreate,
    _user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    if db.query(Wetland).filter(Wetland.code == payload.code.strip()).first():
        raise HTTPException(status_code=409, detail="Wetland code already exists.")

    if payload.boundary_geojson:
        ok, norm_geom, _ = validate_and_normalize_geojson_geometry(payload.boundary_geojson)
        if not ok:
            raise HTTPException(status_code=400, detail=norm_geom)
    else:
        norm_geom = generate_organic_polygon_geojson(
            payload.latitude, payload.longitude, payload.area_km2, seed_offset=99
        )

    w = Wetland(
        code=payload.code.strip(),
        name=payload.name.strip(),
        ramsar_id=payload.ramsar_id,
        country=payload.country.strip(),
        state_province=payload.state_province,
        nearest_city=payload.nearest_city,
        region=payload.region.strip(),
        wetland_type=payload.wetland_type.strip(),
        protection_status=payload.protection_status.strip(),
        latitude=payload.latitude,
        longitude=payload.longitude,
        boundary_geojson=norm_geom,
        area_km2=payload.area_km2,
        baseline_area_km2=payload.baseline_area_km2 or payload.area_km2,
        health_status="Moderate",
        health_score=65.0,
        water_quality_score=68.0,
        vegetation_ndvi=0.50,
        encroachment_risk_score=30.0,
        pollution_severity_score=30.0,
        data_source=payload.data_source,
        is_demonstration_data=payload.is_demonstration_data,
        latest_dataset_date=payload.latest_dataset_date or date.today(),
        description=payload.description,
    )
    db.add(w)
    db.commit()
    db.refresh(w)
    return _serialize_wetland(w)


@router.patch("/{wetland_id}")
def update_wetland(
    wetland_id: int,
    payload: WetlandUpdate,
    _admin: User = Depends(require_admin),
    db: Session = Depends(get_db),
):
    w = db.query(Wetland).filter(Wetland.id == wetland_id).first()
    if not w:
        raise HTTPException(status_code=404, detail="Wetland not found.")
    for field, value in payload.model_dump(exclude_none=True).items():
        setattr(w, field, value)
    db.commit()
    db.refresh(w)
    return _serialize_wetland(w)


@router.delete("/{wetland_id}")
def delete_wetland(
    wetland_id: int,
    _admin: User = Depends(require_admin),
    db: Session = Depends(get_db),
):
    w = db.query(Wetland).filter(Wetland.id == wetland_id).first()
    if not w:
        raise HTTPException(status_code=404, detail="Wetland not found.")
    db.delete(w)
    db.commit()
    return {"message": f"Wetland '{w.name}' deleted."}
