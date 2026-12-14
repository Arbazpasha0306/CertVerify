"""AI Wetland Health Analyst: Explainable environmental intelligence with modular Gemini API support."""

from datetime import datetime, timezone
import json
from typing import Any, Optional
import httpx
from sqlalchemy.orm import Session

from app.config import get_settings
from app.models import (
    AIAnalysisReport,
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

settings = get_settings()


def _build_evidence_context(wetland: Wetland, db: Session) -> dict[str, Any]:
    """Aggregate all available monitoring indicators for a wetland into an auditable evidence packet."""
    wq_list = (
        db.query(WaterQualityObservation)
        .filter(WaterQualityObservation.wetland_id == wetland.id)
        .order_by(WaterQualityObservation.recorded_date.asc())
        .all()
    )
    veg_list = (
        db.query(VegetationObservation)
        .filter(VegetationObservation.wetland_id == wetland.id)
        .order_by(VegetationObservation.recorded_date.asc())
        .all()
    )
    lulc_list = (
        db.query(LandUseObservation)
        .filter(LandUseObservation.wetland_id == wetland.id)
        .order_by(LandUseObservation.year.asc())
        .all()
    )
    enc_list = (
        db.query(EncroachmentEvent)
        .filter(EncroachmentEvent.wetland_id == wetland.id)
        .order_by(EncroachmentEvent.detected_date.desc())
        .all()
    )
    pol_list = (
        db.query(PollutionHotspot)
        .filter(PollutionHotspot.wetland_id == wetland.id)
        .order_by(PollutionHotspot.severity_score.desc())
        .all()
    )
    snapshots = (
        db.query(HistoricalSnapshot)
        .filter(HistoricalSnapshot.wetland_id == wetland.id)
        .order_by(HistoricalSnapshot.snapshot_year.asc())
        .all()
    )
    actions = (
        db.query(ConservationAction)
        .filter(ConservationAction.wetland_id == wetland.id)
        .all()
    )
    policy_gap_report = evaluate_policy_gaps(wetland, db)

    area_change_pct = (
        round(((wetland.area_km2 - wetland.baseline_area_km2) / wetland.baseline_area_km2) * 100.0, 2)
        if wetland.baseline_area_km2 > 0
        else 0.0
    )

    return {
        "wetland": {
            "id": wetland.id,
            "code": wetland.code,
            "name": wetland.name,
            "country": wetland.country,
            "region": wetland.region,
            "wetland_type": wetland.wetland_type,
            "protection_status": wetland.protection_status,
            "area_km2": wetland.area_km2,
            "baseline_area_km2": wetland.baseline_area_km2,
            "area_change_pct": area_change_pct,
            "health_status": wetland.health_status,
            "health_score": wetland.health_score,
            "water_quality_score": wetland.water_quality_score,
            "vegetation_ndvi": wetland.vegetation_ndvi,
            "encroachment_risk_score": wetland.encroachment_risk_score,
            "pollution_severity_score": wetland.pollution_severity_score,
            "data_source": wetland.data_source,
            "is_demonstration_data": wetland.is_demonstration_data,
            "latest_dataset_date": str(wetland.latest_dataset_date),
        },
        "water_quality": [
            {
                "date": str(w.recorded_date),
                "station": w.station_name,
                "ph": w.ph,
                "do_mg_l": w.dissolved_oxygen_mg_l,
                "turbidity_ntu": w.turbidity_ntu,
                "nitrate_mg_l": w.nitrate_mg_l,
                "phosphate_mg_l": w.phosphate_mg_l,
                "temp_c": w.water_temp_c,
                "score": w.water_quality_score,
                "classification": w.pollution_classification,
            }
            for w in wq_list[-6:]
        ],
        "vegetation": [
            {
                "date": str(v.recorded_date),
                "season": v.season,
                "coverage_pct": v.coverage_pct,
                "loss_pct": v.vegetation_loss_pct,
                "recovery_pct": v.vegetation_recovery_pct,
                "ndvi_mean": v.ndvi_mean,
                "source": v.satellite_source,
            }
            for v in veg_list[-6:]
        ],
        "land_use": [
            {
                "year": l.year,
                "wetland_pct": l.wetland_pct,
                "agriculture_pct": l.agriculture_pct,
                "urban_pct": l.urban_pct,
                "forest_pct": l.forest_pct,
                "water_bodies_pct": l.water_bodies_pct,
                "industrial_pct": l.industrial_pct,
                "conversion_near_boundary_km2": l.conversion_near_boundary_km2,
            }
            for l in lulc_list
        ],
        "encroachment": [
            {
                "date": str(e.detected_date),
                "title": e.title,
                "category": e.category,
                "observation_type": e.observation_type,
                "risk_score": e.risk_score,
                "affected_area_ha": e.affected_area_ha,
            }
            for e in enc_list
        ],
        "pollution_hotspots": [
            {
                "name": p.hotspot_name,
                "type": p.pollution_type,
                "severity": p.severity,
                "score": p.severity_score,
                "affected_km2": p.affected_area_km2,
            }
            for p in pol_list
        ],
        "historical_snapshots": [
            {
                "year": s.snapshot_year,
                "area_km2": s.area_km2,
                "water_body_km2": s.water_body_km2,
                "vegetation_pct": s.vegetation_coverage_pct,
                "ndvi": s.ndvi_mean,
                "source": s.data_source,
                "resolution_m": s.spatial_resolution_m,
            }
            for s in snapshots
        ],
        "conservation_actions": [
            {
                "title": a.project_title,
                "authority": a.responsible_authority,
                "status": a.status,
                "effectiveness_score": a.effectiveness_score,
            }
            for a in actions
        ],
        "policy_gap_report": policy_gap_report,
    }


def _rule_based_report(
    ctx: dict[str, Any], focus_question: Optional[str] = None
) -> dict[str, Any]:
    """Generate a structured 8-section explainable environmental intelligence report."""
    w = ctx["wetland"]
    wq = ctx["water_quality"]
    veg = ctx["vegetation"]
    lulc = ctx["land_use"]
    enc = ctx["encroachment"]
    pol = ctx["pollution_hotspots"]
    hist = ctx["historical_snapshots"]
    cons = ctx["conservation_actions"]
    gaps = ctx["policy_gap_report"]

    # Determine overall risk level
    composite_risk = round(
        (100 - w["health_score"]) * 0.40
        + w["encroachment_risk_score"] * 0.30
        + w["pollution_severity_score"] * 0.30,
        1,
    )
    if composite_risk >= 65 or w["health_status"] == "Critical":
        risk_level = "Critical"
    elif composite_risk >= 45 or w["health_status"] == "Degraded":
        risk_level = "High"
    elif composite_risk >= 28:
        risk_level = "Moderate"
    else:
        risk_level = "Low"

    # 1. Current ecological condition
    sec1 = (
        f"{w['name']} ({w['country']}, {w['wetland_type']}) currently records an overall ecological "
        f"health score of {w['health_score']:.1f}/100 ({w['health_status']}). Active wetland extent is "
        f"{w['area_km2']:,.1f} km² compared with a reference baseline of {w['baseline_area_km2']:,.1f} km² "
        f"({w['area_change_pct']:+.2f}% net spatial change). Protection status: {w['protection_status']}."
    )

    # 2. Water quality assessment
    if wq:
        latest_w = wq[-1]
        first_w = wq[0]
        score_delta = round(latest_w["score"] - first_w["score"], 1)
        sec2 = (
            f"Latest monitoring at station '{latest_w['station']}' ({latest_w['date']}) reports a Water "
            f"Quality Score of {latest_w['score']:.1f}/100 ({latest_w['classification']}), reflecting a "
            f"{score_delta:+.1f} point shift since {first_w['date']}. Observed parameters: pH {latest_w['ph']:.2f}, "
            f"Dissolved Oxygen {latest_w['do_mg_l']:.2f} mg/L, Turbidity {latest_w['turbidity_ntu']:.1f} NTU, "
            f"Nitrate {latest_w['nitrate_mg_l']:.2f} mg/L, Phosphate {latest_w['phosphate_mg_l']:.2f} mg/L, "
            f"and temperature {latest_w['temp_c']:.1f}°C."
        )
    else:
        sec2 = f"Water quality index stands at {w['water_quality_score']:.1f}/100 based on site summary metadata; station-level time series pending upload."

    # 3. Vegetation condition
    if veg:
        latest_v = veg[-1]
        first_v = veg[0]
        cov_delta = round(latest_v["coverage_pct"] - first_v["coverage_pct"], 1)
        sec3 = (
            f"Canopy and emergent marsh coverage is {latest_v['coverage_pct']:.1f}% ({latest_v['season']}, "
            f"{latest_v['date']}), representing a {cov_delta:+.1f}% trajectory since {first_v['date']}. "
            f"Mean NDVI is {latest_v['ndvi_mean']:.2f} (recent loss {latest_v['loss_pct']:.1f}%, recovery "
            f"{latest_v['recovery_pct']:.1f}%) from {latest_v['source']}."
        )
    else:
        sec3 = f"Mean vegetation NDVI is {w['vegetation_ndvi']:.2f}; seasonal phenology records are recommended."

    # 4. Land-use changes
    if len(lulc) >= 2:
        early_l, late_l = lulc[0], lulc[-1]
        urb_diff = round(late_l["urban_pct"] - early_l["urban_pct"], 1)
        agr_diff = round(late_l["agriculture_pct"] - early_l["agriculture_pct"], 1)
        sec4 = (
            f"Between {early_l['year']} and {late_l['year']}, peri-wetland urban settlement shifted by "
            f"{urb_diff:+.1f}% (now {late_l['urban_pct']:.1f}%) and agriculture shifted by {agr_diff:+.1f}% "
            f"(now {late_l['agriculture_pct']:.1f}%). Cumulative boundary-zone land conversion reached "
            f"{late_l['conversion_near_boundary_km2']:.1f} km², leaving {late_l['wetland_pct']:.1f}% core wetland cover."
        )
    elif lulc:
        l0 = lulc[0]
        sec4 = (
            f"Latest land-use classification ({l0['year']}) shows {l0['wetland_pct']:.1f}% wetland, "
            f"{l0['agriculture_pct']:.1f}% agriculture, {l0['urban_pct']:.1f}% urban, and "
            f"{l0['water_bodies_pct']:.1f}% open water."
        )
    else:
        sec4 = "Multi-year LULC classification layers are not yet ingested for this site."

    # 5. Encroachment risks
    verified_cnt = sum(1 for e in enc if e["observation_type"] == "Verified Field Observation")
    suspected_cnt = len(enc) - verified_cnt
    if enc:
        total_ha = round(sum(e["affected_area_ha"] for e in enc), 1)
        sec5 = (
            f"Composite encroachment risk score is {w['encroachment_risk_score']:.1f}/100 across "
            f"{len(enc)} recorded zone(s) totaling {total_ha} ha. Evidence breakdown: {verified_cnt} verified "
            f"field observation(s) and {suspected_cnt} suspected/algorithmically detected anomaly(ies). "
            f"Primary driver: {enc[0]['title']} ({enc[0]['category']})."
        )
    else:
        sec5 = f"Encroachment risk score is {w['encroachment_risk_score']:.1f}/100 with no active perimeter intrusion polygons recorded."

    # 6. Pollution concerns
    if pol:
        top_p = pol[0]
        sec6 = (
            f"{len(pol)} active pollution hotspot(s) identified (composite severity {w['pollution_severity_score']:.1f}/100). "
            f"Highest priority hotspot: '{top_p['name']}' classified as {top_p['severity']} severity "
            f"({top_p['type']}, affecting ~{top_p['affected_km2']:.1f} km²)."
        )
    else:
        sec6 = f"Pollution severity index is {w['pollution_severity_score']:.1f}/100 with no acute point-source hotspots logged."

    # 7. Historical ecological changes
    if len(hist) >= 2:
        h0, h1 = hist[0], hist[-1]
        h_area_pct = round(((h1["area_km2"] - h0["area_km2"]) / max(h0["area_km2"], 0.1)) * 100.0, 2)
        sec7 = (
            f"Multi-temporal archive ({h0['year']}–{h1['year']}) indicates a {h_area_pct:+.2f}% boundary extent shift "
            f"from {h0['area_km2']:,.1f} km² ({h0['source']}, {h0['resolution_m']} m) to {h1['area_km2']:,.1f} km² "
            f"({h1['source']}, {h1['resolution_m']} m). Open water shifted from {h0['water_body_km2']:,.1f} km² to "
            f"{h1['water_body_km2']:,.1f} km² while vegetation coverage moved from {h0['vegetation_pct']:.1f}% to {h1['vegetation_pct']:.1f}%."
        )
    else:
        sec7 = "Historical boundary snapshots span fewer than two epochs; upload multi-year GeoJSON boundaries for change attribution."

    # 8. Recommended conservation actions
    prioritized_actions: list[str] = []
    for prob in gaps["identified_problems"]:
        prioritized_actions.extend(prob["recommended_actions"])
    if not prioritized_actions:
        prioritized_actions = [
            "Maintain quarterly water-quality and Sentinel-2 NDVI surveillance",
            "Preserve existing hydrological inflow regimes and Ramsar buffer enforcement",
            "Continue community-based wetland stewardship programs",
        ]
    # Deduplicate preserving order
    deduped_actions = list(dict.fromkeys(prioritized_actions))
    sec8 = (
        f"Based on {len(gaps['identified_problems'])} detected ecological gap(s) and "
        f"{len(cons)} existing conservation program(s) (mean effectiveness {gaps['average_effectiveness_score']:.1f}/100), "
        f"recommended priority interventions are: " + "; ".join(deduped_actions[:5]) + "."
    )

    causes = []
    if w["water_quality_score"] < 65:
        causes.append("Nutrient enrichment and untreated effluent inflow degrading dissolved oxygen")
    if w["encroachment_risk_score"] >= 50:
        causes.append("Perimeter land conversion, drainage, or informal construction pressure")
    if w["vegetation_ndvi"] < 0.45:
        causes.append("Hydrological alteration or salinity/drought stress reducing emergent vegetation vigor")
    if w["pollution_severity_score"] >= 50:
        causes.append("Point-source industrial/municipal waste and solid plastic accumulation")
    if not causes:
        causes.append("Seasonal hydrological variability within manageable ecological resilience bounds")

    risk_predictions = {
        "overall_risk_level": risk_level,
        "composite_risk_index": composite_risk,
        "projected_5yr_area_loss_pct": round(max(0.5, abs(min(0.0, w["area_change_pct"])) * 0.45 + w["encroachment_risk_score"] * 0.08), 1),
        "eutrophication_risk": "High" if w["water_quality_score"] < 55 else ("Moderate" if w["water_quality_score"] < 75 else "Low"),
        "habitat_fragmentation_risk": "High" if w["encroachment_risk_score"] >= 60 else "Moderate",
    }

    answer_to_focus = None
    if focus_question:
        answer_to_focus = (
            f"Regarding '{focus_question}': Current evidence for {w['name']} shows health score "
            f"{w['health_score']:.1f}/100 ({w['health_status']}), composite risk {composite_risk}/100 ({risk_level}), "
            f"and {len(gaps['identified_problems'])} priority policy gap(s). Recommended focus: {deduped_actions[0]}."
        )

    provenance_notice = (
        f"EVIDENCE & PROVENANCE NOTICE: Analysis derived from dataset '{w['data_source']}' "
        f"(latest record: {w['latest_dataset_date']}). "
        + (
            "This dataset is tagged as DEMONSTRATION DATA for academic/system evaluation; "
            "model predictions must not be cited as verified real-time satellite observations."
            if w["is_demonstration_data"]
            else "Verified observation records ingested into platform registry; predictive risk projections remain analytical estimates."
        )
    )

    return {
        "wetland_id": w["id"],
        "wetland_name": w["name"],
        "engine_mode": "Explainable Rule-Based Environmental Intelligence Engine",
        "generated_at": datetime.now(timezone.utc).isoformat(),
        "overall_risk_level": risk_level,
        "composite_risk_index": composite_risk,
        "sections": {
            "1_current_ecological_condition": sec1,
            "2_water_quality_assessment": sec2,
            "3_vegetation_condition": sec3,
            "4_land_use_changes": sec4,
            "5_encroachment_risks": sec5,
            "6_pollution_concerns": sec6,
            "7_historical_ecological_changes": sec7,
            "8_recommended_conservation_actions": sec8,
        },
        "potential_causes": causes,
        "risk_predictions": risk_predictions,
        "conservation_priorities": deduped_actions[:6],
        "focus_question_response": answer_to_focus,
        "provenance_notice": provenance_notice,
    }


async def generate_ai_wetland_report(
    wetland: Wetland,
    db: Session,
    focus_question: Optional[str] = None,
    prefer_external_llm: bool = True,
) -> dict[str, Any]:
    """
    Generate structured wetland health analysis.
    Uses Gemini API when GEMINI_API_KEY is configured and prefer_external_llm=True,
    otherwise seamlessly executes the deterministic explainable rule-based engine.
    """
    ctx = _build_evidence_context(wetland, db)
    report = _rule_based_report(ctx, focus_question=focus_question)

    if prefer_external_llm and settings.gemini_api_key:
        prompt = (
            "You are the AI Wetland Health Analyst. Based strictly on the JSON evidence below, "
            "refine a concise executive scientific summary and answer the focus question if provided. "
            "Never claim demonstration data is live satellite telemetry. Return JSON with keys "
            "`executive_narrative` and `focus_answer`.\n\n"
            f"Focus question: {focus_question or 'General ecological assessment'}\n"
            f"Evidence JSON: {json.dumps(ctx)[:9000]}"
        )
        url = (
            f"https://generativelanguage.googleapis.com/v1beta/models/"
            f"{settings.gemini_model}:generateContent?key={settings.gemini_api_key}"
        )
        try:
            async with httpx.AsyncClient(timeout=18.0) as client:
                resp = await client.post(
                    url,
                    json={
                        "contents": [{"parts": [{"text": prompt}]}],
                        "generationConfig": {"responseMimeType": "application/json"},
                    },
                )
            if resp.status_code == 200:
                data = resp.json()
                text = (
                    data.get("candidates", [{}])[0]
                    .get("content", {})
                    .get("parts", [{}])[0]
                    .get("text", "")
                )
                parsed = json.loads(text)
                report["engine_mode"] = f"Hybrid Gemini ({settings.gemini_model}) + Rule-Based Engine"
                if parsed.get("executive_narrative"):
                    report["executive_narrative"] = parsed["executive_narrative"]
                if parsed.get("focus_answer"):
                    report["focus_question_response"] = parsed["focus_answer"]
        except Exception:
            # Keep deterministic engine result on API timeout or network unavailability
            pass

    saved = AIAnalysisReport(
        wetland_id=wetland.id,
        engine_mode=report["engine_mode"],
        overall_risk_level=report["overall_risk_level"],
        report_json=json.dumps(report),
    )
    db.add(saved)
    db.commit()
    return report
