"""Professional PDF (ReportLab) and CSV report generator for Wetland Intelligence."""

import csv
from datetime import datetime, timezone
import io
from reportlab.lib import colors
from reportlab.lib.pagesizes import A4
from reportlab.lib.styles import ParagraphStyle, getSampleStyleSheet
from reportlab.lib.units import mm
from reportlab.platypus import Paragraph, SimpleDocTemplate, Spacer, Table, TableStyle
from sqlalchemy.orm import Session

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


FOREST_GREEN = colors.HexColor("#134E3A")
EMERALD = colors.HexColor("#059669")
SOFT_SAGE = colors.HexColor("#ECFDF5")
SLATE_TEXT = colors.HexColor("#1E293B")
MUTED_TEXT = colors.HexColor("#475569")
BORDER_GREY = colors.HexColor("#CBD5E1")


def generate_wetland_pdf_bytes(wetland: Wetland, db: Session) -> bytes:
    """Build a multi-section government/academic PDF ecological report for a wetland."""
    buffer = io.BytesIO()
    doc = SimpleDocTemplate(
        buffer,
        pagesize=A4,
        leftMargin=16 * mm,
        rightMargin=16 * mm,
        topMargin=16 * mm,
        bottomMargin=16 * mm,
        title=f"Wetland Intelligence Report - {wetland.name}",
    )

    styles = getSampleStyleSheet()
    title_style = ParagraphStyle(
        "ReportTitle",
        parent=styles["Title"],
        fontSize=18,
        leading=22,
        textColor=FOREST_GREEN,
        spaceAfter=4,
    )
    subtitle_style = ParagraphStyle(
        "ReportSubtitle",
        parent=styles["Normal"],
        fontSize=9.5,
        textColor=MUTED_TEXT,
        spaceAfter=10,
    )
    h2_style = ParagraphStyle(
        "SectionHeading",
        parent=styles["Heading2"],
        fontSize=12.5,
        leading=16,
        textColor=FOREST_GREEN,
        spaceBefore=12,
        spaceAfter=6,
    )
    body_style = ParagraphStyle(
        "Body",
        parent=styles["Normal"],
        fontSize=9.5,
        leading=13.5,
        textColor=SLATE_TEXT,
        spaceAfter=6,
    )

    wq_list = (
        db.query(WaterQualityObservation)
        .filter(WaterQualityObservation.wetland_id == wetland.id)
        .order_by(WaterQualityObservation.recorded_date.desc())
        .limit(5)
        .all()
    )
    veg_list = (
        db.query(VegetationObservation)
        .filter(VegetationObservation.wetland_id == wetland.id)
        .order_by(VegetationObservation.recorded_date.desc())
        .limit(5)
        .all()
    )
    lulc_list = (
        db.query(LandUseObservation)
        .filter(LandUseObservation.wetland_id == wetland.id)
        .order_by(LandUseObservation.year.desc())
        .limit(3)
        .all()
    )
    enc_list = (
        db.query(EncroachmentEvent)
        .filter(EncroachmentEvent.wetland_id == wetland.id)
        .all()
    )
    pol_list = (
        db.query(PollutionHotspot)
        .filter(PollutionHotspot.wetland_id == wetland.id)
        .all()
    )
    hist_list = (
        db.query(HistoricalSnapshot)
        .filter(HistoricalSnapshot.wetland_id == wetland.id)
        .order_by(HistoricalSnapshot.snapshot_year.asc())
        .all()
    )
    cons_list = (
        db.query(ConservationAction)
        .filter(ConservationAction.wetland_id == wetland.id)
        .all()
    )
    policy_gaps = evaluate_policy_gaps(wetland, db)

    story = []
    story.append(Paragraph("WETLAND INTELLIGENCE — ECOLOGICAL & POLICY REPORT", title_style))
    story.append(
        Paragraph(
            f"Site: <b>{wetland.name}</b> ({wetland.code}) | Generated: "
            f"{datetime.now(timezone.utc).strftime('%Y-%m-%d %H:%M UTC')} | "
            f"Data Classification: <b>{'DEMONSTRATION DATA' if wetland.is_demonstration_data else 'OBSERVED REGISTRY DATA'}</b>",
            subtitle_style,
        )
    )

    # 1. Overview & Geographic Location
    story.append(Paragraph("1. Wetland Overview & Geographic Location", h2_style))
    overview_data = [
        ["Country / Region", f"{wetland.country} ({wetland.region})", "Ramsar ID", wetland.ramsar_id or "N/A"],
        ["State / City", f"{wetland.state_province or '-'} / {wetland.nearest_city or '-'}", "Wetland Type", wetland.wetland_type],
        ["Coordinates (WGS84)", f"{wetland.latitude:.4f}°, {wetland.longitude:.4f}°", "Protection Status", wetland.protection_status],
        ["Current Area", f"{wetland.area_km2:,.1f} km²", "Baseline Area", f"{wetland.baseline_area_km2:,.1f} km²"],
        ["Health Status", f"{wetland.health_status} ({wetland.health_score:.1f}/100)", "Latest Dataset Date", str(wetland.latest_dataset_date)],
    ]
    t_over = Table(overview_data, colWidths=[34 * mm, 56 * mm, 36 * mm, 52 * mm])
    t_over.setStyle(
        TableStyle(
            [
                ("BACKGROUND", (0, 0), (0, -1), SOFT_SAGE),
                ("BACKGROUND", (2, 0), (2, -1), SOFT_SAGE),
                ("GRID", (0, 0), (-1, -1), 0.5, BORDER_GREY),
                ("FONTSIZE", (0, 0), (-1, -1), 8.5),
                ("VALIGN", (0, 0), (-1, -1), "MIDDLE"),
                ("PADDING", (0, 0), (-1, -1), 5),
            ]
        )
    )
    story.append(t_over)
    story.append(Spacer(1, 4))
    if wetland.description:
        story.append(Paragraph(wetland.description, body_style))

    # 2. Environmental Indicators & GIS Spatial Snapshot Summary
    story.append(Paragraph("2. Key Environmental Indicators & GIS Spatial Snapshot", h2_style))
    area_delta = wetland.area_km2 - wetland.baseline_area_km2
    area_delta_pct = (area_delta / wetland.baseline_area_km2 * 100.0) if wetland.baseline_area_km2 > 0 else 0.0
    story.append(
        Paragraph(
            f"Water Quality Score: <b>{wetland.water_quality_score:.1f}/100</b> | "
            f"Mean Vegetation NDVI: <b>{wetland.vegetation_ndvi:.2f}</b> | "
            f"Encroachment Risk: <b>{wetland.encroachment_risk_score:.1f}/100</b> | "
            f"Pollution Severity: <b>{wetland.pollution_severity_score:.1f}/100</b> | "
            f"GIS Boundary Net Change: <b>{area_delta:+.1f} km² ({area_delta_pct:+.2f}%)</b>.",
            body_style,
        )
    )

    # 3. Historical Change Analysis
    story.append(Paragraph("3. Historical Change Analysis", h2_style))
    if hist_list:
        hist_rows = [["Year", "Area (km²)", "Water (km²)", "Vegetation %", "NDVI", "Source & Resolution"]]
        for h in hist_list:
            hist_rows.append(
                [
                    str(h.snapshot_year),
                    f"{h.area_km2:,.1f}",
                    f"{h.water_body_km2:,.1f}",
                    f"{h.vegetation_coverage_pct:.1f}%",
                    f"{h.ndvi_mean:.2f}",
                    f"{h.data_source} ({h.spatial_resolution_m}m)",
                ]
            )
        t_hist = Table(hist_rows, colWidths=[16 * mm, 24 * mm, 24 * mm, 26 * mm, 16 * mm, 72 * mm])
        t_hist.setStyle(
            TableStyle(
                [
                    ("BACKGROUND", (0, 0), (-1, 0), FOREST_GREEN),
                    ("TEXTCOLOR", (0, 0), (-1, 0), colors.white),
                    ("GRID", (0, 0), (-1, -1), 0.5, BORDER_GREY),
                    ("FONTSIZE", (0, 0), (-1, -1), 8),
                    ("PADDING", (0, 0), (-1, -1), 4),
                ]
            )
        )
        story.append(t_hist)
    else:
        story.append(Paragraph("No historical boundary snapshots recorded.", body_style))

    # 4. Water Quality Analysis
    story.append(Paragraph("4. Water Quality Monitoring", h2_style))
    if wq_list:
        wq_rows = [["Date", "Station", "pH", "DO (mg/L)", "Turb (NTU)", "NO3", "PO4", "Score", "Class"]]
        for w in wq_list:
            wq_rows.append(
                [
                    str(w.recorded_date),
                    w.station_name[:18],
                    f"{w.ph:.1f}",
                    f"{w.dissolved_oxygen_mg_l:.1f}",
                    f"{w.turbidity_ntu:.0f}",
                    f"{w.nitrate_mg_l:.1f}",
                    f"{w.phosphate_mg_l:.2f}",
                    f"{w.water_quality_score:.0f}",
                    w.pollution_classification,
                ]
            )
        t_wq = Table(wq_rows, colWidths=[22 * mm, 32 * mm, 13 * mm, 18 * mm, 18 * mm, 14 * mm, 14 * mm, 14 * mm, 33 * mm])
        t_wq.setStyle(
            TableStyle(
                [
                    ("BACKGROUND", (0, 0), (-1, 0), EMERALD),
                    ("TEXTCOLOR", (0, 0), (-1, 0), colors.white),
                    ("GRID", (0, 0), (-1, -1), 0.5, BORDER_GREY),
                    ("FONTSIZE", (0, 0), (-1, -1), 7.5),
                    ("PADDING", (0, 0), (-1, -1), 4),
                ]
            )
        )
        story.append(t_wq)
    else:
        story.append(Paragraph("No station water quality observations recorded.", body_style))

    # 5. Vegetation & Land-Use Analysis
    story.append(Paragraph("5. Vegetation & Land-Use / Land-Cover Analysis", h2_style))
    if veg_list:
        v = veg_list[0]
        story.append(
            Paragraph(
                f"Latest vegetation survey ({v.recorded_date}, {v.season}): Coverage <b>{v.coverage_pct:.1f}%</b>, "
                f"Mean NDVI <b>{v.ndvi_mean:.2f}</b>, Loss <b>{v.vegetation_loss_pct:.1f}%</b>, "
                f"Recovery <b>{v.vegetation_recovery_pct:.1f}%</b> (Source: {v.satellite_source}).",
                body_style,
            )
        )
    if lulc_list:
        l = lulc_list[0]
        story.append(
            Paragraph(
                f"Latest LULC ({l.year}, {l.classification_source}): Wetland <b>{l.wetland_pct:.1f}%</b>, "
                f"Water Bodies <b>{l.water_bodies_pct:.1f}%</b>, Forest <b>{l.forest_pct:.1f}%</b>, "
                f"Agriculture <b>{l.agriculture_pct:.1f}%</b>, Urban <b>{l.urban_pct:.1f}%</b>, "
                f"Industrial <b>{l.industrial_pct:.1f}%</b> (Boundary conversion: {l.conversion_near_boundary_km2:.1f} km²).",
                body_style,
            )
        )

    # 6. Encroachment & Pollution Assessment
    story.append(Paragraph("6. Encroachment & Pollution Assessment", h2_style))
    story.append(
        Paragraph(
            f"Recorded encroachment events: <b>{len(enc_list)}</b> | Pollution hotspots: <b>{len(pol_list)}</b>.",
            body_style,
        )
    )
    for e in enc_list[:4]:
        story.append(
            Paragraph(
                f"• <b>[{e.observation_type}]</b> {e.title} ({e.detected_date}) — Risk {e.risk_score:.0f}/100, "
                f"{e.affected_area_ha:.1f} ha: {e.description}",
                body_style,
            )
        )
    for p in pol_list[:4]:
        story.append(
            Paragraph(
                f"• <b>[{p.severity}]</b> {p.hotspot_name} ({p.pollution_type}) — "
                f"Intervention: {p.intervention_recommendation}",
                body_style,
            )
        )

    # 7. Conservation Actions & Policy Recommendations
    story.append(Paragraph("7. Conservation Actions & Policy Review Engine", h2_style))
    for c in cons_list:
        story.append(
            Paragraph(
                f"• <b>{c.project_title}</b> ({c.status}) — Authority: {c.responsible_authority} | "
                f"Effectiveness Score: <b>{c.effectiveness_score:.1f}/100</b> | Regulations: {c.applicable_regulations}",
                body_style,
            )
        )
    if policy_gaps["identified_problems"]:
        story.append(Paragraph("<b>Policy Gap Findings & Recommendations:</b>", body_style))
        for gap in policy_gaps["identified_problems"]:
            story.append(
                Paragraph(
                    f"• <b>{gap['problem']}</b> ({gap['existing_policy_coverage']}): "
                    + "; ".join(gap["recommended_actions"]),
                    body_style,
                )
            )

    # 8. Data Sources & Limitations
    story.append(Paragraph("8. Data Sources, Methodology & Limitations", h2_style))
    story.append(
        Paragraph(
            f"Primary Source Citation: {wetland.data_source} (Latest Date: {wetland.latest_dataset_date}). "
            "Spatial geometry calculations follow WGS84 (EPSG:4326) via Shapely/PostGIS definitions. "
            "Records tagged as DEMONSTRATION DATA are curated reference/synthetic benchmarks for analytical "
            "evaluation and must not be represented as live continuous satellite telemetry unless verified field "
            "or operational Earth Observation feeds are connected.",
            body_style,
        )
    )

    doc.build(story)
    return buffer.getvalue()


def generate_wetland_csv_text(wetlands: list[Wetland], db: Session) -> str:
    """Generate a comprehensive CSV export summarizing wetlands and latest indicators."""
    output = io.StringIO()
    writer = csv.writer(output)
    writer.writerow(
        [
            "Code",
            "Wetland Name",
            "Ramsar ID",
            "Country",
            "State/Province",
            "Nearest City",
            "Region",
            "Type",
            "Protection Status",
            "Latitude",
            "Longitude",
            "Current Area (km2)",
            "Baseline Area (km2)",
            "Area Change (%)",
            "Health Status",
            "Health Score",
            "Water Quality Score",
            "Mean NDVI",
            "Encroachment Risk",
            "Pollution Severity",
            "Active Conservation Projects",
            "Data Source",
            "Latest Dataset Date",
            "Data Provenance",
        ]
    )
    for w in wetlands:
        area_chg = (
            round(((w.area_km2 - w.baseline_area_km2) / w.baseline_area_km2) * 100.0, 2)
            if w.baseline_area_km2 > 0
            else 0.0
        )
        cons_count = (
            db.query(ConservationAction)
            .filter(ConservationAction.wetland_id == w.id, ConservationAction.status == "Active")
            .count()
        )
        writer.writerow(
            [
                w.code,
                w.name,
                w.ramsar_id or "",
                w.country,
                w.state_province or "",
                w.nearest_city or "",
                w.region,
                w.wetland_type,
                w.protection_status,
                w.latitude,
                w.longitude,
                w.area_km2,
                w.baseline_area_km2,
                area_chg,
                w.health_status,
                w.health_score,
                w.water_quality_score,
                w.vegetation_ndvi,
                w.encroachment_risk_score,
                w.pollution_severity_score,
                cons_count,
                w.data_source,
                str(w.latest_dataset_date),
                "DEMONSTRATION DATA" if w.is_demonstration_data else "OBSERVED DATA",
            ]
        )
    return output.getvalue()
