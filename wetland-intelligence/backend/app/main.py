"""FastAPI Application Entrypoint for Wetland Intelligence Platform."""

from contextlib import asynccontextmanager
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.config import get_settings
from app.database import Base, SessionLocal, engine
from app.routers import (
    admin_router,
    ai_router,
    alerts_router,
    auth_router,
    conservation_router,
    dashboard_router,
    data_router,
    historical_router,
    monitoring_router,
    reports_router,
    wetlands_router,
)
from app.seed_data import seed_database

settings = get_settings()


@asynccontextmanager
async def lifespan(_app: FastAPI):
    Base.metadata.create_all(bind=engine)
    db = SessionLocal()
    try:
        seed_database(db)
    finally:
        db.close()
    yield


app = FastAPI(
    title=settings.app_name,
    version="1.0.0",
    description=(
        "AI-Powered Global Wetland Monitoring and Conservation Platform REST API "
        "(GIS, Water Quality, Vegetation NDVI, LULC, Encroachment, Pollution, Policy & Reporting)."
    ),
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origin_list + ["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(auth_router.router)
app.include_router(dashboard_router.router)
app.include_router(wetlands_router.router)
app.include_router(monitoring_router.router)
app.include_router(historical_router.router)
app.include_router(ai_router.router)
app.include_router(conservation_router.router)
app.include_router(alerts_router.router)
app.include_router(reports_router.router)
app.include_router(data_router.router)
app.include_router(admin_router.router)


@app.get("/api/health")
def health_check():
    return {
        "status": "ok",
        "service": settings.app_name,
        "database_dialect": engine.dialect.name,
        "gemini_configured": bool(settings.gemini_api_key),
        "gee_enabled": settings.gee_enabled,
    }
