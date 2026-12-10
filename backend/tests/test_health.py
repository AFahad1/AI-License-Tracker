from fastapi.testclient import TestClient

from app.main import app


def test_health():
    with TestClient(app) as client:
        r = client.get("/health")
    assert r.status_code == 200
    assert r.json()["status"] == "ok"


def test_openapi_lists_routes():
    with TestClient(app) as client:
        paths = client.get("/openapi.json").json()["paths"]
    for p in ["/api/summary", "/api/licenses", "/api/departments/usage", "/api/usage/trend"]:
        assert p in paths
