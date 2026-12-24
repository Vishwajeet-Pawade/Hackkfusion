"""
Phase 5 Requirement Gaps tests.
Task 5.1: Auth on all 5 MCP endpoints, remove citizen_name from community feed, restrict CORS to .env origin.
"""

import main
from fastapi.testclient import TestClient


def test_phase5_1_mcp_endpoints_require_auth(db_session, citizen_session, monkeypatch):
    """All 5 previously unprotected MCP endpoints must reject unauthenticated callers and allow valid auth/MCP token."""
    monkeypatch.setattr(main.intake_agent, "client", None)
    client = TestClient(main.app)

    r_create = client.post(
        "/api/grievances",
        headers=citizen_session["headers"],
        json={
            "complaint_text": "Large pothole on Station Road Nanded near market.",
            "broad_location_taluka": "Nanded",
            "broad_location_locality": "Station Road",
            "citizen_name": "Privacy Check Citizen",
        },
    )
    assert r_create.status_code == 201, r_create.text
    gid = r_create.json()["grievance_id"]

    # Unauthenticated calls must all be rejected (401 or 403)
    assert client.post("/api/mcp/search-similar", json={"complaint_text": "pothole"}).status_code == 401
    assert client.post("/api/mcp/check-duplicate", json={"complaint_text": "pothole", "taluka": "Nanded"}).status_code == 401
    assert client.get(f"/api/mcp/complaints/{gid}/timeline").status_code in (401, 403)
    assert client.get(f"/api/mcp/complaints/{gid}/tracking").status_code in (401, 403)
    assert client.post("/api/mcp/validate-complaint", json={"description": "pothole test"}).status_code == 401

    # Authenticated user succeeds
    assert client.post("/api/mcp/search-similar", headers=citizen_session["headers"], json={"complaint_text": "pothole"}).status_code == 200
    assert client.post("/api/mcp/check-duplicate", headers=citizen_session["headers"], json={"complaint_text": "pothole", "taluka": "Nanded"}).status_code == 200
    assert client.get(f"/api/mcp/complaints/{gid}/timeline", headers=citizen_session["headers"]).status_code == 200
    assert client.get(f"/api/mcp/complaints/{gid}/tracking", headers=citizen_session["headers"]).status_code == 200
    assert client.post("/api/mcp/validate-complaint", headers=citizen_session["headers"], json={"description": "pothole test"}).status_code == 200

    # MCP service token also succeeds
    monkeypatch.setenv("MCP_SERVICE_TOKEN", "test-mcp-secret-token")
    mcp_headers = {"Authorization": "Bearer test-mcp-secret-token"}
    assert client.post("/api/mcp/search-similar", headers=mcp_headers, json={"complaint_text": "pothole"}).status_code == 200
    assert client.get(f"/api/mcp/complaints/{gid}/tracking", headers=mcp_headers).status_code == 200


def test_phase5_1_community_feed_removes_citizen_name_and_cors_restricted(db_session, citizen_session, officer_headers, monkeypatch):
    """Community feed strips citizen_name and citizen_contact; CORS rejects arbitrary origins and '*'."""
    monkeypatch.setattr(main.intake_agent, "client", None)
    client = TestClient(main.app)

    r_create = client.post(
        "/api/grievances",
        headers=citizen_session["headers"],
        json={
            "complaint_text": "Large dangerous pothole on Station Road Nanded near hospital.",
            "category_id": "C001",
            "broad_location_taluka": "Nanded",
            "broad_location_locality": "Station Road",
            "citizen_name": "Secret Feed Citizen Name",
            "citizen_contact": "9876543210",
        },
    )
    assert r_create.status_code == 201, r_create.text
    gid = r_create.json()["grievance_id"]

    # Check community feed for both citizen and officer: citizen_name & citizen_contact must be stripped on EVERY item
    for hdrs in (citizen_session["headers"], officer_headers):
        r_feed = client.get("/api/grievances/community-feed?limit=50", headers=hdrs)
        assert r_feed.status_code == 200, r_feed.text
        feed_items = r_feed.json()
        assert len(feed_items) > 0
        for item in feed_items:
            assert item["citizen_name"] is None
            assert item["citizen_contact"] is None

    # Verify CORS helper never allows '*' and honors configured FRONTEND_ORIGIN
    monkeypatch.setenv("FRONTEND_ORIGIN", "https://samadhan.example.gov.in")
    monkeypatch.delenv("CORS_ORIGINS", raising=False)
    origins = main.get_allowed_cors_origins()
    assert "*" not in origins
    assert origins == ["https://samadhan.example.gov.in"]

    # Verify middleware rejects untrusted origin preflight / does not echo evil.example.com
    r_preflight = client.options(
        "/api/health",
        headers={
            "Origin": "https://evil.example.com",
            "Access-Control-Request-Method": "GET",
        },
    )
    assert r_preflight.headers.get("access-control-allow-origin") != "*"
    assert r_preflight.headers.get("access-control-allow-origin") != "https://evil.example.com"

    # Configured default origin http://localhost:5173 is allowed
    r_ok_cors = client.options(
        "/api/health",
        headers={
            "Origin": "http://localhost:5173",
            "Access-Control-Request-Method": "GET",
        },
    )
    assert r_ok_cors.headers.get("access-control-allow-origin") == "http://localhost:5173"
