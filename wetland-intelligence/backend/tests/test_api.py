"""Integration tests for Wetland Intelligence FastAPI backend."""

from fastapi.testclient import TestClient
from app.main import app


def test_health_and_seeded_dashboard():
    with TestClient(app) as client:
        res = client.get("/api/health")
        assert res.status_code == 200
        assert res.json()["status"] == "ok"

        dash = client.get("/api/dashboard/summary")
        assert dash.status_code == 200
        data = dash.json()
        assert data["kpis"]["total_wetlands"] >= 12
        assert len(data["charts"]["area_over_time"]) >= 5
        assert len(data["charts"]["health_distribution"]) == 4


def test_gis_layers_and_discovery():
    with TestClient(app) as client:
        layers = client.get("/api/wetlands/geojson")
        assert layers.status_code == 200
        bundle = layers.json()
        for key in [
            "wetland_boundaries",
            "vegetation_coverage",
            "water_bodies",
            "land_use",
            "pollution_hotspots",
            "encroachment_zones",
            "conservation_projects",
        ]:
            assert key in bundle
            assert bundle[key]["type"] == "FeatureCollection"
            assert len(bundle[key]["features"]) >= 12

        qgis = client.get("/api/wetlands/geojson?export_qgis=true")
        assert qgis.status_code == 200
        assert "application/geo+json" in qgis.headers["content-type"]

        disc = client.get("/api/wetlands/discover?lat=22.5&lon=88.4&limit=3")
        assert disc.status_code == 200
        assert len(disc.json()["nearest"]) == 3


def test_ai_policy_historical_and_reports():
    with TestClient(app) as client:
        wetlands = client.get("/api/wetlands").json()["items"]
        wid = wetlands[0]["id"]

        hist = client.get(f"/api/historical/{wid}")
        assert hist.status_code == 200
        assert len(hist.json()["snapshots"]) >= 5

        policy = client.get(f"/api/conservation/policy-review/{wid}")
        assert policy.status_code == 200
        assert "identified_problems" in policy.json()

        ai_res = client.post(
            "/api/ai/analyze",
            json={"wetland_id": wid, "focus_question": "What is the main driver of stress?", "prefer_external_llm": False},
        )
        assert ai_res.status_code == 200
        ai_json = ai_res.json()
        assert "1_current_ecological_condition" in ai_json["sections"]
        assert "8_recommended_conservation_actions" in ai_json["sections"]

        pdf_res = client.get(f"/api/reports/pdf/{wid}")
        assert pdf_res.status_code == 200
        assert pdf_res.content[:4] == b"%PDF"

        csv_res = client.get("/api/reports/csv")
        assert csv_res.status_code == 200
        assert "Wetland Name" in csv_res.text


def test_auth_protected_routes_and_upload():
    with TestClient(app) as client:
        unauth = client.post("/api/alerts/evaluate")
        assert unauth.status_code == 401

        login = client.post(
            "/api/auth/login",
            json={"email": "admin@wetlandintel.org", "password": "Admin@Wetland2026!"},
        )
        assert login.status_code == 200
        token = login.json()["access_token"]
        headers = {"Authorization": f"Bearer {token}"}

        eval_res = client.post("/api/alerts/evaluate", headers=headers)
        assert eval_res.status_code == 200
        assert eval_res.json()["evaluated_sites"] >= 12

        admin_users = client.get("/api/admin/users", headers=headers)
        assert admin_users.status_code == 200
        assert len(admin_users.json()["items"]) >= 2
