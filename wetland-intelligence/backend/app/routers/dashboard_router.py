"""Dynamic Dashboard KPIs and multi-chart analytical endpoints."""

from collections import defaultdict
from typing import Optional
from fastapi import APIRouter, Depends, Query
from sqlalchemy.orm import Session

from app.database import get_db
from app.models import (
    Alert,
    ConservationAction,
    HistoricalSnapshot,
    LandUseObservation,
    PollutionHotspot,
    VegetationObservation,
    WaterQualityObservation,
    Wetland,
)

router = APIRouter(prefix="/api/dashboard", tags=["Dashboard"])


@router.get("/summary")
def get_dashboard_summary(
    wetland_id: Optional[int] = Query(default=None),
    region: Optional[str] = Query(default=None),
    start_year: int = Query(default=2016, ge=1990, le=2035),
    end_year: int = Query(default=2025, ge=1990, le=2035),
    db: Session = Depends(get_db),
):
    """Calculate all KPIs and 7 interactive dashboard chart datasets dynamically from DB."""
    wetland_query = db.query(Wetland)
    if wetland_id is not None:
        wetland_query = wetland_query.filter(Wetland.id == wetland_id)
    elif region and region != "All":
        wetland_query = wetland_query.filter(Wetland.region == region)

    wetlands = wetland_query.all()
    w_ids = [w.id for w in wetlands]

    all_regions = sorted({w.region for w in db.query(Wetland.region).all()})
    all_wetlands_meta = [
        {"id": w.id, "name": w.name, "country": w.country, "region": w.region}
        for w in db.query(Wetland).order_by(Wetland.name.asc()).all()
    ]

    if not w_ids:
        return {
            "filters": {"regions": all_regions, "wetlands": all_wetlands_meta},
            "kpis": {
                "total_wetlands": 0,
                "total_area_km2": 0,
                "healthy_wetlands": 0,
                "degraded_wetlands": 0,
                "area_lost_km2": 0,
                "pollution_hotspots": 0,
                "encroachment_alerts": 0,
                "active_conservation_projects": 0,
            },
            "charts": {
                "area_over_time": [],
                "water_quality_trends": [],
                "vegetation_coverage": [],
                "land_use_distribution": [],
                "pollution_comparison": [],
                "conservation_progress": [],
                "health_distribution": [],
            },
            "latest_dataset_date": None,
            "data_provenance": "No matching records",
        }

    total_area = round(sum(w.area_km2 for w in wetlands), 1)
    baseline_area = round(sum(w.baseline_area_km2 for w in wetlands), 1)
    area_lost = round(max(0.0, baseline_area - total_area), 1)
    healthy_count = sum(1 for w in wetlands if w.health_status == "Healthy")
    degraded_count = sum(1 for w in wetlands if w.health_status in {"Degraded", "Critical"})
    moderate_count = sum(1 for w in wetlands if w.health_status == "Moderate")

    pollution_count = (
        db.query(PollutionHotspot)
        .filter(PollutionHotspot.wetland_id.in_(w_ids), PollutionHotspot.status == "Active")
        .count()
    )
    encroachment_alerts_count = (
        db.query(Alert)
        .filter(
            Alert.wetland_id.in_(w_ids),
            Alert.status == "Active",
            Alert.alert_type.ilike("%Encroachment%"),
        )
        .count()
    )
    active_conservation = (
        db.query(ConservationAction)
        .filter(ConservationAction.wetland_id.in_(w_ids), ConservationAction.status == "Active")
        .count()
    )

    # 1. Wetland area changes over time
    snapshots = (
        db.query(HistoricalSnapshot)
        .filter(
            HistoricalSnapshot.wetland_id.in_(w_ids),
            HistoricalSnapshot.snapshot_year >= start_year,
            HistoricalSnapshot.snapshot_year <= end_year,
        )
        .order_by(HistoricalSnapshot.snapshot_year.asc())
        .all()
    )
    area_by_year: dict[int, dict[str, float]] = defaultdict(lambda: {"area_km2": 0.0, "water_km2": 0.0})
    for s in snapshots:
        area_by_year[s.snapshot_year]["area_km2"] += s.area_km2
        area_by_year[s.snapshot_year]["water_km2"] += s.water_body_km2
    area_over_time = [
        {
            "year": yr,
            "area_km2": round(vals["area_km2"], 1),
            "water_body_km2": round(vals["water_km2"], 1),
        }
        for yr, vals in sorted(area_by_year.items())
    ]

    # 2. Water quality trends
    wq_rows = (
        db.query(WaterQualityObservation)
        .filter(WaterQualityObservation.wetland_id.in_(w_ids))
        .order_by(WaterQualityObservation.recorded_date.asc())
        .all()
    )
    wq_by_year: dict[int, list[WaterQualityObservation]] = defaultdict(list)
    for wq in wq_rows:
        if start_year <= wq.recorded_date.year <= end_year:
            wq_by_year[wq.recorded_date.year].append(wq)
    water_quality_trends = [
        {
            "year": yr,
            "water_quality_score": round(sum(x.water_quality_score for x in items) / len(items), 1),
            "dissolved_oxygen": round(sum(x.dissolved_oxygen_mg_l for x in items) / len(items), 2),
            "nitrate_mg_l": round(sum(x.nitrate_mg_l for x in items) / len(items), 2),
        }
        for yr, items in sorted(wq_by_year.items())
    ]

    # 3. Vegetation coverage changes
    veg_rows = (
        db.query(VegetationObservation)
        .filter(VegetationObservation.wetland_id.in_(w_ids))
        .order_by(VegetationObservation.recorded_date.asc())
        .all()
    )
    veg_by_year: dict[int, list[VegetationObservation]] = defaultdict(list)
    for v in veg_rows:
        if start_year <= v.recorded_date.year <= end_year:
            veg_by_year[v.recorded_date.year].append(v)
    vegetation_coverage = [
        {
            "year": yr,
            "coverage_pct": round(sum(x.coverage_pct for x in items) / len(items), 1),
            "ndvi_mean": round(sum(x.ndvi_mean for x in items) / len(items), 3),
        }
        for yr, items in sorted(veg_by_year.items())
    ]

    # 4. Land-use distribution (latest year within range)
    lulc_rows = (
        db.query(LandUseObservation)
        .filter(
            LandUseObservation.wetland_id.in_(w_ids),
            LandUseObservation.year >= start_year,
            LandUseObservation.year <= end_year,
        )
        .order_by(LandUseObservation.year.desc())
        .all()
    )
    latest_lulc_per_site = {}
    for l in lulc_rows:
        if l.wetland_id not in latest_lulc_per_site:
            latest_lulc_per_site[l.wetland_id] = l
    if latest_lulc_per_site:
        vals = list(latest_lulc_per_site.values())
        n = len(vals)
        land_use_distribution = [
            {"category": "Wetlands", "percentage": round(sum(x.wetland_pct for x in vals) / n, 1)},
            {"category": "Agriculture", "percentage": round(sum(x.agriculture_pct for x in vals) / n, 1)},
            {"category": "Water Bodies", "percentage": round(sum(x.water_bodies_pct for x in vals) / n, 1)},
            {"category": "Forests", "percentage": round(sum(x.forest_pct for x in vals) / n, 1)},
            {"category": "Urban Settlements", "percentage": round(sum(x.urban_pct for x in vals) / n, 1)},
            {"category": "Industrial", "percentage": round(sum(x.industrial_pct for x in vals) / n, 1)},
        ]
    else:
        land_use_distribution = []

    # 5. Pollution level comparisons by wetland
    pollution_comparison = [
        {
            "name": w.name[:22],
            "pollution_severity": w.pollution_severity_score,
            "encroachment_risk": w.encroachment_risk_score,
            "water_quality": w.water_quality_score,
        }
        for w in sorted(wetlands, key=lambda x: x.pollution_severity_score, reverse=True)[:8]
    ]

    # 6. Conservation progress
    cons_rows = (
        db.query(ConservationAction)
        .filter(ConservationAction.wetland_id.in_(w_ids))
        .all()
    )
    wetland_name_map = {w.id: w.name for w in wetlands}
    conservation_progress = [
        {
            "name": wetland_name_map.get(c.wetland_id, f"Site {c.wetland_id}")[:20],
            "baseline_health": c.baseline_health_score,
            "post_action_health": c.post_action_health_score,
            "effectiveness_score": c.effectiveness_score,
        }
        for c in cons_rows[:8]
    ]

    # 7. Healthy vs degraded distribution
    critical_count = sum(1 for w in wetlands if w.health_status == "Critical")
    degraded_only_count = sum(1 for w in wetlands if w.health_status == "Degraded")
    health_distribution = [
        {"status": "Healthy", "count": healthy_count},
        {"status": "Moderate", "count": moderate_count},
        {"status": "Degraded", "count": degraded_only_count},
        {"status": "Critical", "count": critical_count},
    ]

    latest_date = max(w.latest_dataset_date for w in wetlands)
    any_demo = any(w.is_demonstration_data for w in wetlands)

    return {
        "filters": {"regions": all_regions, "wetlands": all_wetlands_meta},
        "kpis": {
            "total_wetlands": len(wetlands),
            "total_area_km2": total_area,
            "healthy_wetlands": healthy_count,
            "degraded_wetlands": degraded_count,
            "area_lost_km2": area_lost,
            "pollution_hotspots": pollution_count,
            "encroachment_alerts": encroachment_alerts_count,
            "active_conservation_projects": active_conservation,
        },
        "charts": {
            "area_over_time": area_over_time,
            "water_quality_trends": water_quality_trends,
            "vegetation_coverage": vegetation_coverage,
            "land_use_distribution": land_use_distribution,
            "pollution_comparison": pollution_comparison,
            "conservation_progress": conservation_progress,
            "health_distribution": health_distribution,
        },
        "latest_dataset_date": str(latest_date),
        "data_provenance": (
            "DEMONSTRATION DATA (Curated Ramsar & Satellite Reference Benchmarks)"
            if any_demo
            else "Observed Monitoring Registry"
        ),
    }
