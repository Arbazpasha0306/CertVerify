"""Database seeder with 12 global reference wetlands and multi-year demonstration datasets."""

from datetime import date, timedelta
import math
from sqlalchemy.orm import Session

from app.alert_engine import ensure_default_thresholds, evaluate_wetland_thresholds
from app.auth import hash_password
from app.gis_engine import generate_organic_polygon_geojson
from app.models import (
    Alert,
    ConservationAction,
    EncroachmentEvent,
    HistoricalSnapshot,
    LandUseObservation,
    PollutionHotspot,
    UploadedDataset,
    User,
    VegetationObservation,
    WaterQualityObservation,
    Wetland,
)
from app.policy_engine import compute_conservation_effectiveness


GLOBAL_WETLANDS_SEED = [
    {
        "code": "WL-IND-001",
        "name": "Sundarbans Reserve Forest",
        "ramsar_id": "2370",
        "country": "India",
        "state_province": "West Bengal",
        "nearest_city": "Kolkata",
        "region": "South Asia",
        "wetland_type": "Mangrove Delta & Estuarine",
        "protection_status": "Ramsar Site & UNESCO World Heritage",
        "latitude": 21.9497,
        "longitude": 89.1833,
        "area_km2": 4230.0,
        "baseline_area_km2": 4410.0,
        "health_status": "Moderate",
        "health_score": 68.4,
        "water_quality_score": 66.0,
        "vegetation_ndvi": 0.67,
        "encroachment_risk_score": 54.0,
        "pollution_severity_score": 58.0,
        "data_source": "Ramsar Sites Information Service & Sentinel-2 Reference Benchmark",
        "latest_dataset_date": date(2025, 11, 15),
        "description": "World's largest contiguous mangrove ecosystem at the Ganges-Brahmaputra delta, buffering cyclones and supporting Bengal tiger and estuarine fisheries.",
        "wq_base": {"ph": 7.6, "do": 5.9, "turb": 48.0, "no3": 7.8, "po4": 0.52, "temp": 26.8},
        "veg_base": {"cov": 76.5, "ndvi": 0.67, "species": "Heritiera fomes, Rhizophora mucronata, Avicennia marina"},
        "lulc_2025": {"wetland": 58.0, "agr": 16.0, "urban": 7.5, "forest": 9.0, "water": 7.5, "ind": 2.0, "conv": 14.2},
        "encroachment": {
            "title": "Aquaculture Pond Expansion along Northern Buffer",
            "category": "Illegal Land Conversion",
            "obs_type": "Suspected / Algorithmically Detected",
            "risk": 62.0,
            "ha": 185.0,
            "desc": "Sentinel-2 NDWI change detection indicates brackish shrimp pond conversion near northern tidal creeks.",
        },
        "pollution": {
            "name": "Hooghly Estuary Tributary Runoff Zone",
            "type": "Industrial Discharge",
            "severity": "High",
            "score": 68.0,
            "area": 18.5,
            "rec": "Enforce industrial effluent pre-treatment along upstream Hugli-Matla channels and deploy floating boom traps.",
        },
        "conservation": {
            "title": "Sundarbans Mangrove Bio-Shield & Community Restoration",
            "authority": "West Bengal Forest Department & National Wetland Authority",
            "status": "Active",
            "category": "Mangrove Revegetation",
            "restoration": "Replanting 1,200 ha of native Avicennia and Rhizophora seedlings across eroded mudflats.",
            "pollution_ctrl": "Community plastic collection boats and estuarine sediment monitoring.",
            "encroachment_ctrl": "GPS boundary pillars and solar-powered creek patrol checkpoints.",
            "regulations": "Wetlands (Conservation and Management) Rules 2017; Coastal Regulation Zone Notification.",
            "b_h": 61.0, "p_h": 68.4, "b_v": 71.0, "p_v": 76.5, "b_w": 60.0, "p_w": 66.0,
        },
    },
    {
        "code": "WL-IND-002",
        "name": "Chilika Lake Lagoon",
        "ramsar_id": "229",
        "country": "India",
        "state_province": "Odisha",
        "nearest_city": "Puri",
        "region": "South Asia",
        "wetland_type": "Brackish Coastal Lagoon",
        "protection_status": "Ramsar Site & Montreux Record Graduated",
        "latitude": 19.7186,
        "longitude": 85.3206,
        "area_km2": 1065.0,
        "baseline_area_km2": 1105.0,
        "health_status": "Healthy",
        "health_score": 79.2,
        "water_quality_score": 77.5,
        "vegetation_ndvi": 0.56,
        "encroachment_risk_score": 38.0,
        "pollution_severity_score": 39.0,
        "data_source": "Chilika Development Authority Benchmark & Ramsar RSIS",
        "latest_dataset_date": date(2025, 11, 20),
        "description": "Asia's largest brackish water lagoon supporting migratory waterfowl and endangered Irrawaddy dolphins.",
        "wq_base": {"ph": 8.0, "do": 7.1, "turb": 24.0, "no3": 4.2, "po4": 0.25, "temp": 27.2},
        "veg_base": {"cov": 64.0, "ndvi": 0.56, "species": "Halophila ovalis seagrass, Phragmites karka"},
        "lulc_2025": {"wetland": 46.0, "agr": 22.0, "urban": 5.0, "forest": 6.0, "water": 19.5, "ind": 1.5, "conv": 5.4},
        "encroachment": {
            "title": "Dismantled Illegal Prawn Gheri Enclosures (Sector C)",
            "category": "Human Interference",
            "obs_type": "Verified Field Observation",
            "risk": 38.0,
            "ha": 42.0,
            "desc": "Periodic patrol verification confirming partial re-encroachment attempts on eastern lagoon fringe.",
        },
        "pollution": {
            "name": "Daya River Agricultural Catchment Inflow",
            "type": "Agricultural Runoff",
            "severity": "Moderate",
            "score": 44.0,
            "area": 9.0,
            "rec": "Establish vegetative riparian buffer strips along Daya and Bhargavi river mouths.",
        },
        "conservation": {
            "title": "Hydrological Mouth Desiltation & Seagrass Recovery Program",
            "authority": "Chilika Development Authority (CDA)",
            "status": "Active",
            "category": "Hydrological Restoration",
            "restoration": "Tidal inlet maintenance, seagrass meadow reseeding, and invasive weed harvesting.",
            "pollution_ctrl": "Catchment watershed silt-traps and zero-plastic eco-tourism zoning.",
            "encroachment_ctrl": "Continuous GIS boundary demarcation and illegal enclosure eviction.",
            "regulations": "Ramsar Convention Guidelines; Odisha Marine Fishing Regulation Act.",
            "b_h": 63.0, "p_h": 79.2, "b_v": 52.0, "p_v": 64.0, "b_w": 61.0, "p_w": 77.5,
        },
    },
    {
        "code": "WL-USA-001",
        "name": "Florida Everglades National Park",
        "ramsar_id": "374",
        "country": "United States",
        "state_province": "Florida",
        "nearest_city": "Miami",
        "region": "North America",
        "wetland_type": "Subtropical Sawgrass Marsh",
        "protection_status": "Ramsar Site & National Park",
        "latitude": 25.2866,
        "longitude": -80.8987,
        "area_km2": 5920.0,
        "baseline_area_km2": 6380.0,
        "health_status": "Moderate",
        "health_score": 64.5,
        "water_quality_score": 63.0,
        "vegetation_ndvi": 0.61,
        "encroachment_risk_score": 58.0,
        "pollution_severity_score": 52.0,
        "data_source": "USGS EarthExplorer & CERP Reference Benchmark",
        "latest_dataset_date": date(2025, 10, 28),
        "description": "Subtropical river-of-grass wetland system facing urban drainage pressure, agricultural phosphorus runoff, and sea-level salinity intrusion.",
        "wq_base": {"ph": 7.4, "do": 5.6, "turb": 14.0, "no3": 6.4, "po4": 0.48, "temp": 25.4},
        "veg_base": {"cov": 71.0, "ndvi": 0.61, "species": "Cladium jamaicense (Sawgrass), Rhizophora mangle"},
        "lulc_2025": {"wetland": 54.0, "agr": 17.5, "urban": 14.0, "forest": 5.5, "water": 7.0, "ind": 2.0, "conv": 16.5},
        "encroachment": {
            "title": "Eastern Urban-Drainage Fringe Pressure (Miami-Dade Buffer)",
            "category": "Construction Near Boundary",
            "obs_type": "Verified Field Observation",
            "risk": 58.0,
            "ha": 140.0,
            "desc": "Suburban infrastructure expansion adjacent to eastern levee buffer zones altering sheetflow hydrology.",
        },
        "pollution": {
            "name": "Northern Agricultural Area Phosphorus Plume",
            "type": "Agricultural Runoff",
            "severity": "High",
            "score": 61.0,
            "area": 24.0,
            "rec": "Expand Stormwater Treatment Areas (STAs) and enforce best-management phosphorus limits.",
        },
        "conservation": {
            "title": "Comprehensive Everglades Restoration Plan (CERP)",
            "authority": "US Army Corps of Engineers & South Florida Water Management District",
            "status": "Active",
            "category": "Hydrological Reconnection",
            "restoration": "Tamiami Trail bridging and decompartmentalization of sheetflow levees.",
            "pollution_ctrl": "Constructed Stormwater Treatment Area (STA) wetlands capturing phosphorus.",
            "encroachment_ctrl": "Comprehensive Development Master Plan urban development boundary.",
            "regulations": "Clean Water Act Section 404; Everglades Forever Act.",
            "b_h": 57.0, "p_h": 64.5, "b_v": 66.0, "p_v": 71.0, "b_w": 55.0, "p_w": 63.0,
        },
    },
    {
        "code": "WL-BRA-001",
        "name": "Pantanal Matogrossense",
        "ramsar_id": "602",
        "country": "Brazil",
        "state_province": "Mato Grosso",
        "nearest_city": "Cuiabá",
        "region": "South America",
        "wetland_type": "Tropical Seasonal Floodplain",
        "protection_status": "Ramsar Site & UNESCO World Heritage",
        "latitude": -17.6519,
        "longitude": -57.4125,
        "area_km2": 13500.0,
        "baseline_area_km2": 14400.0,
        "health_status": "Degraded",
        "health_score": 52.8,
        "water_quality_score": 62.0,
        "vegetation_ndvi": 0.44,
        "encroachment_risk_score": 69.0,
        "pollution_severity_score": 49.0,
        "data_source": "Global Wetlands Watch & NASA MODIS Burn/NDVI Benchmark",
        "latest_dataset_date": date(2025, 11, 5),
        "description": "World's largest tropical freshwater wetland experiencing severe dry-season wildfire stress and cattle pasture conversion.",
        "wq_base": {"ph": 6.8, "do": 5.1, "turb": 36.0, "no3": 5.5, "po4": 0.41, "temp": 27.9},
        "veg_base": {"cov": 53.0, "ndvi": 0.44, "species": "Tabebuia aurea, Eichhornia crassipes, gallery forest"},
        "lulc_2025": {"wetland": 49.0, "agr": 28.0, "urban": 2.5, "forest": 13.0, "water": 6.5, "ind": 1.0, "conv": 31.0},
        "encroachment": {
            "title": "Pasture Clearing & Fire-Line Intrusion in Western Corridor",
            "category": "Illegal Land Conversion",
            "obs_type": "Suspected / Algorithmically Detected",
            "risk": 72.0,
            "ha": 620.0,
            "desc": "Multi-temporal Landsat classification reveals dry-season clearing for pasture expansion.",
        },
        "pollution": {
            "name": "Cuiabá River Municipal & Agro-Chemical Plume",
            "type": "Sewage Contamination",
            "severity": "Moderate",
            "score": 52.0,
            "area": 16.0,
            "rec": "Upgrade Cuiabá municipal wastewater treatment and monitor agrochemical herbicide loads.",
        },
        "conservation": {
            "title": "Pantanal Integrated Fire Management & Corridor Protection",
            "authority": "ICMBio & WWF-Brazil",
            "status": "Active",
            "category": "Fire & Habitat Protection",
            "restoration": "Post-burn riparian gallery forest regeneration and firebreak stewardship.",
            "pollution_ctrl": "Upper Paraguay Basin water quality observatory network.",
            "encroachment_ctrl": "Satellite deforestation alerts paired with rural environmental registry audits.",
            "regulations": "Brazilian Forest Code (Law 12.651/2012); Ramsar Site Framework.",
            "b_h": 58.0, "p_h": 52.8, "b_v": 61.0, "p_v": 53.0, "b_w": 64.0, "p_w": 62.0,
        },
    },
    {
        "code": "WL-BWA-001",
        "name": "Okavango Delta",
        "ramsar_id": "879",
        "country": "Botswana",
        "state_province": "Ngamiland",
        "nearest_city": "Maun",
        "region": "Africa",
        "wetland_type": "Inland Alluvial Fan Delta",
        "protection_status": "Ramsar Site & UNESCO World Heritage",
        "latitude": -19.2833,
        "longitude": 22.7833,
        "area_km2": 15200.0,
        "baseline_area_km2": 15450.0,
        "health_status": "Healthy",
        "health_score": 87.6,
        "water_quality_score": 89.0,
        "vegetation_ndvi": 0.63,
        "encroachment_risk_score": 24.0,
        "pollution_severity_score": 19.0,
        "data_source": "OKACOM Hydrological Benchmark & ESA Copernicus Sentinel-2",
        "latest_dataset_date": date(2025, 11, 25),
        "description": "Pristine inland endorheic delta fed by Angolan highlands rainfall, sustaining extraordinary African megafauna biodiversity.",
        "wq_base": {"ph": 7.2, "do": 7.9, "turb": 8.0, "no3": 1.6, "po4": 0.08, "temp": 23.1},
        "veg_base": {"cov": 81.0, "ndvi": 0.63, "species": "Cyperus papyrus, Phragmites australis, Ficus verruculosa"},
        "lulc_2025": {"wetland": 63.0, "agr": 4.0, "urban": 1.0, "forest": 14.0, "water": 17.5, "ind": 0.5, "conv": 2.1},
        "encroachment": {
            "title": "Southern Fringe Livestock Grazing Pressure near Maun",
            "category": "Human Interference",
            "obs_type": "Verified Field Observation",
            "risk": 24.0,
            "ha": 35.0,
            "desc": "Minor seasonal pastoralism overlap along southern buffalo fence boundary.",
        },
        "pollution": {
            "name": "Maun Edge Septic Leachate Check",
            "type": "Sewage Contamination",
            "severity": "Low",
            "score": 19.0,
            "area": 1.8,
            "rec": "Maintain eco-lodge reed-bed greywater certification standards.",
        },
        "conservation": {
            "title": "Okavango Basin Transboundary Water Governance",
            "authority": "OKACOM & Botswana Department of Environmental Affairs",
            "status": "Active",
            "category": "Transboundary Protection",
            "restoration": "Invasive Salvinia molesta biocontrol and natural flood-pulse preservation.",
            "pollution_ctrl": "Strict zero-industrial-discharge basin zoning.",
            "encroachment_ctrl": "Community-based natural resource management (CBNRM) conservancies.",
            "regulations": "Okavango Delta Management Plan; Ramsar Convention.",
            "b_h": 84.0, "p_h": 87.6, "b_v": 79.0, "p_v": 81.0, "b_w": 87.0, "p_w": 89.0,
        },
    },
    {
        "code": "WL-ROU-001",
        "name": "Danube Delta Biosphere Reserve",
        "ramsar_id": "521",
        "country": "Romania",
        "state_province": "Tulcea",
        "nearest_city": "Tulcea",
        "region": "Europe",
        "wetland_type": "Riverine Reedbed Delta",
        "protection_status": "Ramsar Site & Natura 2000",
        "latitude": 45.0833,
        "longitude": 29.3333,
        "area_km2": 4120.0,
        "baseline_area_km2": 4280.0,
        "health_status": "Healthy",
        "health_score": 76.4,
        "water_quality_score": 73.0,
        "vegetation_ndvi": 0.59,
        "encroachment_risk_score": 33.0,
        "pollution_severity_score": 41.0,
        "data_source": "ESA Copernicus Sentinel-2 & ICPDR Water Quality Reference",
        "latest_dataset_date": date(2025, 11, 10),
        "description": "Europe's second-largest river delta, hosting vast Phragmites reedbeds and over 300 avian species.",
        "wq_base": {"ph": 7.7, "do": 7.3, "turb": 19.0, "no3": 5.8, "po4": 0.28, "temp": 16.4},
        "veg_base": {"cov": 74.0, "ndvi": 0.59, "species": "Phragmites australis, Salix alba, Nymphaea alba"},
        "lulc_2025": {"wetland": 57.0, "agr": 11.0, "urban": 3.0, "forest": 8.0, "water": 19.5, "ind": 1.5, "conv": 4.8},
        "encroachment": {
            "title": "Navigation Channel Dredging Bank Disturbance",
            "category": "Human Interference",
            "obs_type": "Verified Field Observation",
            "risk": 33.0,
            "ha": 28.0,
            "desc": "Localized bank erosion along commercial navigation corridor.",
        },
        "pollution": {
            "name": "Sulina Branch Plastic & Nutrient Transport",
            "type": "Plastic Pollution",
            "severity": "Moderate",
            "score": 41.0,
            "area": 7.5,
            "rec": "Deploy riverine microplastic monitoring and upstream municipal nutrient reduction.",
        },
        "conservation": {
            "title": "Danube Delta Ecological Reconnection & Polder Flooding",
            "authority": "Danube Delta Biosphere Reserve Authority (DDBRA)",
            "status": "Active",
            "category": "Polder Restoration",
            "restoration": "Breaching obsolete agricultural dikes to re-flood 15,000 ha of historical floodplain.",
            "pollution_ctrl": "EU Water Framework Directive nutrient load compliance.",
            "encroachment_ctrl": "Strict core-zone zoning with satellite SAR vessel tracking.",
            "regulations": "EU Habitats & Birds Directives; Romanian Law 82/1993.",
            "b_h": 69.0, "p_h": 76.4, "b_v": 68.0, "p_v": 74.0, "b_w": 66.0, "p_w": 73.0,
        },
    },
    {
        "code": "WL-KEN-001",
        "name": "Lake Naivasha Basin",
        "ramsar_id": "724",
        "country": "Kenya",
        "state_province": "Nakuru County",
        "nearest_city": "Naivasha",
        "region": "Africa",
        "wetland_type": "Rift Valley Freshwater Lake",
        "protection_status": "Ramsar Site",
        "latitude": -0.7667,
        "longitude": 36.3500,
        "area_km2": 124.0,
        "baseline_area_km2": 152.0,
        "health_status": "Critical",
        "health_score": 41.2,
        "water_quality_score": 39.5,
        "vegetation_ndvi": 0.31,
        "encroachment_risk_score": 81.0,
        "pollution_severity_score": 78.0,
        "data_source": "Kenya Water Resources Authority Demo & Sentinel-2 Benchmark",
        "latest_dataset_date": date(2025, 11, 28),
        "description": "High-altitude Rift Valley freshwater wetland under severe pressure from riparian floriculture abstraction, sewage runoff, and shoreline encroachment.",
        "wq_base": {"ph": 8.4, "do": 3.8, "turb": 64.0, "no3": 16.5, "po4": 1.45, "temp": 22.8},
        "veg_base": {"cov": 38.0, "ndvi": 0.31, "species": "Cyperus papyrus (declining), Eichhornia crassipes (invasive)"},
        "lulc_2025": {"wetland": 28.0, "agr": 35.0, "urban": 15.0, "forest": 5.0, "water": 11.0, "ind": 6.0, "conv": 19.4},
        "encroachment": {
            "title": "Riparian Papyrus Clearance for Greenhouse Expansion",
            "category": "Construction Near Boundary",
            "obs_type": "Verified Field Observation",
            "risk": 84.0,
            "ha": 96.0,
            "desc": "Field audit documented permanent structures within the 100 m statutory riparian reserve.",
        },
        "pollution": {
            "name": "Karati Effluent & Agrochemical Floriculture Outfall",
            "type": "Industrial Discharge",
            "severity": "Critical",
            "score": 82.0,
            "area": 14.2,
            "rec": "Mandate closed-loop greenhouse fertigation and construct municipal sewage treatment capacity.",
        },
        "conservation": {
            "title": "Lake Naivasha Papyrus Buffer Recovery Initiative",
            "authority": "Imarisha Naivasha & Kenya Wildlife Service",
            "status": "Under Review",
            "category": "Riparian Buffer Restoration",
            "restoration": "Papyrus replanting along Malewa river mouth to filter sediment and nitrates.",
            "pollution_ctrl": "Quarterly effluent audits for commercial horticulture farms.",
            "encroachment_ctrl": "Riparian beacon demarcation and county zoning enforcement.",
            "regulations": "Kenya Environmental Management and Coordination Act (EMCA); Water Act 2016.",
            "b_h": 46.0, "p_h": 41.2, "b_v": 45.0, "p_v": 38.0, "b_w": 44.0, "p_w": 39.5,
        },
    },
    {
        "code": "WL-CHN-001",
        "name": "Poyang Lake Wetland",
        "ramsar_id": "550",
        "country": "China",
        "state_province": "Jiangxi",
        "nearest_city": "Nanchang",
        "region": "East Asia",
        "wetland_type": "Floodplain & Seasonal Freshwater Lake",
        "protection_status": "Ramsar Site & National Nature Reserve",
        "latitude": 29.1500,
        "longitude": 116.2833,
        "area_km2": 2980.0,
        "baseline_area_km2": 3550.0,
        "health_status": "Degraded",
        "health_score": 54.6,
        "water_quality_score": 56.0,
        "vegetation_ndvi": 0.43,
        "encroachment_risk_score": 61.0,
        "pollution_severity_score": 63.0,
        "data_source": "Global Surface Water Explorer & Yangtze Basin Demo Benchmark",
        "latest_dataset_date": date(2025, 11, 12),
        "description": "China's largest freshwater lake experiencing extreme seasonal water-level amplitude, sand dredging impacts, and winter crane habitat compression.",
        "wq_base": {"ph": 7.5, "do": 5.3, "turb": 52.0, "no3": 11.2, "po4": 0.78, "temp": 18.7},
        "veg_base": {"cov": 51.0, "ndvi": 0.43, "species": "Carex cinerascens, Vallisneria spiralis"},
        "lulc_2025": {"wetland": 40.0, "agr": 24.0, "urban": 9.5, "forest": 7.5, "water": 15.0, "ind": 4.0, "conv": 24.0},
        "encroachment": {
            "title": "Perimeter Polder Embankment & Sand Extraction Zone",
            "category": "Shrinking Wetland Area",
            "obs_type": "Suspected / Algorithmically Detected",
            "risk": 64.0,
            "ha": 310.0,
            "desc": "SAR backscatter analysis detects altered shoreline geometry near southern channel.",
        },
        "pollution": {
            "name": "Ganjiang Tributary Urban-Industrial Plume",
            "type": "Sewage Contamination",
            "severity": "High",
            "score": 66.0,
            "area": 22.0,
            "rec": "Intercept urban stormwater overflows and enforce dredging moratoriums.",
        },
        "conservation": {
            "title": "Yangtze Ten-Year Fishing Ban & Migratory Crane Sanctuary",
            "authority": "Jiangxi Poyang Lake National Nature Reserve Administration",
            "status": "Active",
            "category": "Biodiversity & Hydrological Management",
            "restoration": "Sub-lake sluice gate ecological regulation to preserve winter mudflats.",
            "pollution_ctrl": "Basin-wide phosphorus reduction and dredging vessel ban.",
            "encroachment_ctrl": "Ecological Redline GIS boundary enforcement.",
            "regulations": "China Wetland Protection Law (2022); Yangtze River Protection Law.",
            "b_h": 49.0, "p_h": 54.6, "b_v": 46.0, "p_v": 51.0, "b_w": 50.0, "p_w": 56.0,
        },
    },
    {
        "code": "WL-AUS-001",
        "name": "Kakadu Wetlands",
        "ramsar_id": "204",
        "country": "Australia",
        "state_province": "Northern Territory",
        "nearest_city": "Darwin",
        "region": "Oceania",
        "wetland_type": "Tropical Floodplain & Billabong",
        "protection_status": "Ramsar Site & UNESCO World Heritage",
        "latitude": -12.6667,
        "longitude": 132.8333,
        "area_km2": 1980.0,
        "baseline_area_km2": 2010.0,
        "health_status": "Healthy",
        "health_score": 85.4,
        "water_quality_score": 86.0,
        "vegetation_ndvi": 0.65,
        "encroachment_risk_score": 18.0,
        "pollution_severity_score": 21.0,
        "data_source": "Australian Wetlands Database & Sentinel-2 Reference",
        "latest_dataset_date": date(2025, 11, 18),
        "description": "Monsoonal floodplains managed jointly with Traditional Owners, supporting rich freshwater turtle and waterbird populations.",
        "wq_base": {"ph": 6.9, "do": 7.6, "turb": 11.0, "no3": 1.8, "po4": 0.11, "temp": 28.4},
        "veg_base": {"cov": 79.0, "ndvi": 0.65, "species": "Eleocharis dulcis, Melaleuca viridiflora, Nelumbo nucifera"},
        "lulc_2025": {"wetland": 65.0, "agr": 2.0, "urban": 0.8, "forest": 21.2, "water": 10.5, "ind": 0.5, "conv": 1.2},
        "encroachment": {
            "title": "Feral Buffalo Trampling Hotspot (South Alligator)",
            "category": "Human Interference",
            "obs_type": "Verified Field Observation",
            "risk": 18.0,
            "ha": 18.0,
            "desc": "Localized bank pugging managed via ranger culling operations.",
        },
        "pollution": {
            "name": "Upstream Legacy Mine Runoff Surveillance Station",
            "type": "Industrial Discharge",
            "severity": "Low",
            "score": 21.0,
            "area": 2.0,
            "rec": "Continue continuous conductivity and uranium-series telemetry in Magela Creek.",
        },
        "conservation": {
            "title": "Indigenous Ranger Cultural Burning & Para Grass Control",
            "authority": "Parks Australia & Bininj/Mungguy Traditional Owners",
            "status": "Active",
            "category": "Invasive Species & Fire Management",
            "restoration": "Targeted control of invasive Urochloa mutica (para grass) restoring open billabongs.",
            "pollution_ctrl": "Strict downstream water-quality triggers around legacy mining leases.",
            "encroachment_ctrl": "National Park statutory exclusion buffer.",
            "regulations": "EPBC Act 1999 (Australia); Kakadu Management Plan.",
            "b_h": 81.0, "p_h": 85.4, "b_v": 75.0, "p_v": 79.0, "b_w": 84.0, "p_w": 86.0,
        },
    },
    {
        "code": "WL-JPN-001",
        "name": "Kushiro-shitsugen Marsh",
        "ramsar_id": "205",
        "country": "Japan",
        "state_province": "Hokkaido",
        "nearest_city": "Kushiro",
        "region": "East Asia",
        "wetland_type": "Temperate Lowmoor Peatland",
        "protection_status": "Ramsar Site & National Park",
        "latitude": 43.1000,
        "longitude": 144.4333,
        "area_km2": 268.0,
        "baseline_area_km2": 292.0,
        "health_status": "Healthy",
        "health_score": 77.8,
        "water_quality_score": 81.0,
        "vegetation_ndvi": 0.54,
        "encroachment_risk_score": 29.0,
        "pollution_severity_score": 26.0,
        "data_source": "Ministry of Environment Japan Reference & Sentinel-2",
        "latest_dataset_date": date(2025, 11, 2),
        "description": "Japan's largest peatland marsh and critical breeding sanctuary for the endangered Red-crowned Crane (Grus japonensis).",
        "wq_base": {"ph": 6.7, "do": 8.4, "turb": 9.0, "no3": 2.4, "po4": 0.14, "temp": 11.6},
        "veg_base": {"cov": 72.0, "ndvi": 0.54, "species": "Sphagnum spp., Carex augustinowiczii, Alnus japonica"},
        "lulc_2025": {"wetland": 56.0, "agr": 13.0, "urban": 4.5, "forest": 18.0, "water": 7.5, "ind": 1.0, "conv": 3.4},
        "encroachment": {
            "title": "Sediment Fan & Alder Encroachment on Peatland Edge",
            "category": "Shrinking Wetland Area",
            "obs_type": "Verified Field Observation",
            "risk": 29.0,
            "ha": 24.0,
            "desc": "Upland agricultural sediment inflow accelerating woody alder succession over sedge marsh.",
        },
        "pollution": {
            "name": "Kushiro River Agricultural Sediment Plume",
            "type": "Agricultural Runoff",
            "severity": "Low",
            "score": 26.0,
            "area": 3.2,
            "rec": "Maintain sediment detention basins along straightened tributary reaches.",
        },
        "conservation": {
            "title": "Kushiro River Meander Re-Naturalization Project",
            "authority": "Ministry of the Environment Japan",
            "status": "Active",
            "category": "River Meander Restoration",
            "restoration": "Reconnecting historical river meanders to halt peatland desiccation.",
            "pollution_ctrl": "Catchment sediment-retention wetlands on dairy farm runoffs.",
            "encroachment_ctrl": "National Park Special Protection Zone land acquisition.",
            "regulations": "Law for the Promotion of Nature Restoration (Japan); Natural Parks Act.",
            "b_h": 71.0, "p_h": 77.8, "b_v": 67.0, "p_v": 72.0, "b_w": 75.0, "p_w": 81.0,
        },
    },
    {
        "code": "WL-IND-003",
        "name": "East Kolkata Wetlands",
        "ramsar_id": "1208",
        "country": "India",
        "state_province": "West Bengal",
        "nearest_city": "Kolkata",
        "region": "South Asia",
        "wetland_type": "Peri-Urban Wastewater-Fed Fishpond Complex",
        "protection_status": "Ramsar Site",
        "latitude": 22.5514,
        "longitude": 88.4508,
        "area_km2": 108.0,
        "baseline_area_km2": 125.0,
        "health_status": "Critical",
        "health_score": 44.5,
        "water_quality_score": 41.0,
        "vegetation_ndvi": 0.34,
        "encroachment_risk_score": 86.0,
        "pollution_severity_score": 79.0,
        "data_source": "East Kolkata Wetlands Management Authority Benchmark",
        "latest_dataset_date": date(2025, 11, 29),
        "description": "Unique peri-urban ecological kidney naturally treating municipal sewage through solar oxidation fishponds, facing acute real-estate infill pressure.",
        "wq_base": {"ph": 7.9, "do": 4.1, "turb": 68.0, "no3": 18.2, "po4": 1.62, "temp": 27.5},
        "veg_base": {"cov": 41.0, "ndvi": 0.34, "species": "Eichhornia crassipes, Typha domingensis, Ipomoea aquatica"},
        "lulc_2025": {"wetland": 32.0, "agr": 18.0, "urban": 29.0, "forest": 2.0, "water": 14.0, "ind": 5.0, "conv": 17.0},
        "encroachment": {
            "title": "Unauthorized Earth-Filling & Real Estate Plots (Ward 108 Belt)",
            "category": "Construction Near Boundary",
            "obs_type": "Verified Field Observation",
            "risk": 88.0,
            "ha": 112.0,
            "desc": "Verified municipal inspection of illegal earth-filling over bheri aquaculture ponds.",
        },
        "pollution": {
            "name": "Dhapa Solid Waste Leachate & Plastic Dumping Edge",
            "type": "Solid Waste Disposal",
            "severity": "Critical",
            "score": 84.0,
            "area": 8.5,
            "rec": "Construct impermeable leachate barrier around landfill perimeter and halt plastics dumping.",
        },
        "conservation": {
            "title": "Bheri Oxidation Pond Protection & Anti-Infill Enforcement",
            "authority": "East Kolkata Wetlands Management Authority (EKWMA)",
            "status": "Active",
            "category": "Urban Wetland Enforcement",
            "restoration": "Desilting sewage-fed canals and restoring marginal reed biofilters.",
            "pollution_ctrl": "Segregation of industrial heavy-metal effluent from municipal sewage canals.",
            "encroachment_ctrl": "High-resolution cadastral GIS mapping & demolition of illegal landfillings.",
            "regulations": "East Kolkata Wetlands (Conservation and Management) Act 2006.",
            "b_h": 49.0, "p_h": 44.5, "b_v": 46.0, "p_v": 41.0, "b_w": 45.0, "p_w": 41.0,
        },
    },
    {
        "code": "WL-FRA-001",
        "name": "Camargue Wetlands",
        "ramsar_id": "346",
        "country": "France",
        "state_province": "Provence-Alpes-Côte d'Azur",
        "nearest_city": "Arles",
        "region": "Europe",
        "wetland_type": "Mediterranean Coastal Salt Marsh",
        "protection_status": "Ramsar Site & Regional Natural Park",
        "latitude": 43.5500,
        "longitude": 4.5500,
        "area_km2": 825.0,
        "baseline_area_km2": 850.0,
        "health_status": "Moderate",
        "health_score": 71.0,
        "water_quality_score": 70.0,
        "vegetation_ndvi": 0.49,
        "encroachment_risk_score": 37.0,
        "pollution_severity_score": 43.0,
        "data_source": "Tour du Valat Mediterranean Observatory Benchmark",
        "latest_dataset_date": date(2025, 11, 14),
        "description": "Rhône river delta lagoon mosaic famous for Greater Flamingos, salt pans, and Mediterranean coastal adaptation.",
        "wq_base": {"ph": 8.1, "do": 6.8, "turb": 22.0, "no3": 6.1, "po4": 0.31, "temp": 18.9},
        "veg_base": {"cov": 59.0, "ndvi": 0.49, "species": "Salicornia europaea, Tamarix gallica, Phragmites"},
        "lulc_2025": {"wetland": 48.0, "agr": 24.0, "urban": 5.5, "forest": 4.0, "water": 17.0, "ind": 1.5, "conv": 6.2},
        "encroachment": {
            "title": "Coastal Salt-Dike Erosion & Tourism Road Widening",
            "category": "Human Interference",
            "obs_type": "Suspected / Algorithmically Detected",
            "risk": 37.0,
            "ha": 29.0,
            "desc": "Shoreline retreat monitoring along Saintes-Maries-de-la-Mer coastal dyke.",
        },
        "pollution": {
            "name": "Rhône Rice-Paddy Herbicide Runoff Channel",
            "type": "Agricultural Runoff",
            "severity": "Moderate",
            "score": 45.0,
            "area": 11.0,
            "rec": "Promote organic rice cultivation and closed-drainage retention marshes.",
        },
        "conservation": {
            "title": "Camargue Flexible Shoreline & Lagoon Reconnection",
            "authority": "Parc Naturel Régional de Camargue & Tour du Valat",
            "status": "Active",
            "category": "Coastal Climate Adaptation",
            "restoration": "Managed coastal realignment allowing natural salt-marsh migration inland.",
            "pollution_ctrl": "Agro-environmental subsidies reducing rice-paddy pesticide loads.",
            "encroachment_ctrl": "Conservatoire du Littoral land acquisition.",
            "regulations": "EU Water Framework Directive; French Loi Littoral.",
            "b_h": 67.0, "p_h": 71.0, "b_v": 56.0, "p_v": 59.0, "b_w": 65.0, "p_w": 70.0,
        },
    },
]


def seed_database(db: Session) -> None:
    """Populate database with default users, thresholds, wetlands, and monitoring series if empty."""
    ensure_default_thresholds(db)

    # Seed default users
    if db.query(User).count() == 0:
        users = [
            User(
                email="admin@wetlandintel.org",
                full_name="Dr. Elena Vance (System Admin)",
                organization="Global Wetland Intelligence Consortium",
                role="admin",
                password_hash=hash_password("Admin@Wetland2026!"),
                is_active=True,
            ),
            User(
                email="researcher@wetlandintel.org",
                full_name="Arjun Mehta (GIS Researcher)",
                organization="Centre for Ecological Spatial Analytics",
                role="researcher",
                password_hash=hash_password("Research@Wetland2026!"),
                is_active=True,
            ),
        ]
        db.add_all(users)
        db.commit()

    if db.query(Wetland).count() > 0:
        return

    years = [2016, 2018, 2020, 2022, 2024, 2025]
    seasons = ["Winter", "Spring", "Summer", "Monsoon/Wet", "Autumn", "Late-Year"]

    for idx, item in enumerate(GLOBAL_WETLANDS_SEED, start=1):
        boundary_2025 = generate_organic_polygon_geojson(
            item["latitude"], item["longitude"], item["area_km2"], seed_offset=idx, scale_factor=1.0
        )
        wetland = Wetland(
            code=item["code"],
            name=item["name"],
            ramsar_id=item["ramsar_id"],
            country=item["country"],
            state_province=item["state_province"],
            nearest_city=item["nearest_city"],
            region=item["region"],
            wetland_type=item["wetland_type"],
            protection_status=item["protection_status"],
            latitude=item["latitude"],
            longitude=item["longitude"],
            boundary_geojson=boundary_2025,
            area_km2=item["area_km2"],
            baseline_area_km2=item["baseline_area_km2"],
            health_status=item["health_status"],
            health_score=item["health_score"],
            water_quality_score=item["water_quality_score"],
            vegetation_ndvi=item["vegetation_ndvi"],
            encroachment_risk_score=item["encroachment_risk_score"],
            pollution_severity_score=item["pollution_severity_score"],
            data_source=item["data_source"],
            is_demonstration_data=True,
            latest_dataset_date=item["latest_dataset_date"],
            description=item["description"],
        )
        db.add(wetland)
        db.flush()

        # Water quality series (6 historical points)
        wq_b = item["wq_base"]
        trend_dir = 1.0 if item["conservation"]["p_w"] >= item["conservation"]["b_w"] else -1.0
        for step, yr in enumerate(years):
            progress = (step - 4) * 0.6 * trend_dir
            do_val = round(max(2.0, min(11.0, wq_b["do"] + progress * 0.25)), 2)
            no3_val = round(max(0.5, wq_b["no3"] - progress * 0.55), 2)
            po4_val = round(max(0.03, wq_b["po4"] - progress * 0.04), 2)
            turb_val = round(max(4.0, wq_b["turb"] - progress * 2.2), 1)
            score_val = round(
                max(20.0, min(96.0, item["water_quality_score"] + progress * 2.5)), 1
            )
            p_class = (
                "Clean / Oligotrophic"
                if score_val >= 78
                else ("Moderately Impacted" if score_val >= 60 else ("Polluted" if score_val >= 45 else "Severely Polluted"))
            )
            db.add(
                WaterQualityObservation(
                    wetland_id=wetland.id,
                    recorded_date=date(yr, 6 if step % 2 == 0 else 10, 15),
                    station_name=f"{item['code']}-STN-0{(step % 2) + 1}",
                    ph=round(wq_b["ph"] + math.sin(step) * 0.15, 2),
                    dissolved_oxygen_mg_l=do_val,
                    turbidity_ntu=turb_val,
                    nitrate_mg_l=no3_val,
                    phosphate_mg_l=po4_val,
                    water_temp_c=round(wq_b["temp"] + math.cos(step) * 0.8, 1),
                    water_quality_score=score_val,
                    pollution_classification=p_class,
                    data_source=f"{item['data_source']} (Station Telemetry Demo)",
                    is_demonstration_data=True,
                )
            )

        # Vegetation series (6 points)
        veg_b = item["veg_base"]
        veg_dir = 1.0 if item["conservation"]["p_v"] >= item["conservation"]["b_v"] else -1.0
        for step, yr in enumerate(years):
            delta = (step - 4) * 1.1 * veg_dir
            cov = round(max(15.0, min(95.0, veg_b["cov"] + delta * 1.4)), 1)
            ndvi = round(max(0.15, min(0.88, veg_b["ndvi"] + delta * 0.018)), 2)
            loss = round(max(0.0, 6.5 - delta * 1.2) if veg_dir < 0 or item["health_score"] < 70 else 1.8, 1)
            rec = round(max(0.0, 3.2 + delta * 1.3) if veg_dir > 0 else 0.9, 1)
            db.add(
                VegetationObservation(
                    wetland_id=wetland.id,
                    recorded_date=date(yr, 4 + (step % 6), 12),
                    season=seasons[step],
                    coverage_pct=cov,
                    vegetation_loss_pct=loss,
                    vegetation_recovery_pct=rec,
                    ndvi_mean=ndvi,
                    ndvi_min=round(max(0.02, ndvi - 0.18), 2),
                    ndvi_max=round(min(0.95, ndvi + 0.16), 2),
                    dominant_species=veg_b["species"],
                    satellite_source="ESA Sentinel-2 L2A (Demonstration Series)",
                    spatial_resolution_m=10.0,
                    is_demonstration_data=True,
                )
            )

        # Land Use / Land Cover (2016, 2020, 2025)
        l25 = item["lulc_2025"]
        for yr, shift in [(2016, -3.5), (2020, -1.6), (2025, 0.0)]:
            w_pct = round(max(10.0, l25["wetland"] - shift), 1)
            u_pct = round(max(0.5, l25["urban"] + shift * 0.55), 1)
            a_pct = round(max(1.0, l25["agr"] + shift * 0.45), 1)
            total_rem = round(max(1.0, 100.0 - (w_pct + u_pct + a_pct + l25["forest"] + l25["ind"])), 1)
            db.add(
                LandUseObservation(
                    wetland_id=wetland.id,
                    year=yr,
                    wetland_pct=w_pct,
                    agriculture_pct=a_pct,
                    urban_pct=u_pct,
                    forest_pct=l25["forest"],
                    water_bodies_pct=total_rem,
                    industrial_pct=l25["ind"],
                    conversion_near_boundary_km2=round(max(0.4, l25["conv"] * (1.0 if yr == 2025 else (0.65 if yr == 2020 else 0.32))), 1),
                    classification_source="ESA WorldCover / Landsat LULC Benchmark",
                    spatial_resolution_m=30.0 if yr < 2020 else 10.0,
                    is_demonstration_data=True,
                )
            )

        # Encroachment event
        enc = item["encroachment"]
        db.add(
            EncroachmentEvent(
                wetland_id=wetland.id,
                detected_date=item["latest_dataset_date"] - timedelta(days=18),
                title=enc["title"],
                category=enc["category"],
                observation_type=enc["obs_type"],
                risk_score=enc["risk"],
                affected_area_ha=enc["ha"],
                latitude=round(item["latitude"] + 0.03 * (1 if idx % 2 == 0 else -1), 5),
                longitude=round(item["longitude"] + 0.03 * (-1 if idx % 2 == 0 else 1), 5),
                description=enc["desc"],
                verification_status="Verified" if "Verified" in enc["obs_type"] else "Pending Field Check",
                data_source="GIS Buffer Change Audit (Demo)",
                is_demonstration_data=True,
            )
        )

        # Pollution hotspot
        pol = item["pollution"]
        db.add(
            PollutionHotspot(
                wetland_id=wetland.id,
                reported_date=item["latest_dataset_date"] - timedelta(days=10),
                hotspot_name=pol["name"],
                pollution_type=pol["type"],
                severity=pol["severity"],
                severity_score=pol["score"],
                affected_area_km2=pol["area"],
                latitude=round(item["latitude"] - 0.025, 5),
                longitude=round(item["longitude"] + 0.028, 5),
                intervention_recommendation=pol["rec"],
                status="Active",
                data_source="Environmental Catchment Inspection (Demo)",
                is_demonstration_data=True,
            )
        )

        # Historical Snapshots (2016, 2018, 2020, 2022, 2024, 2025)
        for step, yr in enumerate(years):
            frac = step / (len(years) - 1)
            snap_area = round(
                item["baseline_area_km2"] * (1.0 - frac) + item["area_km2"] * frac, 1
            )
            scale = snap_area / max(item["area_km2"], 1.0)
            snap_poly = generate_organic_polygon_geojson(
                item["latitude"],
                item["longitude"],
                snap_area,
                seed_offset=idx,
                scale_factor=max(0.75, min(1.3, scale)),
            )
            water_km2 = round(snap_area * (l25["water"] / 100.0 + 0.08), 1)
            veg_cov_yr = round(
                max(20.0, min(95.0, veg_b["cov"] - (len(years) - 1 - step) * 0.9 * veg_dir)), 1
            )
            ndvi_yr = round(
                max(0.18, min(0.88, veg_b["ndvi"] - (len(years) - 1 - step) * 0.012 * veg_dir)), 2
            )
            db.add(
                HistoricalSnapshot(
                    wetland_id=wetland.id,
                    snapshot_year=yr,
                    snapshot_date=date(yr, 9, 30),
                    area_km2=snap_area,
                    water_body_km2=water_km2,
                    vegetation_coverage_pct=veg_cov_yr,
                    ndvi_mean=ndvi_yr,
                    urban_buffer_pct=round(max(0.5, l25["urban"] - (len(years) - 1 - step) * 0.7), 1),
                    boundary_geojson=snap_poly,
                    data_source="Landsat-8 OLI" if yr < 2020 else "ESA Sentinel-2 L2A",
                    spatial_resolution_m=30.0 if yr < 2020 else 10.0,
                    is_demonstration_data=True,
                )
            )

        # Conservation Action with measurable effectiveness score
        c = item["conservation"]
        eff = compute_conservation_effectiveness(
            c["b_h"], c["p_h"], c["b_v"], c["p_v"], c["b_w"], c["p_w"]
        )
        db.add(
            ConservationAction(
                wetland_id=wetland.id,
                project_title=c["title"],
                responsible_authority=c["authority"],
                status=c["status"],
                action_category=c["category"],
                restoration_activities=c["restoration"],
                pollution_control_measures=c["pollution_ctrl"],
                encroachment_prevention_measures=c["encroachment_ctrl"],
                applicable_regulations=c["regulations"],
                start_date=date(2020, 3, 1),
                target_end_date=date(2028, 12, 31),
                baseline_health_score=c["b_h"],
                post_action_health_score=c["p_h"],
                baseline_vegetation_pct=c["b_v"],
                post_action_vegetation_pct=c["p_v"],
                baseline_water_score=c["b_w"],
                post_action_water_score=c["p_w"],
                effectiveness_score=eff["effectiveness_score"],
                latitude=round(item["latitude"] + 0.015, 5),
                longitude=round(item["longitude"] - 0.015, 5),
                data_source="Conservation Action Registry (Demo)",
                is_demonstration_data=True,
            )
        )

        db.commit()
        db.refresh(wetland)
        evaluate_wetland_thresholds(wetland, db)

    # Seed one clearly tagged simulated demonstration alert and dataset log entries
    first_wetland = db.query(Wetland).order_by(Wetland.id.asc()).first()
    if first_wetland and db.query(Alert).count() == 0:
        db.add(
            Alert(
                wetland_id=first_wetland.id,
                alert_type="Encroachment Risk",
                severity="Medium",
                alert_date=date(2025, 11, 20),
                title="Demonstration perimeter anomaly notice",
                description="Sample alert demonstrating threshold-triggered satellite buffer warning.",
                recommended_action="Dispatch GIS survey team to verify buffer boundary.",
                metric_name="encroachment_risk_score",
                metric_value=54.0,
                threshold_value=55.0,
                status="Active",
                alert_origin="Simulated Demonstration Alert",
            )
        )

    if db.query(UploadedDataset).count() == 0:
        db.add_all(
            [
                UploadedDataset(
                    dataset_name="global_ramsar_reference_wetlands_2025.geojson",
                    dataset_format="GeoJSON",
                    target_module="wetlands",
                    record_count=len(GLOBAL_WETLANDS_SEED),
                    validation_status="Validated",
                    validation_notes="WGS84 EPSG:4326 polygon geometry topology verified via Shapely.",
                    source_citation="Ramsar Sites Information Service & Global Wetlands Watch (Demo)",
                    is_demonstration_data=True,
                ),
                UploadedDataset(
                    dataset_name="multi_basin_water_quality_2016_2025.csv",
                    dataset_format="CSV",
                    target_module="water_quality",
                    record_count=len(GLOBAL_WETLANDS_SEED) * 6,
                    validation_status="Validated",
                    validation_notes="All 6 water chemistry parameters validated within physical bounds.",
                    source_citation="Station Telemetry Benchmark (Demo)",
                    is_demonstration_data=True,
                ),
            ]
        )
    db.commit()
