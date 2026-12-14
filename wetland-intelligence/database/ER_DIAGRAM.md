# Wetland Intelligence — Database Entity-Relationship (ER) Diagram

## Spatial & Relational Schema (PostgreSQL 15 + PostGIS 3.4)

```mermaid
erDiagram
    USERS ||--o{ UPLOADED_DATASETS : uploads
    USERS ||--o{ ALERT_THRESHOLDS : configures
    WETLANDS ||--o{ WATER_QUALITY_OBSERVATIONS : monitors
    WETLANDS ||--o{ VEGETATION_OBSERVATIONS : monitors
    WETLANDS ||--o{ LAND_USE_OBSERVATIONS : tracks
    WETLANDS ||--o{ ENCROACHMENT_EVENTS : detects
    WETLANDS ||--o{ POLLUTION_HOTSPOTS : records
    WETLANDS ||--o{ HISTORICAL_SNAPSHOTS : archives
    WETLANDS ||--o{ CONSERVATION_ACTIONS : protects
    WETLANDS ||--o{ ALERTS : triggers
    WETLANDS ||--o{ AI_ANALYSIS_REPORTS : analyzes

    USERS {
        int id PK
        string email UK
        string full_name
        string organization
        string role
        string password_hash
        boolean is_active
        timestamp created_at
    }

    WETLANDS {
        int id PK
        string code UK
        string name
        string ramsar_id
        string country
        string state_province
        string nearest_city
        string region
        geometry centroid "Point 4326"
        geometry boundary_geom "MultiPolygon 4326"
        float area_km2
        float baseline_area_km2
        string health_status
        float health_score
        string data_source
        boolean is_demonstration_data
        date latest_dataset_date
    }

    WATER_QUALITY_OBSERVATIONS {
        int id PK
        int wetland_id FK
        date recorded_date
        string station_name
        float ph
        float dissolved_oxygen_mg_l
        float turbidity_ntu
        float nitrate_mg_l
        float phosphate_mg_l
        float water_temp_c
        float water_quality_score
        string pollution_classification
    }

    VEGETATION_OBSERVATIONS {
        int id PK
        int wetland_id FK
        date recorded_date
        string season
        float coverage_pct
        float vegetation_loss_pct
        float vegetation_recovery_pct
        float ndvi_mean
        string satellite_source
        float spatial_resolution_m
    }

    LAND_USE_OBSERVATIONS {
        int id PK
        int wetland_id FK
        int year
        float wetland_pct
        float agriculture_pct
        float urban_pct
        float forest_pct
        float water_bodies_pct
        float industrial_pct
        float conversion_near_boundary_km2
    }

    ENCROACHMENT_EVENTS {
        int id PK
        int wetland_id FK
        date detected_date
        string category
        string observation_type
        float risk_score
        float affected_area_ha
        geometry location_geom "Point 4326"
        string verification_status
    }

    POLLUTION_HOTSPOTS {
        int id PK
        int wetland_id FK
        date reported_date
        string hotspot_name
        string pollution_type
        string severity
        float severity_score
        geometry hotspot_geom "Point 4326"
        string status
    }

    HISTORICAL_SNAPSHOTS {
        int id PK
        int wetland_id FK
        int snapshot_year
        float area_km2
        float water_body_km2
        float vegetation_coverage_pct
        float ndvi_mean
        text boundary_geojson
        string data_source
        float spatial_resolution_m
    }

    CONSERVATION_ACTIONS {
        int id PK
        int wetland_id FK
        string project_title
        string responsible_authority
        string status
        float baseline_health_score
        float post_action_health_score
        float effectiveness_score
    }

    ALERTS {
        int id PK
        int wetland_id FK
        string alert_type
        string severity
        date alert_date
        string title
        string status
        string alert_origin
    }

    ALERT_THRESHOLDS {
        int id PK
        string metric_key UK
        float warning_threshold
        float critical_threshold
        string comparison_operator
    }

    UPLOADED_DATASETS {
        int id PK
        string dataset_name
        string dataset_format
        string target_module
        int record_count
        string validation_status
        int uploaded_by FK
    }

    AI_ANALYSIS_REPORTS {
        int id PK
        int wetland_id FK
        string engine_mode
        string overall_risk_level
        jsonb report_json
    }
```
