-- ==============================================================================
-- WETLAND INTELLIGENCE PLATFORM - POSTGRESQL + POSTGIS SPATIAL SCHEMA
-- Compatible with PostgreSQL 15+ and PostGIS 3.4+
-- ==============================================================================

CREATE EXTENSION IF NOT EXISTS postgis;
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- ------------------------------------------------------------------------------
-- 1. USERS & AUTHENTICATION
-- ------------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS users (
    id SERIAL PRIMARY KEY,
    email VARCHAR(255) UNIQUE NOT NULL,
    full_name VARCHAR(255) NOT NULL,
    organization VARCHAR(255),
    role VARCHAR(32) NOT NULL CHECK (role IN ('admin', 'researcher')),
    password_hash VARCHAR(255) NOT NULL,
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    last_login_at TIMESTAMPTZ
);

CREATE TABLE IF NOT EXISTS revoked_tokens (
    jti VARCHAR(128) PRIMARY KEY,
    revoked_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    expires_at TIMESTAMPTZ NOT NULL
);

-- ------------------------------------------------------------------------------
-- 2. CORE WETLANDS SPATIAL REGISTRY
-- ------------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS wetlands (
    id SERIAL PRIMARY KEY,
    code VARCHAR(64) UNIQUE NOT NULL,
    name VARCHAR(255) NOT NULL,
    ramsar_id VARCHAR(64),
    country VARCHAR(120) NOT NULL,
    state_province VARCHAR(120),
    nearest_city VARCHAR(120),
    region VARCHAR(120) NOT NULL,
    wetland_type VARCHAR(120) NOT NULL,
    protection_status VARCHAR(120) NOT NULL,
    centroid GEOMETRY(Point, 4326) NOT NULL,
    boundary_geom GEOMETRY(MultiPolygon, 4326),
    latitude DOUBLE PRECISION NOT NULL,
    longitude DOUBLE PRECISION NOT NULL,
    area_km2 DOUBLE PRECISION NOT NULL CHECK (area_km2 >= 0),
    baseline_area_km2 DOUBLE PRECISION NOT NULL CHECK (baseline_area_km2 >= 0),
    health_status VARCHAR(32) NOT NULL CHECK (health_status IN ('Healthy', 'Moderate', 'Degraded', 'Critical')),
    health_score DOUBLE PRECISION NOT NULL CHECK (health_score BETWEEN 0 AND 100),
    water_quality_score DOUBLE PRECISION NOT NULL DEFAULT 0,
    vegetation_ndvi DOUBLE PRECISION NOT NULL DEFAULT 0,
    encroachment_risk_score DOUBLE PRECISION NOT NULL DEFAULT 0,
    pollution_severity_score DOUBLE PRECISION NOT NULL DEFAULT 0,
    data_source VARCHAR(255) NOT NULL,
    is_demonstration_data BOOLEAN NOT NULL DEFAULT TRUE,
    latest_dataset_date DATE NOT NULL,
    description TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_wetlands_centroid ON wetlands USING GIST (centroid);
CREATE INDEX IF NOT EXISTS idx_wetlands_boundary ON wetlands USING GIST (boundary_geom);
CREATE INDEX IF NOT EXISTS idx_wetlands_country ON wetlands (country);
CREATE INDEX IF NOT EXISTS idx_wetlands_region ON wetlands (region);
CREATE INDEX IF NOT EXISTS idx_wetlands_status ON wetlands (health_status);

-- ------------------------------------------------------------------------------
-- 3. MODULE A: WATER QUALITY MONITORING
-- ------------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS water_quality_observations (
    id SERIAL PRIMARY KEY,
    wetland_id INTEGER NOT NULL REFERENCES wetlands(id) ON DELETE CASCADE,
    recorded_date DATE NOT NULL,
    station_name VARCHAR(120) NOT NULL,
    ph DOUBLE PRECISION NOT NULL,
    dissolved_oxygen_mg_l DOUBLE PRECISION NOT NULL,
    turbidity_ntu DOUBLE PRECISION NOT NULL,
    nitrate_mg_l DOUBLE PRECISION NOT NULL,
    phosphate_mg_l DOUBLE PRECISION NOT NULL,
    water_temp_c DOUBLE PRECISION NOT NULL,
    water_quality_score DOUBLE PRECISION NOT NULL,
    pollution_classification VARCHAR(48) NOT NULL,
    data_source VARCHAR(255) NOT NULL,
    is_demonstration_data BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_wq_wetland_date ON water_quality_observations (wetland_id, recorded_date DESC);

-- ------------------------------------------------------------------------------
-- 4. MODULE B: VEGETATION MONITORING
-- ------------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS vegetation_observations (
    id SERIAL PRIMARY KEY,
    wetland_id INTEGER NOT NULL REFERENCES wetlands(id) ON DELETE CASCADE,
    recorded_date DATE NOT NULL,
    season VARCHAR(32) NOT NULL,
    coverage_pct DOUBLE PRECISION NOT NULL CHECK (coverage_pct BETWEEN 0 AND 100),
    vegetation_loss_pct DOUBLE PRECISION NOT NULL DEFAULT 0,
    vegetation_recovery_pct DOUBLE PRECISION NOT NULL DEFAULT 0,
    ndvi_mean DOUBLE PRECISION NOT NULL CHECK (ndvi_mean BETWEEN -1 AND 1),
    ndvi_min DOUBLE PRECISION,
    ndvi_max DOUBLE PRECISION,
    dominant_species TEXT,
    satellite_source VARCHAR(120) NOT NULL,
    spatial_resolution_m DOUBLE PRECISION NOT NULL DEFAULT 10,
    is_demonstration_data BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_veg_wetland_date ON vegetation_observations (wetland_id, recorded_date DESC);

-- ------------------------------------------------------------------------------
-- 5. MODULE C: LAND-USE AND LAND-COVER (LULC) MONITORING
-- ------------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS land_use_observations (
    id SERIAL PRIMARY KEY,
    wetland_id INTEGER NOT NULL REFERENCES wetlands(id) ON DELETE CASCADE,
    year INTEGER NOT NULL,
    wetland_pct DOUBLE PRECISION NOT NULL,
    agriculture_pct DOUBLE PRECISION NOT NULL,
    urban_pct DOUBLE PRECISION NOT NULL,
    forest_pct DOUBLE PRECISION NOT NULL,
    water_bodies_pct DOUBLE PRECISION NOT NULL,
    industrial_pct DOUBLE PRECISION NOT NULL,
    conversion_near_boundary_km2 DOUBLE PRECISION NOT NULL DEFAULT 0,
    classification_source VARCHAR(160) NOT NULL,
    spatial_resolution_m DOUBLE PRECISION NOT NULL DEFAULT 30,
    is_demonstration_data BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_lulc_wetland_year ON land_use_observations (wetland_id, year DESC);

-- ------------------------------------------------------------------------------
-- 6. MODULE D: ENCROACHMENT DETECTION
-- ------------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS encroachment_events (
    id SERIAL PRIMARY KEY,
    wetland_id INTEGER NOT NULL REFERENCES wetlands(id) ON DELETE CASCADE,
    detected_date DATE NOT NULL,
    title VARCHAR(255) NOT NULL,
    category VARCHAR(80) NOT NULL,
    observation_type VARCHAR(48) NOT NULL CHECK (
        observation_type IN ('Verified Field Observation', 'Suspected / Algorithmically Detected')
    ),
    risk_score DOUBLE PRECISION NOT NULL CHECK (risk_score BETWEEN 0 AND 100),
    affected_area_ha DOUBLE PRECISION NOT NULL CHECK (affected_area_ha >= 0),
    location_geom GEOMETRY(Point, 4326),
    zone_geom GEOMETRY(Polygon, 4326),
    latitude DOUBLE PRECISION NOT NULL,
    longitude DOUBLE PRECISION NOT NULL,
    description TEXT NOT NULL,
    verification_status VARCHAR(48) NOT NULL DEFAULT 'Open',
    data_source VARCHAR(255) NOT NULL,
    is_demonstration_data BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_encroachment_geom ON encroachment_events USING GIST (location_geom);

-- ------------------------------------------------------------------------------
-- 7. MODULE E: WASTE AND POLLUTION MONITORING
-- ------------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS pollution_hotspots (
    id SERIAL PRIMARY KEY,
    wetland_id INTEGER NOT NULL REFERENCES wetlands(id) ON DELETE CASCADE,
    reported_date DATE NOT NULL,
    hotspot_name VARCHAR(255) NOT NULL,
    pollution_type VARCHAR(80) NOT NULL CHECK (
        pollution_type IN ('Solid Waste Disposal', 'Industrial Discharge', 'Sewage Contamination', 'Plastic Pollution', 'Agricultural Runoff')
    ),
    severity VARCHAR(32) NOT NULL CHECK (severity IN ('Low', 'Moderate', 'High', 'Critical')),
    severity_score DOUBLE PRECISION NOT NULL CHECK (severity_score BETWEEN 0 AND 100),
    affected_area_km2 DOUBLE PRECISION NOT NULL DEFAULT 0,
    hotspot_geom GEOMETRY(Point, 4326),
    latitude DOUBLE PRECISION NOT NULL,
    longitude DOUBLE PRECISION NOT NULL,
    intervention_recommendation TEXT NOT NULL,
    status VARCHAR(48) NOT NULL DEFAULT 'Active',
    data_source VARCHAR(255) NOT NULL,
    is_demonstration_data BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_pollution_geom ON pollution_hotspots USING GIST (hotspot_geom);

-- ------------------------------------------------------------------------------
-- 8. HISTORICAL BOUNDARY & CONDITION SNAPSHOTS
-- ------------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS historical_snapshots (
    id SERIAL PRIMARY KEY,
    wetland_id INTEGER NOT NULL REFERENCES wetlands(id) ON DELETE CASCADE,
    snapshot_year INTEGER NOT NULL,
    snapshot_date DATE NOT NULL,
    area_km2 DOUBLE PRECISION NOT NULL,
    water_body_km2 DOUBLE PRECISION NOT NULL,
    vegetation_coverage_pct DOUBLE PRECISION NOT NULL,
    ndvi_mean DOUBLE PRECISION NOT NULL,
    urban_buffer_pct DOUBLE PRECISION NOT NULL DEFAULT 0,
    boundary_geom GEOMETRY(MultiPolygon, 4326),
    boundary_geojson TEXT NOT NULL,
    data_source VARCHAR(255) NOT NULL,
    spatial_resolution_m DOUBLE PRECISION NOT NULL,
    is_demonstration_data BOOLEAN NOT NULL DEFAULT TRUE,
    UNIQUE (wetland_id, snapshot_year)
);

-- ------------------------------------------------------------------------------
-- 9. CONSERVATION ACTIONS & POLICY FRAMEWORK
-- ------------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS conservation_actions (
    id SERIAL PRIMARY KEY,
    wetland_id INTEGER NOT NULL REFERENCES wetlands(id) ON DELETE CASCADE,
    project_title VARCHAR(255) NOT NULL,
    responsible_authority VARCHAR(255) NOT NULL,
    status VARCHAR(48) NOT NULL CHECK (status IN ('Active', 'Planned', 'Completed', 'Under Review')),
    action_category VARCHAR(80) NOT NULL,
    restoration_activities TEXT NOT NULL,
    pollution_control_measures TEXT NOT NULL,
    encroachment_prevention_measures TEXT NOT NULL,
    applicable_regulations TEXT NOT NULL,
    start_date DATE NOT NULL,
    target_end_date DATE,
    baseline_health_score DOUBLE PRECISION NOT NULL,
    post_action_health_score DOUBLE PRECISION NOT NULL,
    baseline_vegetation_pct DOUBLE PRECISION NOT NULL,
    post_action_vegetation_pct DOUBLE PRECISION NOT NULL,
    baseline_water_score DOUBLE PRECISION NOT NULL,
    post_action_water_score DOUBLE PRECISION NOT NULL,
    effectiveness_score DOUBLE PRECISION NOT NULL,
    latitude DOUBLE PRECISION,
    longitude DOUBLE PRECISION,
    data_source VARCHAR(255) NOT NULL,
    is_demonstration_data BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ------------------------------------------------------------------------------
-- 10. ENVIRONMENTAL ALERTS & CONFIGURABLE THRESHOLDS
-- ------------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS alert_thresholds (
    id SERIAL PRIMARY KEY,
    metric_key VARCHAR(64) UNIQUE NOT NULL,
    metric_label VARCHAR(120) NOT NULL,
    unit VARCHAR(32) NOT NULL,
    warning_threshold DOUBLE PRECISION NOT NULL,
    critical_threshold DOUBLE PRECISION NOT NULL,
    comparison_operator VARCHAR(8) NOT NULL CHECK (comparison_operator IN ('>', '<')),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_by INTEGER REFERENCES users(id)
);

CREATE TABLE IF NOT EXISTS alerts (
    id SERIAL PRIMARY KEY,
    wetland_id INTEGER NOT NULL REFERENCES wetlands(id) ON DELETE CASCADE,
    alert_type VARCHAR(64) NOT NULL,
    severity VARCHAR(32) NOT NULL CHECK (severity IN ('Low', 'Medium', 'High', 'Critical')),
    alert_date DATE NOT NULL,
    title VARCHAR(255) NOT NULL,
    description TEXT NOT NULL,
    recommended_action TEXT NOT NULL,
    metric_name VARCHAR(64),
    metric_value DOUBLE PRECISION,
    threshold_value DOUBLE PRECISION,
    status VARCHAR(32) NOT NULL DEFAULT 'Active' CHECK (status IN ('Active', 'Acknowledged', 'Resolved')),
    alert_origin VARCHAR(48) NOT NULL CHECK (
        alert_origin IN ('Threshold Measurement', 'Simulated Demonstration Alert')
    ),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_alerts_status_sev ON alerts (status, severity);

-- ------------------------------------------------------------------------------
-- 11. UPLOADED DATASETS & AUDIT TRAIL
-- ------------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS uploaded_datasets (
    id SERIAL PRIMARY KEY,
    dataset_name VARCHAR(255) NOT NULL,
    dataset_format VARCHAR(32) NOT NULL CHECK (dataset_format IN ('CSV', 'GeoJSON')),
    target_module VARCHAR(64) NOT NULL,
    record_count INTEGER NOT NULL DEFAULT 0,
    validation_status VARCHAR(32) NOT NULL,
    validation_notes TEXT,
    source_citation VARCHAR(255) NOT NULL,
    is_demonstration_data BOOLEAN NOT NULL DEFAULT TRUE,
    uploaded_by INTEGER REFERENCES users(id),
    uploaded_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS ai_analysis_reports (
    id SERIAL PRIMARY KEY,
    wetland_id INTEGER NOT NULL REFERENCES wetlands(id) ON DELETE CASCADE,
    engine_mode VARCHAR(64) NOT NULL,
    generated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    overall_risk_level VARCHAR(32) NOT NULL,
    report_json JSONB NOT NULL
);
