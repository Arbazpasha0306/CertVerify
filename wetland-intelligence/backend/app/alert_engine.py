"""Configurable threshold evaluation and environmental alert generation engine."""

from datetime import date
from typing import Any
from sqlalchemy.orm import Session

from app.models import (
    Alert,
    AlertThreshold,
    VegetationObservation,
    WaterQualityObservation,
    Wetland,
)


DEFAULT_THRESHOLDS = [
    {
        "metric_key": "water_quality_score",
        "metric_label": "Water Quality Index",
        "unit": "score (0-100)",
        "warning_threshold": 65.0,
        "critical_threshold": 45.0,
        "comparison_operator": "<",
    },
    {
        "metric_key": "dissolved_oxygen_mg_l",
        "metric_label": "Dissolved Oxygen (DO)",
        "unit": "mg/L",
        "warning_threshold": 5.5,
        "critical_threshold": 4.0,
        "comparison_operator": "<",
    },
    {
        "metric_key": "nitrate_mg_l",
        "metric_label": "Nitrate Concentration",
        "unit": "mg/L",
        "warning_threshold": 10.0,
        "critical_threshold": 20.0,
        "comparison_operator": ">",
    },
    {
        "metric_key": "vegetation_ndvi",
        "metric_label": "Mean Vegetation NDVI",
        "unit": "NDVI (-1 to 1)",
        "warning_threshold": 0.40,
        "critical_threshold": 0.28,
        "comparison_operator": "<",
    },
    {
        "metric_key": "area_loss_pct",
        "metric_label": "Wetland Area Loss vs Baseline",
        "unit": "%",
        "warning_threshold": 8.0,
        "critical_threshold": 18.0,
        "comparison_operator": ">",
    },
    {
        "metric_key": "encroachment_risk_score",
        "metric_label": "Encroachment Risk Index",
        "unit": "score (0-100)",
        "warning_threshold": 55.0,
        "critical_threshold": 75.0,
        "comparison_operator": ">",
    },
    {
        "metric_key": "pollution_severity_score",
        "metric_label": "Pollution Severity Index",
        "unit": "score (0-100)",
        "warning_threshold": 55.0,
        "critical_threshold": 75.0,
        "comparison_operator": ">",
    },
]


def ensure_default_thresholds(db: Session) -> None:
    """Seed default alert thresholds if none exist."""
    existing = {t.metric_key for t in db.query(AlertThreshold).all()}
    for item in DEFAULT_THRESHOLDS:
        if item["metric_key"] not in existing:
            db.add(AlertThreshold(**item))
    db.commit()


def evaluate_wetland_thresholds(wetland: Wetland, db: Session) -> list[dict[str, Any]]:
    """
    Evaluate a wetland's latest measurements against configured thresholds and
    create new Threshold Measurement alerts if no identical active alert exists.
    """
    thresholds = {t.metric_key: t for t in db.query(AlertThreshold).all()}
    latest_wq = (
        db.query(WaterQualityObservation)
        .filter(WaterQualityObservation.wetland_id == wetland.id)
        .order_by(WaterQualityObservation.recorded_date.desc())
        .first()
    )
    latest_veg = (
        db.query(VegetationObservation)
        .filter(VegetationObservation.wetland_id == wetland.id)
        .order_by(VegetationObservation.recorded_date.desc())
        .first()
    )

    area_loss_pct = (
        ((wetland.baseline_area_km2 - wetland.area_km2) / wetland.baseline_area_km2) * 100.0
        if wetland.baseline_area_km2 > 0
        else 0.0
    )

    metric_values: dict[str, tuple[float, str, str]] = {
        "water_quality_score": (
            latest_wq.water_quality_score if latest_wq else wetland.water_quality_score,
            "Water Quality",
            "Deploy upstream effluent sampling, aeration checks, and nutrient runoff controls.",
        ),
        "vegetation_ndvi": (
            latest_veg.ndvi_mean if latest_veg else wetland.vegetation_ndvi,
            "Vegetation Decline",
            "Initiate native wetland revegetation and inspect hydrological inflow channels.",
        ),
        "area_loss_pct": (
            round(area_loss_pct, 2),
            "Wetland Area Shrinkage",
            "Verify cadastral boundaries via GIS survey and review water allocation schedules.",
        ),
        "encroachment_risk_score": (
            wetland.encroachment_risk_score,
            "Encroachment Risk",
            "Dispatch field compliance team for boundary verification and stop-work enforcement.",
        ),
        "pollution_severity_score": (
            wetland.pollution_severity_score,
            "Pollution Hotspot",
            "Inspect documented discharge points and enforce wastewater pre-treatment rules.",
        ),
    }
    if latest_wq:
        metric_values["dissolved_oxygen_mg_l"] = (
            latest_wq.dissolved_oxygen_mg_l,
            "Water Quality",
            "Investigate hypoxic drivers (organic sewage load or thermal stratification).",
        )
        metric_values["nitrate_mg_l"] = (
            latest_wq.nitrate_mg_l,
            "Water Quality",
            "Audit agricultural fertilizer runoff and establish vegetative buffer strips.",
        )

    triggered: list[dict[str, Any]] = []
    for key, (val, alert_type, rec_action) in metric_values.items():
        th = thresholds.get(key)
        if not th:
            continue

        severity = None
        breached_threshold = None
        if th.comparison_operator == "<":
            if val <= th.critical_threshold:
                severity = "Critical"
                breached_threshold = th.critical_threshold
            elif val <= th.warning_threshold:
                severity = "High"
                breached_threshold = th.warning_threshold
        else:
            if val >= th.critical_threshold:
                severity = "Critical"
                breached_threshold = th.critical_threshold
            elif val >= th.warning_threshold:
                severity = "High"
                breached_threshold = th.warning_threshold

        if severity:
            existing_active = (
                db.query(Alert)
                .filter(
                    Alert.wetland_id == wetland.id,
                    Alert.metric_name == key,
                    Alert.status == "Active",
                )
                .first()
            )
            if not existing_active:
                origin = (
                    "Simulated Demonstration Alert"
                    if wetland.is_demonstration_data
                    else "Threshold Measurement"
                )
                new_alert = Alert(
                    wetland_id=wetland.id,
                    alert_type=alert_type,
                    severity=severity,
                    alert_date=date.today(),
                    title=f"{th.metric_label} threshold breached at {wetland.name}",
                    description=(
                        f"Measured {th.metric_label} = {val:.2f} {th.unit} "
                        f"(configured {severity.lower()} threshold: {th.comparison_operator} {breached_threshold} {th.unit})."
                    ),
                    recommended_action=rec_action,
                    metric_name=key,
                    metric_value=round(val, 2),
                    threshold_value=breached_threshold,
                    status="Active",
                    alert_origin=origin,
                )
                db.add(new_alert)
                db.commit()
                db.refresh(new_alert)
                triggered.append(
                    {
                        "id": new_alert.id,
                        "metric": key,
                        "severity": severity,
                        "value": val,
                        "threshold": breached_threshold,
                    }
                )
    return triggered
