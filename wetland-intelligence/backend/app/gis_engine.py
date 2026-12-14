"""Spatial GIS engine built on Shapely for GeoJSON validation, spatial discovery, and QGIS exports."""

import json
import math
from typing import Any
from shapely.geometry import Polygon, mapping, shape
from shapely.validation import explain_validity


def haversine_km(lat1: float, lon1: float, lat2: float, lon2: float) -> float:
    """Calculate great-circle distance in kilometers between two WGS84 coordinates."""
    r = 6371.0
    phi1, phi2 = math.radians(lat1), math.radians(lat2)
    d_phi = math.radians(lat2 - lat1)
    d_lambda = math.radians(lon2 - lon1)
    a = (
        math.sin(d_phi / 2.0) ** 2
        + math.cos(phi1) * math.cos(phi2) * math.sin(d_lambda / 2.0) ** 2
    )
    c = 2 * math.atan2(math.sqrt(a), math.sqrt(1 - a))
    return round(r * c, 2)


def generate_organic_polygon_geojson(
    center_lat: float,
    center_lon: float,
    area_km2: float,
    seed_offset: int = 1,
    scale_factor: float = 1.0,
) -> str:
    """
    Generate an organic multi-vertex GeoJSON Polygon approximation centered at (lat, lon)
    matching approximate target area_km2 for sites lacking official boundary polygons.
    """
    effective_area = max(area_km2 * scale_factor, 1.0)
    radius_km = math.sqrt(effective_area / math.pi)
    deg_lat = radius_km / 111.32
    cos_lat = max(math.cos(math.radians(center_lat)), 0.2)
    deg_lon = radius_km / (111.32 * cos_lat)

    points = []
    num_vertices = 16
    for i in range(num_vertices):
        angle = (2 * math.pi * i) / num_vertices
        wobble = (
            1.0
            + 0.22 * math.sin(angle * 3 + seed_offset * 0.7)
            + 0.14 * math.cos(angle * 5 - seed_offset * 1.1)
        )
        lon = round(center_lon + deg_lon * wobble * math.cos(angle), 5)
        lat = round(center_lat + deg_lat * wobble * math.sin(angle), 5)
        points.append([lon, lat])
    points.append(points[0])

    geom = Polygon(points)
    if not geom.is_valid:
        geom = geom.buffer(0)
    return json.dumps(mapping(geom))


def validate_and_normalize_geojson_geometry(geojson_str: str) -> tuple[bool, str, dict[str, Any]]:
    """Validate a GeoJSON geometry or Feature string using Shapely."""
    try:
        parsed = json.loads(geojson_str)
    except json.JSONDecodeError as exc:
        return False, f"Invalid JSON: {exc}", {}

    if parsed.get("type") == "Feature":
        geom_dict = parsed.get("geometry")
    elif parsed.get("type") == "FeatureCollection":
        features = parsed.get("features") or []
        if not features:
            return False, "FeatureCollection contains no features.", {}
        geom_dict = features[0].get("geometry")
    else:
        geom_dict = parsed

    if not geom_dict or "type" not in geom_dict:
        return False, "Missing GeoJSON geometry object.", {}

    try:
        geom = shape(geom_dict)
    except Exception as exc:
        return False, f"Could not parse geometry: {exc}", {}

    if not geom.is_valid:
        reason = explain_validity(geom)
        return False, f"Invalid geometry topology: {reason}", {}

    if geom.geom_type not in {"Polygon", "MultiPolygon"}:
        return False, f"Expected Polygon or MultiPolygon, got {geom.geom_type}.", {}

    centroid = geom.centroid
    # Approximate planar deg^2 to km2 at centroid latitude for sanity metrics
    cos_lat = max(math.cos(math.radians(centroid.y)), 0.15)
    approx_area_km2 = round(geom.area * (111.32 ** 2) * cos_lat, 2)

    return True, json.dumps(mapping(geom)), {
        "centroid_lat": round(centroid.y, 5),
        "centroid_lon": round(centroid.x, 5),
        "approx_area_km2": approx_area_km2,
        "geom_type": geom.geom_type,
    }


def build_qgis_feature_collection(
    features: list[dict[str, Any]], layer_name: str, source_note: str
) -> dict[str, Any]:
    """
    Construct an RFC 7946 GeoJSON FeatureCollection with QGIS-friendly metadata
    and explicit WGS84 CRS declaration.
    """
    return {
        "type": "FeatureCollection",
        "name": layer_name,
        "crs": {
            "type": "name",
            "properties": {"name": "urn:ogc:def:crs:OGC:1.3:CRS84"},
        },
        "metadata": {
            "platform": "Wetland Intelligence Platform",
            "qgis_compatible": True,
            "data_provenance": source_note,
            "feature_count": len(features),
        },
        "features": features,
    }
