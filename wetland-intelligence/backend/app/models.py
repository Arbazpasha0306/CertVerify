"""SQLAlchemy ORM models mapping to the Wetland Intelligence spatial/relational schema."""

from datetime import date, datetime
from sqlalchemy import (
    Boolean,
    Column,
    Date,
    DateTime,
    Float,
    ForeignKey,
    Integer,
    String,
    Text,
    UniqueConstraint,
)
from sqlalchemy.orm import relationship

from app.database import Base


class User(Base):
    __tablename__ = "users"

    id = Column(Integer, primary_key=True, index=True)
    email = Column(String(255), unique=True, nullable=False, index=True)
    full_name = Column(String(255), nullable=False)
    organization = Column(String(255), nullable=True)
    role = Column(String(32), nullable=False, default="researcher")  # 'admin' | 'researcher'
    password_hash = Column(String(255), nullable=False)
    is_active = Column(Boolean, nullable=False, default=True)
    created_at = Column(DateTime, nullable=False, default=datetime.utcnow)
    last_login_at = Column(DateTime, nullable=True)


class RevokedToken(Base):
    __tablename__ = "revoked_tokens"

    jti = Column(String(128), primary_key=True)
    revoked_at = Column(DateTime, nullable=False, default=datetime.utcnow)
    expires_at = Column(DateTime, nullable=False)


class Wetland(Base):
    __tablename__ = "wetlands"

    id = Column(Integer, primary_key=True, index=True)
    code = Column(String(64), unique=True, nullable=False, index=True)
    name = Column(String(255), nullable=False, index=True)
    ramsar_id = Column(String(64), nullable=True)
    country = Column(String(120), nullable=False, index=True)
    state_province = Column(String(120), nullable=True, index=True)
    nearest_city = Column(String(120), nullable=True, index=True)
    region = Column(String(120), nullable=False, index=True)
    wetland_type = Column(String(120), nullable=False)
    protection_status = Column(String(120), nullable=False)
    latitude = Column(Float, nullable=False)
    longitude = Column(Float, nullable=False)
    boundary_geojson = Column(Text, nullable=False)  # GeoJSON Polygon or MultiPolygon
    area_km2 = Column(Float, nullable=False)
    baseline_area_km2 = Column(Float, nullable=False)
    health_status = Column(String(32), nullable=False)  # Healthy | Moderate | Degraded | Critical
    health_score = Column(Float, nullable=False)
    water_quality_score = Column(Float, nullable=False, default=0.0)
    vegetation_ndvi = Column(Float, nullable=False, default=0.0)
    encroachment_risk_score = Column(Float, nullable=False, default=0.0)
    pollution_severity_score = Column(Float, nullable=False, default=0.0)
    data_source = Column(String(255), nullable=False)
    is_demonstration_data = Column(Boolean, nullable=False, default=True)
    latest_dataset_date = Column(Date, nullable=False)
    description = Column(Text, nullable=True)
    created_at = Column(DateTime, nullable=False, default=datetime.utcnow)
    updated_at = Column(DateTime, nullable=False, default=datetime.utcnow, onupdate=datetime.utcnow)

    water_quality_observations = relationship(
        "WaterQualityObservation", back_populates="wetland", cascade="all, delete-orphan"
    )
    vegetation_observations = relationship(
        "VegetationObservation", back_populates="wetland", cascade="all, delete-orphan"
    )
    land_use_observations = relationship(
        "LandUseObservation", back_populates="wetland", cascade="all, delete-orphan"
    )
    encroachment_events = relationship(
        "EncroachmentEvent", back_populates="wetland", cascade="all, delete-orphan"
    )
    pollution_hotspots = relationship(
        "PollutionHotspot", back_populates="wetland", cascade="all, delete-orphan"
    )
    historical_snapshots = relationship(
        "HistoricalSnapshot", back_populates="wetland", cascade="all, delete-orphan"
    )
    conservation_actions = relationship(
        "ConservationAction", back_populates="wetland", cascade="all, delete-orphan"
    )
    alerts = relationship("Alert", back_populates="wetland", cascade="all, delete-orphan")


class WaterQualityObservation(Base):
    __tablename__ = "water_quality_observations"

    id = Column(Integer, primary_key=True, index=True)
    wetland_id = Column(Integer, ForeignKey("wetlands.id", ondelete="CASCADE"), nullable=False, index=True)
    recorded_date = Column(Date, nullable=False, index=True)
    station_name = Column(String(120), nullable=False)
    ph = Column(Float, nullable=False)
    dissolved_oxygen_mg_l = Column(Float, nullable=False)
    turbidity_ntu = Column(Float, nullable=False)
    nitrate_mg_l = Column(Float, nullable=False)
    phosphate_mg_l = Column(Float, nullable=False)
    water_temp_c = Column(Float, nullable=False)
    water_quality_score = Column(Float, nullable=False)
    pollution_classification = Column(String(48), nullable=False)
    data_source = Column(String(255), nullable=False)
    is_demonstration_data = Column(Boolean, nullable=False, default=True)
    created_at = Column(DateTime, nullable=False, default=datetime.utcnow)

    wetland = relationship("Wetland", back_populates="water_quality_observations")


class VegetationObservation(Base):
    __tablename__ = "vegetation_observations"

    id = Column(Integer, primary_key=True, index=True)
    wetland_id = Column(Integer, ForeignKey("wetlands.id", ondelete="CASCADE"), nullable=False, index=True)
    recorded_date = Column(Date, nullable=False, index=True)
    season = Column(String(32), nullable=False)
    coverage_pct = Column(Float, nullable=False)
    vegetation_loss_pct = Column(Float, nullable=False, default=0.0)
    vegetation_recovery_pct = Column(Float, nullable=False, default=0.0)
    ndvi_mean = Column(Float, nullable=False)
    ndvi_min = Column(Float, nullable=True)
    ndvi_max = Column(Float, nullable=True)
    dominant_species = Column(Text, nullable=True)
    satellite_source = Column(String(120), nullable=False)
    spatial_resolution_m = Column(Float, nullable=False, default=10.0)
    is_demonstration_data = Column(Boolean, nullable=False, default=True)
    created_at = Column(DateTime, nullable=False, default=datetime.utcnow)

    wetland = relationship("Wetland", back_populates="vegetation_observations")


class LandUseObservation(Base):
    __tablename__ = "land_use_observations"

    id = Column(Integer, primary_key=True, index=True)
    wetland_id = Column(Integer, ForeignKey("wetlands.id", ondelete="CASCADE"), nullable=False, index=True)
    year = Column(Integer, nullable=False, index=True)
    wetland_pct = Column(Float, nullable=False)
    agriculture_pct = Column(Float, nullable=False)
    urban_pct = Column(Float, nullable=False)
    forest_pct = Column(Float, nullable=False)
    water_bodies_pct = Column(Float, nullable=False)
    industrial_pct = Column(Float, nullable=False)
    conversion_near_boundary_km2 = Column(Float, nullable=False, default=0.0)
    classification_source = Column(String(160), nullable=False)
    spatial_resolution_m = Column(Float, nullable=False, default=30.0)
    is_demonstration_data = Column(Boolean, nullable=False, default=True)
    created_at = Column(DateTime, nullable=False, default=datetime.utcnow)

    wetland = relationship("Wetland", back_populates="land_use_observations")


class EncroachmentEvent(Base):
    __tablename__ = "encroachment_events"

    id = Column(Integer, primary_key=True, index=True)
    wetland_id = Column(Integer, ForeignKey("wetlands.id", ondelete="CASCADE"), nullable=False, index=True)
    detected_date = Column(Date, nullable=False)
    title = Column(String(255), nullable=False)
    category = Column(String(80), nullable=False)
    observation_type = Column(String(64), nullable=False)  # Verified Field Observation | Suspected / Algorithmically Detected
    risk_score = Column(Float, nullable=False)
    affected_area_ha = Column(Float, nullable=False)
    latitude = Column(Float, nullable=False)
    longitude = Column(Float, nullable=False)
    zone_geojson = Column(Text, nullable=True)
    description = Column(Text, nullable=False)
    verification_status = Column(String(48), nullable=False, default="Open")
    data_source = Column(String(255), nullable=False)
    is_demonstration_data = Column(Boolean, nullable=False, default=True)
    created_at = Column(DateTime, nullable=False, default=datetime.utcnow)

    wetland = relationship("Wetland", back_populates="encroachment_events")


class PollutionHotspot(Base):
    __tablename__ = "pollution_hotspots"

    id = Column(Integer, primary_key=True, index=True)
    wetland_id = Column(Integer, ForeignKey("wetlands.id", ondelete="CASCADE"), nullable=False, index=True)
    reported_date = Column(Date, nullable=False)
    hotspot_name = Column(String(255), nullable=False)
    pollution_type = Column(String(80), nullable=False)
    severity = Column(String(32), nullable=False)
    severity_score = Column(Float, nullable=False)
    affected_area_km2 = Column(Float, nullable=False, default=0.0)
    latitude = Column(Float, nullable=False)
    longitude = Column(Float, nullable=False)
    intervention_recommendation = Column(Text, nullable=False)
    status = Column(String(48), nullable=False, default="Active")
    data_source = Column(String(255), nullable=False)
    is_demonstration_data = Column(Boolean, nullable=False, default=True)
    created_at = Column(DateTime, nullable=False, default=datetime.utcnow)

    wetland = relationship("Wetland", back_populates="pollution_hotspots")


class HistoricalSnapshot(Base):
    __tablename__ = "historical_snapshots"
    __table_args__ = (UniqueConstraint("wetland_id", "snapshot_year", name="uq_wetland_year"),)

    id = Column(Integer, primary_key=True, index=True)
    wetland_id = Column(Integer, ForeignKey("wetlands.id", ondelete="CASCADE"), nullable=False, index=True)
    snapshot_year = Column(Integer, nullable=False, index=True)
    snapshot_date = Column(Date, nullable=False)
    area_km2 = Column(Float, nullable=False)
    water_body_km2 = Column(Float, nullable=False)
    vegetation_coverage_pct = Column(Float, nullable=False)
    ndvi_mean = Column(Float, nullable=False)
    urban_buffer_pct = Column(Float, nullable=False, default=0.0)
    boundary_geojson = Column(Text, nullable=False)
    data_source = Column(String(255), nullable=False)
    spatial_resolution_m = Column(Float, nullable=False)
    is_demonstration_data = Column(Boolean, nullable=False, default=True)

    wetland = relationship("Wetland", back_populates="historical_snapshots")


class ConservationAction(Base):
    __tablename__ = "conservation_actions"

    id = Column(Integer, primary_key=True, index=True)
    wetland_id = Column(Integer, ForeignKey("wetlands.id", ondelete="CASCADE"), nullable=False, index=True)
    project_title = Column(String(255), nullable=False)
    responsible_authority = Column(String(255), nullable=False)
    status = Column(String(48), nullable=False)
    action_category = Column(String(80), nullable=False)
    restoration_activities = Column(Text, nullable=False)
    pollution_control_measures = Column(Text, nullable=False)
    encroachment_prevention_measures = Column(Text, nullable=False)
    applicable_regulations = Column(Text, nullable=False)
    start_date = Column(Date, nullable=False)
    target_end_date = Column(Date, nullable=True)
    baseline_health_score = Column(Float, nullable=False)
    post_action_health_score = Column(Float, nullable=False)
    baseline_vegetation_pct = Column(Float, nullable=False)
    post_action_vegetation_pct = Column(Float, nullable=False)
    baseline_water_score = Column(Float, nullable=False)
    post_action_water_score = Column(Float, nullable=False)
    effectiveness_score = Column(Float, nullable=False)
    latitude = Column(Float, nullable=True)
    longitude = Column(Float, nullable=True)
    data_source = Column(String(255), nullable=False)
    is_demonstration_data = Column(Boolean, nullable=False, default=True)
    created_at = Column(DateTime, nullable=False, default=datetime.utcnow)

    wetland = relationship("Wetland", back_populates="conservation_actions")


class AlertThreshold(Base):
    __tablename__ = "alert_thresholds"

    id = Column(Integer, primary_key=True, index=True)
    metric_key = Column(String(64), unique=True, nullable=False)
    metric_label = Column(String(120), nullable=False)
    unit = Column(String(32), nullable=False)
    warning_threshold = Column(Float, nullable=False)
    critical_threshold = Column(Float, nullable=False)
    comparison_operator = Column(String(8), nullable=False)  # '>' or '<'
    updated_at = Column(DateTime, nullable=False, default=datetime.utcnow, onupdate=datetime.utcnow)
    updated_by = Column(Integer, ForeignKey("users.id"), nullable=True)


class Alert(Base):
    __tablename__ = "alerts"

    id = Column(Integer, primary_key=True, index=True)
    wetland_id = Column(Integer, ForeignKey("wetlands.id", ondelete="CASCADE"), nullable=False, index=True)
    alert_type = Column(String(64), nullable=False)
    severity = Column(String(32), nullable=False, index=True)
    alert_date = Column(Date, nullable=False)
    title = Column(String(255), nullable=False)
    description = Column(Text, nullable=False)
    recommended_action = Column(Text, nullable=False)
    metric_name = Column(String(64), nullable=True)
    metric_value = Column(Float, nullable=True)
    threshold_value = Column(Float, nullable=True)
    status = Column(String(32), nullable=False, default="Active", index=True)
    alert_origin = Column(String(48), nullable=False)  # Threshold Measurement | Simulated Demonstration Alert
    created_at = Column(DateTime, nullable=False, default=datetime.utcnow)

    wetland = relationship("Wetland", back_populates="alerts")


class UploadedDataset(Base):
    __tablename__ = "uploaded_datasets"

    id = Column(Integer, primary_key=True, index=True)
    dataset_name = Column(String(255), nullable=False)
    dataset_format = Column(String(32), nullable=False)
    target_module = Column(String(64), nullable=False)
    record_count = Column(Integer, nullable=False, default=0)
    validation_status = Column(String(32), nullable=False)
    validation_notes = Column(Text, nullable=True)
    source_citation = Column(String(255), nullable=False)
    is_demonstration_data = Column(Boolean, nullable=False, default=True)
    uploaded_by = Column(Integer, ForeignKey("users.id"), nullable=True)
    uploaded_at = Column(DateTime, nullable=False, default=datetime.utcnow)


class AIAnalysisReport(Base):
    __tablename__ = "ai_analysis_reports"

    id = Column(Integer, primary_key=True, index=True)
    wetland_id = Column(Integer, ForeignKey("wetlands.id", ondelete="CASCADE"), nullable=False, index=True)
    engine_mode = Column(String(64), nullable=False)
    generated_at = Column(DateTime, nullable=False, default=datetime.utcnow)
    overall_risk_level = Column(String(32), nullable=False)
    report_json = Column(Text, nullable=False)
