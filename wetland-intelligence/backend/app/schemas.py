"""Pydantic v2 request/response schemas."""

from datetime import date, datetime
from typing import Any, Literal, Optional
from pydantic import BaseModel, Field


# --- Auth ---
class LoginRequest(BaseModel):
    email: str = Field(..., min_length=3, max_length=255)
    password: str = Field(..., min_length=6, max_length=128)


class RegisterRequest(BaseModel):
    email: str = Field(..., min_length=3, max_length=255)
    full_name: str = Field(..., min_length=2, max_length=255)
    organization: Optional[str] = Field(default="Independent Researcher", max_length=255)
    password: str = Field(..., min_length=8, max_length=128)


class UserOut(BaseModel):
    id: int
    email: str
    full_name: str
    organization: Optional[str]
    role: str
    is_active: bool
    created_at: datetime

    model_config = {"from_attributes": True}


class TokenResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"
    user: UserOut


# --- Wetlands ---
class WetlandCreate(BaseModel):
    code: str = Field(..., min_length=2, max_length=64)
    name: str = Field(..., min_length=2, max_length=255)
    ramsar_id: Optional[str] = None
    country: str = Field(..., min_length=2, max_length=120)
    state_province: Optional[str] = None
    nearest_city: Optional[str] = None
    region: str = Field(..., min_length=2, max_length=120)
    wetland_type: str = Field(..., min_length=2, max_length=120)
    protection_status: str = Field(..., min_length=2, max_length=120)
    latitude: float = Field(..., ge=-90, le=90)
    longitude: float = Field(..., ge=-180, le=180)
    area_km2: float = Field(..., gt=0)
    baseline_area_km2: Optional[float] = Field(default=None, gt=0)
    boundary_geojson: Optional[str] = None
    data_source: str = Field(default="Researcher Submission", max_length=255)
    is_demonstration_data: bool = True
    latest_dataset_date: Optional[date] = None
    description: Optional[str] = None


class WetlandUpdate(BaseModel):
    name: Optional[str] = None
    protection_status: Optional[str] = None
    area_km2: Optional[float] = Field(default=None, gt=0)
    health_status: Optional[Literal["Healthy", "Moderate", "Degraded", "Critical"]] = None
    health_score: Optional[float] = Field(default=None, ge=0, le=100)
    description: Optional[str] = None


# --- Observations ---
class WaterQualityCreate(BaseModel):
    wetland_id: int
    recorded_date: date
    station_name: str = Field(..., min_length=2, max_length=120)
    ph: float = Field(..., ge=0, le=14)
    dissolved_oxygen_mg_l: float = Field(..., ge=0, le=25)
    turbidity_ntu: float = Field(..., ge=0, le=2000)
    nitrate_mg_l: float = Field(..., ge=0, le=500)
    phosphate_mg_l: float = Field(..., ge=0, le=100)
    water_temp_c: float = Field(..., ge=-5, le=50)
    data_source: str = Field(default="Field Monitoring Station", max_length=255)
    is_demonstration_data: bool = True


class VegetationCreate(BaseModel):
    wetland_id: int
    recorded_date: date
    season: str = Field(..., min_length=2, max_length=32)
    coverage_pct: float = Field(..., ge=0, le=100)
    vegetation_loss_pct: float = Field(default=0.0, ge=0, le=100)
    vegetation_recovery_pct: float = Field(default=0.0, ge=0, le=100)
    ndvi_mean: float = Field(..., ge=-1, le=1)
    dominant_species: Optional[str] = None
    satellite_source: str = Field(default="Sentinel-2 L2A (Demonstration)", max_length=120)
    spatial_resolution_m: float = Field(default=10.0, gt=0)
    is_demonstration_data: bool = True


class EncroachmentCreate(BaseModel):
    wetland_id: int
    detected_date: date
    title: str = Field(..., min_length=3, max_length=255)
    category: str = Field(..., min_length=2, max_length=80)
    observation_type: Literal["Verified Field Observation", "Suspected / Algorithmically Detected"]
    risk_score: float = Field(..., ge=0, le=100)
    affected_area_ha: float = Field(..., ge=0)
    latitude: float = Field(..., ge=-90, le=90)
    longitude: float = Field(..., ge=-180, le=180)
    description: str = Field(..., min_length=5)
    data_source: str = Field(default="GIS Buffer Audit", max_length=255)
    is_demonstration_data: bool = True


class PollutionCreate(BaseModel):
    wetland_id: int
    reported_date: date
    hotspot_name: str = Field(..., min_length=3, max_length=255)
    pollution_type: Literal[
        "Solid Waste Disposal",
        "Industrial Discharge",
        "Sewage Contamination",
        "Plastic Pollution",
        "Agricultural Runoff",
    ]
    severity: Literal["Low", "Moderate", "High", "Critical"]
    severity_score: float = Field(..., ge=0, le=100)
    affected_area_km2: float = Field(default=0.5, ge=0)
    latitude: float = Field(..., ge=-90, le=90)
    longitude: float = Field(..., ge=-180, le=180)
    intervention_recommendation: str = Field(..., min_length=5)
    data_source: str = Field(default="Environmental Inspection", max_length=255)
    is_demonstration_data: bool = True


class ConservationCreate(BaseModel):
    wetland_id: int
    project_title: str = Field(..., min_length=3, max_length=255)
    responsible_authority: str = Field(..., min_length=2, max_length=255)
    status: Literal["Active", "Planned", "Completed", "Under Review"]
    action_category: str = Field(..., min_length=2, max_length=80)
    restoration_activities: str = Field(..., min_length=5)
    pollution_control_measures: str = Field(..., min_length=5)
    encroachment_prevention_measures: str = Field(..., min_length=5)
    applicable_regulations: str = Field(..., min_length=5)
    start_date: date
    target_end_date: Optional[date] = None
    baseline_health_score: float = Field(..., ge=0, le=100)
    post_action_health_score: float = Field(..., ge=0, le=100)
    baseline_vegetation_pct: float = Field(..., ge=0, le=100)
    post_action_vegetation_pct: float = Field(..., ge=0, le=100)
    baseline_water_score: float = Field(..., ge=0, le=100)
    post_action_water_score: float = Field(..., ge=0, le=100)
    data_source: str = Field(default="Conservation Registry", max_length=255)
    is_demonstration_data: bool = True


# --- Alerts ---
class ThresholdUpdate(BaseModel):
    warning_threshold: float
    critical_threshold: float


class AlertStatusUpdate(BaseModel):
    status: Literal["Active", "Acknowledged", "Resolved"]


class AlertCreate(BaseModel):
    wetland_id: int
    alert_type: str
    severity: Literal["Low", "Medium", "High", "Critical"]
    title: str
    description: str
    recommended_action: str
    alert_origin: Literal["Threshold Measurement", "Simulated Demonstration Alert"] = (
        "Simulated Demonstration Alert"
    )


# --- Admin ---
class UserRoleUpdate(BaseModel):
    role: Literal["admin", "researcher"]
    is_active: bool = True


# --- AI ---
class AIAnalyzeRequest(BaseModel):
    wetland_id: int
    focus_question: Optional[str] = None
    prefer_external_llm: bool = True


class GenericMessage(BaseModel):
    message: str
    details: Optional[dict[str, Any]] = None
