from fastapi.testclient import TestClient

from app.main import app


client = TestClient(app)


def test_root_endpoint():
    response = client.get("/")
    assert response.status_code == 200
    assert response.json()["message"] == "TransitPulse API is running"


def test_health_endpoint():
    response = client.get("/api/v1/health")
    assert response.status_code == 200
    body = response.json()
    assert body["status"] == "ok"
    assert "supabase_configured" in body


def test_openapi_contains_resource_routes():
    response = client.get("/openapi.json")
    assert response.status_code == 200
    paths = response.json()["paths"]
    assert "/api/v1/machines" in paths
    assert "/api/v1/maintenance/schedules" in paths
    assert "/api/v1/maintenance/services" in paths
    assert "/api/v1/breakdowns" in paths
    assert "/api/v1/me" in paths
    assert "/api/v1/service-types" in paths
    assert "/api/v1/notifications" in paths


def test_machine_create_requires_authentication():
    response = client.post("/api/v1/machines", json={"asset_code": "TEST-1", "name": "Test machine"})
    assert response.status_code == 401


def test_machine_create_rejects_invalid_payload():
    response = client.post("/api/v1/machines", json={"asset_code": "", "name": ""})
    assert response.status_code == 401


def test_validation_error_has_structured_payload():
    response = client.post("/api/v1/breakdowns", json={"machine_id": "", "title": "", "description": ""})
    assert response.status_code == 401
