"""Historical ecological and spatial boundary change comparison endpoints."""

import json
from typing import Optional
from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.orm import Session

from app.database import get_db
from app.models import HistoricalSnapshot, LandUseObservation, Wetland

router = APIRouter(prefix="/api/historical", tags=["Historical Change Analysis"])


@router.get("/{wetland_id}")
def get_historical_comparison(
    wetland_id: int,
    base_year: Optional[int] = Query(default=None),
    compare_year: Optional[int] = Query(default=None),
    db: Session = Depends(get_db),
):
    wetland = db.query(Wetland).filter(Wetland.id == wetland_id).first()
    if not wetland:
        raise HTTPException(status_code=404, detail="Wetland not found.")

    snapshots = (
        db.query(HistoricalSnapshot)
        .filter(HistoricalSnapshot.wetland_id == wetland_id)
        .order_by(HistoricalSnapshot.snapshot_year.asc())
        .all()
    )
    if not snapshots:
        raise HTTPException(status_code=404, detail="No historical snapshots available for this site.")

    base_snap = next((s for s in snapshots if s.snapshot_year == base_year), snapshots[0])
    comp_snap = next((s for s in snapshots if s.snapshot_year == compare_year), snapshots[-1])

    area_diff_km2 = round(comp_snap.area_km2 - base_snap.area_km2, 2)
    area_change_pct = (
        round((area_diff_km2 / base_snap.area_km2) * 100.0, 2)
        if base_snap.area_km2 > 0
        else 0.0
    )
    water_diff_km2 = round(comp_snap.water_body_km2 - base_snap.water_body_km2, 2)
    veg_diff_pct = round(comp_snap.vegetation_coverage_pct - base_snap.vegetation_coverage_pct, 2)
    ndvi_diff = round(comp_snap.ndvi_mean - base_snap.ndvi_mean, 3)

    lulc = (
        db.query(LandUseObservation)
        .filter(LandUseObservation.wetland_id == wetland_id)
        .order_by(LandUseObservation.year.asc())
        .all()
    )

    return {
        "wetland": {
            "id": wetland.id,
            "name": wetland.name,
            "country": wetland.country,
            "latitude": wetland.latitude,
            "longitude": wetland.longitude,
            "is_demonstration_data": wetland.is_demonstration_data,
        },
        "available_years": [s.snapshot_year for s in snapshots],
        "snapshots": [
            {
                "year": s.snapshot_year,
                "snapshot_date": str(s.snapshot_date),
                "area_km2": s.area_km2,
                "water_body_km2": s.water_body_km2,
                "vegetation_coverage_pct": s.vegetation_coverage_pct,
                "ndvi_mean": s.ndvi_mean,
                "urban_buffer_pct": s.urban_buffer_pct,
                "boundary_geojson": json.loads(s.boundary_geojson),
                "data_source": s.data_source,
                "spatial_resolution_m": s.spatial_resolution_m,
                "is_demonstration_data": s.is_demonstration_data,
            }
            for s in snapshots
        ],
        "comparison": {
            "base_year": base_snap.snapshot_year,
            "compare_year": comp_snap.snapshot_year,
            "area_diff_km2": area_diff_km2,
            "area_change_pct": area_change_pct,
            "water_body_diff_km2": water_diff_km2,
            "vegetation_diff_pct": veg_diff_pct,
            "ndvi_diff": ndvi_diff,
            "base_source": f"{base_snap.data_source} ({base_snap.spatial_resolution_m} m, {base_snap.snapshot_date})",
            "compare_source": f"{comp_snap.data_source} ({comp_snap.spatial_resolution_m} m, {comp_snap.snapshot_date})",
        },
        "land_use_transitions": [
            {
                "year": l.year,
                "wetland_pct": l.wetland_pct,
                "agriculture_pct": l.agriculture_pct,
                "urban_pct": l.urban_pct,
                "forest_pct": l.forest_pct,
                "water_bodies_pct": l.water_bodies_pct,
                "industrial_pct": l.industrial_pct,
                "conversion_near_boundary_km2": l.conversion_near_boundary_km2,
                "classification_source": l.classification_source,
            }
            for l in lulc
        ],
    }
