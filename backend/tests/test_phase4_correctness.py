"""
Phase 4 Core Feature Correctness tests and evaluations.
Task 4.1: Remove silent "Nanded" taluka default; ask citizen when taluka is missing.
"""

import main
import chatbot_routes
from fastapi.testclient import TestClient


def test_phase4_1_mukhed_complaint_routes_to_mukhed(db_session, citizen_session, monkeypatch):
    """Mukhed complaint in chatbot, intake, and grievance creation preserves taluka='Mukhed'."""
    monkeypatch.setattr(main.intake_agent, "client", None)
    monkeypatch.setattr(chatbot_routes.chatbot_agent, "client", None)

    client = TestClient(main.app)

    r_chat = client.post(
        "/api/chatbot/message",
        headers=citizen_session["headers"],
        json={"message": "मुखेड मुख्य रस्त्यावर मोठा खड्डा पडला आहे", "language": "mr"},
    )
    assert r_chat.status_code == 200, r_chat.text
    d = r_chat.json()
    assert d["ready_for_confirmation"] is True
    assert d["extracted_state"]["taluka"] == "Mukhed"
    assert d["review_card"]["taluka"] == "Mukhed"

    r_intake = client.post(
        "/api/intake",
        headers=citizen_session["headers"],
        json={"text": "Broken water pipe near Main Market in Mukhed", "language": "en"},
    )
    assert r_intake.status_code == 200, r_intake.text
    assert r_intake.json()["broad_location_taluka"] == "Mukhed"

    r_post = client.post(
        "/api/grievances",
        headers=citizen_session["headers"],
        json={
            "complaint_text": "Garbage heap overflowing near Bus Stand in Mukhed",
            "broad_location_locality": "Bus Stand",
        },
    )
    assert r_post.status_code == 201, r_post.text
    assert r_post.json()["broad_location_taluka"] == "Mukhed"


def test_phase4_1_locality_only_complaint_asks_for_taluka_no_nanded_default(db_session, citizen_session, monkeypatch):
    """
    Locality-only complaints must NEVER silently default to Nanded:
    - Chatbot keeps taluka empty, sets ready_for_confirmation=False, includes 'taluka' in missing_fields,
      asks the citizen which taluka it belongs to, and completes once citizen replies with 'Mukhed'.
    - /api/intake returns broad_location_taluka=None and asks for Taluka in missing_details.
    - POST /api/grievances without taluka stores 'Unspecified' + HUMAN_REVIEW_REQUIRED (never 'Nanded').
    """
    monkeypatch.setattr(main.intake_agent, "client", None)
    monkeypatch.setattr(chatbot_routes.chatbot_agent, "client", None)

    client = TestClient(main.app)

    # Marathi locality-only complaint
    r_mr = client.post(
        "/api/chatbot/message",
        headers=citizen_session["headers"],
        json={"message": "स्टेशन रोडवर मोठा खड्डा पडला आहे", "language": "mr"},
    )
    assert r_mr.status_code == 200, r_mr.text
    d_mr = r_mr.json()
    assert d_mr["ready_for_confirmation"] is False
    assert d_mr["review_card"] is None
    assert "taluka" in d_mr["missing_fields"]
    assert not d_mr["extracted_state"].get("taluka")
    assert "कोणत्या तालुक्यात" in d_mr["reply_text"] or "तालुका" in d_mr["reply_text"]

    # English locality-only complaint -> Turn 1 asks taluka -> Turn 2 provides 'Mukhed'
    r_en1 = client.post(
        "/api/chatbot/message",
        headers=citizen_session["headers"],
        json={"message": "Large pothole on Station Road causing traffic hazard", "language": "en"},
    )
    assert r_en1.status_code == 200, r_en1.text
    d_en1 = r_en1.json()
    assert d_en1["ready_for_confirmation"] is False
    assert "taluka" in d_en1["missing_fields"]
    assert not d_en1["extracted_state"].get("taluka")
    assert "taluka" in d_en1["reply_text"].lower()

    r_en2 = client.post(
        "/api/chatbot/message",
        headers=citizen_session["headers"],
        json={"session_id": d_en1["session_id"], "message": "Mukhed", "language": "en"},
    )
    assert r_en2.status_code == 200, r_en2.text
    d_en2 = r_en2.json()
    assert d_en2["ready_for_confirmation"] is True
    assert d_en2["review_card"]["taluka"] == "Mukhed"

    # /api/intake on locality-only text
    r_intake = client.post(
        "/api/intake",
        headers=citizen_session["headers"],
        json={"text": "Large pothole on Station Road", "language": "en"},
    )
    assert r_intake.status_code == 200, r_intake.text
    in_json = r_intake.json()
    assert in_json["broad_location_taluka"] is None
    assert any("taluka" in item.lower() for item in in_json["missing_details"])

    # Server POST /api/grievances on locality-only complaint (no taluka anywhere)
    r_srv = client.post(
        "/api/grievances",
        headers=citizen_session["headers"],
        json={
            "complaint_text": "Open sewage drain overflowing at Shivaji Nagar",
            "broad_location_locality": "Shivaji Nagar",
        },
    )
    assert r_srv.status_code == 201, r_srv.text
    srv = r_srv.json()
    assert srv["broad_location_taluka"] != "Nanded"
    assert srv["broad_location_taluka"] == "Unspecified"
    assert srv["policy_gate_status"] == "HUMAN_REVIEW_REQUIRED"
    assert srv["status"] == "Pending Review"
    assert "taluka" in (srv["policy_gate_reason"] or "").lower()
