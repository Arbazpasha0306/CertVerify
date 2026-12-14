export interface User {
  id: number;
  email: string;
  full_name: string;
  organization?: string | null;
  role: 'admin' | 'researcher';
  is_active: boolean;
  created_at: string;
}

export interface Wetland {
  id: number;
  code: string;
  name: string;
  ramsar_id?: string | null;
  country: string;
  state_province?: string | null;
  nearest_city?: string | null;
  region: string;
  wetland_type: string;
  protection_status: string;
  latitude: number;
  longitude: number;
  area_km2: number;
  baseline_area_km2: number;
  area_change_pct: number;
  health_status: 'Healthy' | 'Moderate' | 'Degraded' | 'Critical';
  health_score: number;
  water_quality_score: number;
  vegetation_ndvi: number;
  encroachment_risk_score: number;
  pollution_severity_score: number;
  data_source: string;
  is_demonstration_data: boolean;
  latest_dataset_date: string;
  description?: string | null;
  distance_km?: number;
}

export interface DashboardSummary {
  filters: {
    regions: string[];
    wetlands: { id: number; name: string; country: string; region: string }[];
  };
  kpis: {
    total_wetlands: number;
    total_area_km2: number;
    healthy_wetlands: number;
    degraded_wetlands: number;
    area_lost_km2: number;
    pollution_hotspots: number;
    encroachment_alerts: number;
    active_conservation_projects: number;
  };
  charts: {
    area_over_time: { year: number; area_km2: number; water_body_km2: number }[];
    water_quality_trends: {
      year: number;
      water_quality_score: number;
      dissolved_oxygen: number;
      nitrate_mg_l: number;
    }[];
    vegetation_coverage: { year: number; coverage_pct: number; ndvi_mean: number }[];
    land_use_distribution: { category: string; percentage: number }[];
    pollution_comparison: {
      name: string;
      pollution_severity: number;
      encroachment_risk: number;
      water_quality: number;
    }[];
    conservation_progress: {
      name: string;
      baseline_health: number;
      post_action_health: number;
      effectiveness_score: number;
    }[];
    health_distribution: { status: string; count: number }[];
  };
  latest_dataset_date: string | null;
  data_provenance: string;
}

export interface AIReport {
  wetland_id: number;
  wetland_name: string;
  engine_mode: string;
  generated_at: string;
  overall_risk_level: string;
  composite_risk_index: number;
  executive_narrative?: string;
  sections: {
    '1_current_ecological_condition': string;
    '2_water_quality_assessment': string;
    '3_vegetation_condition': string;
    '4_land_use_changes': string;
    '5_encroachment_risks': string;
    '6_pollution_concerns': string;
    '7_historical_ecological_changes': string;
    '8_recommended_conservation_actions': string;
  };
  potential_causes: string[];
  risk_predictions: {
    overall_risk_level: string;
    composite_risk_index: number;
    projected_5yr_area_loss_pct: number;
    eutrophication_risk: string;
    habitat_fragmentation_risk: string;
  };
  conservation_priorities: string[];
  focus_question_response?: string | null;
  provenance_notice: string;
}
