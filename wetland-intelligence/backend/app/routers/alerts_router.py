"""Environmental alert center and configurable threshold endpoints."""

from datetime import date
from typing import Optional
from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy.orm import Session

from app.alert_engine import evaluate_wetland_thresholds
from app.auth import get_current_user, require_admin
from app.database import get_db
from app.models import Alert, AlertThreshold, User, Wetland
from app.schemas import AlertCreate, AlertStatusUpdate, ThresholdUpdate

router = APIRouter(prefix="/api/alerts", tags=["Alerts & Thresholds"])


@router.get("")
def list_alerts(
    wetland_id: Optional[int] = Query(default=None),
    severity: Optional[str] = Query(default=None),
    status_filter: Optional[str] = Query(default=None, alias="status"),
    origin: Optional[str] = Query(default=None),
    db: Session = Depends(get_db),
):
    query = db.query(Alert)
    if wetland_id is not None:
        query = query.filter(Alert.wetland_id == wetland_id)
    if severity and severity != "All":
        query = query.filter(Alert.severity == severity)
    if status_filter and status_filter != "All":
        query = query.filter(Alert.status == status_filter)
    if origin and origin != "All":
        query = query.filter(Alert.alert_origin == origin)

    rows = query.order_by(Alert.alert_date.desc(), Alert.id.desc()).all()
    w_map = {w.id: w.name for w in db.query(Wetland).all()}

    return {
        "items": [
            {
                "id": a.id,
                "wetland_id": a.wetland_id,
                "wetland_name": w_map.get(a.wetland_id, ""),
                "alert_type": a.alert_type,
                "severity": a.severity,
                "alert_date": str(a.alert_date),
                "title": a.title,
                "description": a.description,
                "recommended_action": a.recommended_action,
                "metric_name": a.metric_name,
                "metric_value": a.metric_value,
                "threshold_value": a.threshold_value,
                "status": a.status,
                "alert_origin": a.alert_origin,
            }
            for a in rows
        ]
    }


@router.post("", status_code=status.HTTP_201_CREATED)
def create_alert(
    payload: AlertCreate,
    _user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    w = db.query(Wetland).filter(Wetland.id == payload.wetland_id).first()
    if not w:
        raise HTTPException(status_code=404, detail="Wetland not found.")
    alert = Alert(
        wetland_id=payload.wetland_id,
        alert_type=payload.alert_type,
        severity=payload.severity,
        alert_date=date.today(),
        title=payload.title,
        description=payload.description,
        recommended_action=payload.recommended_action,
        status="Active",
        alert_origin=payload.alert_origin,
    )
    db.add(alert)
    db.commit()
    db.refresh(alert)
    return {"id": alert.id, "status": alert.status}


@router.patch("/{alert_id}")
def update_alert_status(
    alert_id: int,
    payload: AlertStatusUpdate,
    _user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    alert = db.query(Alert).filter(Alert.id == alert_id).first()
    if not alert:
        raise HTTPException(status_code=404, detail="Alert not found.")
    alert.status = payload.status
    db.commit()
    return {"id": alert.id, "status": alert.status}


@router.get("/thresholds")
def list_thresholds(db: Session = Depends(get_db)):
    rows = db.query(AlertThreshold).order_by(AlertThreshold.id.asc()).all()
    return {
        "items": [
            {
                "id": t.id,
                "metric_key": t.metric_key,
                "metric_label": t.metric_label,
                "unit": t.unit,
                "warning_threshold": t.warning_threshold,
                "critical_threshold": t.critical_threshold,
                "comparison_operator": t.comparison_operator,
            }
            for t in rows
        ]
    }


@router.put("/thresholds/{metric_key}")
def update_threshold(
    metric_key: str,
    payload: ThresholdUpdate,
    admin: User = Depends(require_admin),
    db: Session = Depends(get_db),
):
    th = db.query(AlertThreshold).filter(AlertThreshold.metric_key == metric_key).first()
    if not th:
        raise HTTPException(status_code=404, detail="Threshold metric not found.")
    th.warning_threshold = payload.warning_threshold
    th.critical_threshold = payload.critical_threshold
    th.updated_by = admin.id
    db.commit()
    return {"message": f"Updated threshold for {th.metric_label}."}


@router.post("/evaluate")
def run_threshold_evaluation(
    _user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    wetlands = db.query(Wetland).all()
    total_new = 0
    for w in wetlands:
        total_new += len(evaluate_wetland_thresholds(w, db))
    return {"evaluated_sites": len(wetlands), "new_alerts_created": total_new}
