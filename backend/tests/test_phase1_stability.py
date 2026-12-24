import sqlite3
import uuid
from concurrent.futures import ThreadPoolExecutor

from fastapi.testclient import TestClient

import database
import main


def test_sqlite_wal_and_busy_timeout_enabled(db_session):
    """Verify SQLite WAL journal mode and busy_timeout >= 15000 ms are active."""
    conn = sqlite3.connect(database.DB_PATH)
    try:
        mode = conn.execute("PRAGMA journal_mode;").fetchone()[0]
    finally:
        conn.close()
    assert str(mode).lower() == "wal"

    raw_conn = database.engine.raw_connection()
    try:
        cur = raw_conn.cursor()
        timeout_val = cur.execute("PRAGMA busy_timeout;").fetchone()[0]
        cur.close()
    finally:
        raw_conn.close()
    assert int(timeout_val) >= 15000


def test_20_concurrent_grievance_submissions_all_201_unique_ids(db_session, monkeypatch):
    """
    Phase 1 Concurrency Proof:
    Submit 20 concurrent POST /api/grievances requests across 20 threads.
    All 20 must return HTTP 201 and receive 20 strictly unique grievance_id values.
    """
    monkeypatch.setenv("GEMINI_API_KEY", "your_disabled_key")
    monkeypatch.setenv("LANGCHAIN_TRACING_V2", "false")
    if hasattr(main.intake_agent, "client"):
        orig_client = main.intake_agent.client
        main.intake_agent.client = None
    else:
        orig_client = None

    client = TestClient(main.app)
    tokens = []
    for idx in range(20):
        suffix = f"{(int(uuid.uuid4().hex[:6], 16) % 900000) + 100000:06d}"
        phone = f"98{idx:02d}{suffix}"
        res = client.post(
            "/api/auth/signup",
            json={"name": f"Concurrent Citizen {idx}", "phone": phone, "password": "StrongPass#1"},
        )
        assert res.status_code == 201, res.text
        tokens.append((res.json()["token"], idx, phone))

    talukas = ["Nanded", "Mukhed", "Degloor", "Kandhar", "Biloli", "Bhokar", "Loha", "Hadgaon", "Kinwat", "Mudkhed"]

    def _submit_one(item):
        tok, idx, phone = item
        local_client = TestClient(main.app)
        resp = local_client.post(
            "/api/grievances",
            headers={"Authorization": f"Bearer {tok}"},
            json={
                "complaint_text": f"Severe pothole #{idx} near Ward {idx} main intersection in {talukas[idx % len(talukas)]}.",
                "citizen_name": f"Concurrent Citizen {idx}",
                "citizen_contact": phone,
                "category_id": "C001",
                "broad_location_taluka": talukas[idx % len(talukas)],
                "broad_location_locality": f"Ward-{idx}-Zone-{uuid.uuid4().hex[:4]}",
            },
        )
        return resp.status_code, (resp.json() if resp.headers.get("content-type", "").startswith("application/json") else resp.text)

    try:
        with ThreadPoolExecutor(max_workers=20) as pool:
            outcomes = list(pool.map(_submit_one, tokens))
    finally:
        main.intake_agent.client = orig_client

    statuses = [o[0] for o in outcomes]
    assert all(s == 201 for s in statuses), f"Expected all 201, got statuses={statuses}, sample={[o for o in outcomes if o[0] != 201][:3]}"
    ids = [o[1]["grievance_id"] for o in outcomes]
    assert len(set(ids)) == 20, f"Expected 20 unique IDs, got {len(set(ids))}: {ids}"


def test_global_exception_handler_returns_json_with_retry_message(db_session, citizen_session, monkeypatch, caplog):
    """
    Phase 1 Task 2:
    Unhandled exceptions must never return a raw 500 text/HTML page.
    They must return JSON with a clear retry message and log the traceback.
    """
    def _boom(*args, **kwargs):
        raise RuntimeError("Simulated unexpected storage crash")

    monkeypatch.setattr(main.intake_agent, "process_intake", _boom)
    client = TestClient(main.app, raise_server_exceptions=False)
    with caplog.at_level("ERROR"):
        res = client.post(
            "/api/intake",
            headers=citizen_session["headers"],
            json={"text": "Water pipe leaked near station road", "language": "en"},
        )
    assert res.status_code == 500
    assert res.headers.get("content-type", "").startswith("application/json")
    body = res.json()
    assert body["error"] == "internal_server_error"
    assert "retry" in body["retry_message"].lower() or "try again" in body["detail"].lower()
    assert body.get("request_id")
    assert "Simulated unexpected storage crash" in caplog.text
