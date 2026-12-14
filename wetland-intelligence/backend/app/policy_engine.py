"""Conservation Policy Review Engine and measurable effectiveness evaluator."""

from typing import Any
from sqlalchemy.orm import Session

from app.models import (
    ConservationAction,
    EncroachmentEvent,
    LandUseObservation,
    PollutionHotspot,
    VegetationObservation,
    WaterQualityObservation,
    Wetland,
)


def compute_conservation_effectiveness(
    baseline_health: float,
    post_health: float,
    baseline_veg: float,
    post_veg: float,
    baseline_water: float,
    post_water: float,
) -> dict[str, Any]:
    """
    Calculate measurable before-and-after conservation effectiveness score (0-100)
    derived strictly from observed deltas in ecosystem health, vegetation coverage,
    and water quality indicators.
    """
    health_delta = post_health - baseline_health
    veg_delta = post_veg - baseline_veg
    water_delta = post_water - baseline_water

    # Weighted improvement index: baseline score 50 means status quo maintained;
    # positive deltas lift score up to 100, negative deltas drop score toward 0.
    weighted_delta = (0.4 * health_delta) + (0.3 * veg_delta) + (0.3 * water_delta)
    effectiveness_score = round(max(0.0, min(100.0, 55.0 + weighted_delta * 2.2)), 1)

    if effectiveness_score >= 75:
        rating = "High Effectiveness"
    elif effectiveness_score >= 55:
        rating = "Moderate Effectiveness"
    elif effectiveness_score >= 35:
        rating = "Limited Effectiveness"
    else:
        rating = "Ineffective / Declining"

    return {
        "effectiveness_score": effectiveness_score,
        "rating": rating,
        "deltas": {
            "health_score_delta": round(health_delta, 1),
            "vegetation_pct_delta": round(veg_delta, 1),
            "water_quality_delta": round(water_delta, 1),
        },
        "methodology": (
            "Weighted before-and-after indicator index: 40% ecosystem health delta + "
            "30% vegetation coverage delta + 30% water quality score delta."
        ),
    }


def evaluate_policy_gaps(wetland: Wetland, db: Session) -> dict[str, Any]:
    """
    Compare detected ecological pressures against active conservation actions
    and return evidence-backed policy recommendations.
    """
    latest_wq = (
        db.query(WaterQualityObservation)
        .filter(WaterQualityObservation.wetland_id == wetland.id)
        .order_by(WaterQualityObservation.recorded_date.desc())
        .first()
    )
    veg_obs = (
        db.query(VegetationObservation)
        .filter(VegetationObservation.wetland_id == wetland.id)
        .order_by(VegetationObservation.recorded_date.desc())
        .limit(2)
        .all()
    )
    lulc_obs = (
        db.query(LandUseObservation)
        .filter(LandUseObservation.wetland_id == wetland.id)
        .order_by(LandUseObservation.year.desc())
        .first()
    )
    encroachments = (
        db.query(EncroachmentEvent)
        .filter(EncroachmentEvent.wetland_id == wetland.id)
        .all()
    )
    pollutions = (
        db.query(PollutionHotspot)
        .filter(PollutionHotspot.wetland_id == wetland.id)
        .all()
    )
    actions = (
        db.query(ConservationAction)
        .filter(ConservationAction.wetland_id == wetland.id)
        .all()
    )

    identified_problems: list[dict[str, Any]] = []
    combined_action_text = " ".join(
        f"{a.restoration_activities} {a.pollution_control_measures} {a.encroachment_prevention_measures} {a.applicable_regulations}".lower()
        for a in actions
    )

    # 1. Vegetation coverage & NDVI decline
    veg_declining = False
    veg_evidence = "Insufficient time-series records."
    if veg_obs:
        latest_v = veg_obs[0]
        if latest_v.vegetation_loss_pct > 4.0 or latest_v.ndvi_mean < 0.42:
            veg_declining = True
            veg_evidence = (
                f"Coverage {latest_v.coverage_pct:.1f}%, loss {latest_v.vegetation_loss_pct:.1f}%, "
                f"mean NDVI {latest_v.ndvi_mean:.2f} ({latest_v.recorded_date})."
            )
    if veg_declining:
        covered = "restoration" in combined_action_text or "revegetation" in combined_action_text
        identified_problems.append(
            {
                "problem": "Declining vegetation coverage and canopy vigor",
                "severity": "High" if veg_obs[0].ndvi_mean < 0.35 else "Moderate",
                "evidence": veg_evidence,
                "existing_policy_coverage": "Partially Covered" if covered else "Policy Gap Detected",
                "recommended_actions": [
                    "Native wetland vegetation restoration and hydrological reconnection",
                    "Buffer-zone protection (minimum 100-300 m riparian setback)",
                    "Regular Sentinel-2 / Landsat NDVI satellite monitoring",
                ],
            }
        )

    # 2. High water pollution or pollution hotspots
    high_pollution = False
    pol_evidence = ""
    if latest_wq and (latest_wq.water_quality_score < 65 or latest_wq.nitrate_mg_l > 8.0):
        high_pollution = True
        pol_evidence = (
            f"Water quality score {latest_wq.water_quality_score:.1f}/100 ({latest_wq.pollution_classification}), "
            f"DO {latest_wq.dissolved_oxygen_mg_l:.1f} mg/L, Nitrate {latest_wq.nitrate_mg_l:.1f} mg/L."
        )
    elif any(p.severity in {"High", "Critical"} for p in pollutions):
        high_pollution = True
        pol_evidence = f"{len(pollutions)} documented pollution hotspot(s) affecting catchment."

    if high_pollution:
        covered = "wastewater" in combined_action_text or "effluent" in combined_action_text
        identified_problems.append(
            {
                "problem": "High water pollution and nutrient/effluent loading",
                "severity": "Critical" if wetland.pollution_severity_score >= 70 else "High",
                "evidence": pol_evidence,
                "existing_policy_coverage": "Partially Covered" if covered else "Policy Gap Detected",
                "recommended_actions": [
                    "Upstream wastewater treatment and constructed reed-bed biofiltration",
                    "Mandatory continuous industrial discharge monitoring and permits",
                    "Targeted pollution-source investigation and stormwater diversion",
                ],
            }
        )

    # 3. Wetland encroachment / area shrinkage
    area_loss_pct = (
        ((wetland.baseline_area_km2 - wetland.area_km2) / wetland.baseline_area_km2) * 100.0
        if wetland.baseline_area_km2 > 0
        else 0.0
    )
    if wetland.encroachment_risk_score >= 45 or len(encroachments) > 0 or area_loss_pct > 5.0:
        covered = "demarcation" in combined_action_text or "zoning" in combined_action_text
        identified_problems.append(
            {
                "problem": "Wetland encroachment and boundary shrinkage",
                "severity": "Critical" if wetland.encroachment_risk_score >= 70 else "High",
                "evidence": (
                    f"Encroachment risk {wetland.encroachment_risk_score:.1f}/100; "
                    f"{len(encroachments)} logged encroachment event(s); "
                    f"{area_loss_pct:.1f}% area change vs baseline."
                ),
                "existing_policy_coverage": "Partially Covered" if covered else "Policy Gap Detected",
                "recommended_actions": [
                    "Physical and cadastral GPS boundary demarcation",
                    "Periodic high-resolution GIS and drone/satellite change surveys",
                    "Strict enforcement of applicable national wetland protection regulations",
                ],
            }
        )

    # 4. Land-use conversion near boundary
    if lulc_obs and (lulc_obs.urban_pct + lulc_obs.industrial_pct > 18.0 or lulc_obs.conversion_near_boundary_km2 > 5.0):
        identified_problems.append(
            {
                "problem": "Rapid peri-wetland urban and agricultural land conversion",
                "severity": "Moderate",
                "evidence": (
                    f"Urban {lulc_obs.urban_pct:.1f}%, Industrial {lulc_obs.industrial_pct:.1f}%, "
                    f"Conversion near boundary {lulc_obs.conversion_near_boundary_km2:.1f} km² ({lulc_obs.year})."
                ),
                "existing_policy_coverage": "Zoning Review Recommended",
                "recommended_actions": [
                    "Designate ecological buffer zones in municipal master plans",
                    "Require Environmental Impact Assessments (EIA) for perimeter development",
                    "Incentivize sustainable agro-ecological practices in watershed buffer",
                ],
            }
        )

    avg_effectiveness = (
        round(sum(a.effectiveness_score for a in actions) / len(actions), 1)
        if actions
        else 0.0
    )

    return {
        "wetland_id": wetland.id,
        "wetland_name": wetland.name,
        "active_conservation_count": len([a for a in actions if a.status == "Active"]),
        "total_conservation_count": len(actions),
        "average_effectiveness_score": avg_effectiveness,
        "identified_problems": identified_problems,
        "policy_alignment_summary": (
            f"Evaluated {len(identified_problems)} ecological pressure(s) against "
            f"{len(actions)} documented conservation measure(s)."
        ),
    }
