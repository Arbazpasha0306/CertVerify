"""Conservation action registry and Policy Review Engine endpoints."""

from typing import Optional
from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy.orm import Session

from app.auth import get_current_user
from app.database import get_db
from app.models import ConservationAction, User, Wetland
from app.policy_engine import compute_conservation_effectiveness, evaluate_policy_gaps
from app.schemas import ConservationCreate

router = APIRouter(prefix="/api/conservation", tags=["Conservation & Policy"])


@router.get("")
def list_conservation_actions(
    wetland_id: Optional[int] = Query(default=None),
    status_filter: Optional[str] = Query(default=None, alias="status"),
    db: Session = Depends(get_db),
):
    query = db.query(ConservationAction)
    if wetland_id is not None:
        query = query.filter(ConservationAction.wetland_id == wetland_id)
    if status_filter and status_filter != "All":
        query = query.filter(ConservationAction.status == status_filter)
    rows = query.order_by(ConservationAction.effectiveness_score.desc()).all()
    w_map = {w.id: w for w in db.query(Wetland).all()}

    items = []
    for c in rows:
        w = w_map.get(c.wetland_id)
        eff = compute_conservation_effectiveness(
            c.baseline_health_score,
            c.post_action_health_score,
            c.baseline_vegetation_pct,
            c.post_action_vegetation_pct,
            c.baseline_water_score,
            c.post_action_water_score,
        )
        items.append(
            {
                "id": c.id,
                "wetland_id": c.wetland_id,
                "wetland_name": w.name if w else "",
                "country": w.country if w else "",
                "project_title": c.project_title,
                "responsible_authority": c.responsible_authority,
                "status": c.status,
                "action_category": c.action_category,
                "restoration_activities": c.restoration_activities,
                "pollution_control_measures": c.pollution_control_measures,
                "encroachment_prevention_measures": c.encroachment_prevention_measures,
                "applicable_regulations": c.applicable_regulations,
                "start_date": str(c.start_date),
                "target_end_date": str(c.target_end_date) if c.target_end_date else None,
                "baseline_health_score": c.baseline_health_score,
                "post_action_health_score": c.post_action_health_score,
                "baseline_vegetation_pct": c.baseline_vegetation_pct,
                "post_action_vegetation_pct": c.post_action_vegetation_pct,
                "baseline_water_score": c.baseline_water_score,
                "post_action_water_score": c.post_action_water_score,
                "effectiveness_score": c.effectiveness_score,
                "effectiveness_details": eff,
                "data_source": c.data_source,
                "is_demonstration_data": c.is_demonstration_data,
            }
        )
    return {"items": items}


@router.post("", status_code=status.HTTP_201_CREATED)
def create_conservation_action(
    payload: ConservationCreate,
    _user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    w = db.query(Wetland).filter(Wetland.id == payload.wetland_id).first()
    if not w:
        raise HTTPException(status_code=404, detail="Wetland not found.")

    eff = compute_conservation_effectiveness(
        payload.baseline_health_score,
        payload.post_action_health_score,
        payload.baseline_vegetation_pct,
        payload.post_action_vegetation_pct,
        payload.baseline_water_score,
        payload.post_action_water_score,
    )
    action = ConservationAction(
        wetland_id=payload.wetland_id,
        project_title=payload.project_title,
        responsible_authority=payload.responsible_authority,
        status=payload.status,
        action_category=payload.action_category,
        restoration_activities=payload.restoration_activities,
        pollution_control_measures=payload.pollution_control_measures,
        encroachment_prevention_measures=payload.encroachment_prevention_measures,
        applicable_regulations=payload.applicable_regulations,
        start_date=payload.start_date,
        target_end_date=payload.target_end_date,
        baseline_health_score=payload.baseline_health_score,
        post_action_health_score=payload.post_action_health_score,
        baseline_vegetation_pct=payload.baseline_vegetation_pct,
        post_action_vegetation_pct=payload.post_action_vegetation_pct,
        baseline_water_score=payload.baseline_water_score,
        post_action_water_score=payload.post_action_water_score,
        effectiveness_score=eff["effectiveness_score"],
        latitude=w.latitude,
        longitude=w.longitude,
        data_source=payload.data_source,
        is_demonstration_data=payload.is_demonstration_data,
    )
    db.add(action)
    db.commit()
    db.refresh(action)
    return {"id": action.id, "effectiveness_score": action.effectiveness_score, "details": eff}


@router.get("/policy-review/{wetland_id}")
def get_policy_review(wetland_id: int, db: Session = Depends(get_db)):
    w = db.query(Wetland).filter(Wetland.id == wetland_id).first()
    if not w:
        raise HTTPException(status_code=404, detail="Wetland not found.")
    return evaluate_policy_gaps(w, db)
