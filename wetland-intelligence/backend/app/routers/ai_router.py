"""AI Wetland Health Analyst endpoints."""

import json
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session

from app.ai_analyst import generate_ai_wetland_report
from app.database import get_db
from app.models import AIAnalysisReport, Wetland
from app.schemas import AIAnalyzeRequest

router = APIRouter(prefix="/api/ai", tags=["AI Environmental Intelligence"])


@router.post("/analyze")
async def analyze_wetland(payload: AIAnalyzeRequest, db: Session = Depends(get_db)):
    wetland = db.query(Wetland).filter(Wetland.id == payload.wetland_id).first()
    if not wetland:
        raise HTTPException(status_code=404, detail="Wetland not found.")
    report = await generate_ai_wetland_report(
        wetland,
        db,
        focus_question=payload.focus_question,
        prefer_external_llm=payload.prefer_external_llm,
    )
    return report


@router.get("/history/{wetland_id}")
def get_analysis_history(wetland_id: int, db: Session = Depends(get_db)):
    rows = (
        db.query(AIAnalysisReport)
        .filter(AIAnalysisReport.wetland_id == wetland_id)
        .order_by(AIAnalysisReport.generated_at.desc())
        .limit(10)
        .all()
    )
    return {
        "items": [
            {
                "id": r.id,
                "engine_mode": r.engine_mode,
                "overall_risk_level": r.overall_risk_level,
                "generated_at": r.generated_at.isoformat(),
                "report": json.loads(r.report_json),
            }
            for r in rows
        ]
    }
