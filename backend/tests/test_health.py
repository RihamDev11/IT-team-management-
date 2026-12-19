"""Tests for the API health check endpoint."""


def test_health_endpoint_returns_ok(client):
    """GET /api/health returns 200 with expected JSON payload."""
    response = client.get("/api/health")

    assert response.status_code == 200
    data = response.get_json()
    assert data == {
        "status": "ok",
        "service": "devflow-api",
        "version": "0.2.0",
    }


def test_health_endpoint_allows_configured_cors_origin_with_credentials(client):
    """Configured web origin receives CORS headers supporting credentials."""
    origin = "http://localhost:8081"
    response = client.get("/api/health", headers={"Origin": origin})

    assert response.status_code == 200
    assert response.headers.get("Access-Control-Allow-Origin") == origin
    assert response.headers.get("Access-Control-Allow-Credentials") == "true"
