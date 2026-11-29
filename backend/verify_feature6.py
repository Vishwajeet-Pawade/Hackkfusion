import sys
import json
from pathlib import Path

backend_dir = Path(__file__).resolve().parent
sys.path.insert(0, str(backend_dir))

from fastapi import FastAPI
from fastapi.testclient import TestClient

from database import SessionLocal, Base, engine
from ingestion import ingest_csv_data
from models import LiveGrievance, AuditLog
from action_models import ActionWebhookLog, ActionNotificationLog
from actions_router import router as actions_router


def run_feature6_verification():
    print("=== STARTING FEATURE 06 (ACTION AGENT) VERIFICATION ===")
    Base.metadata.create_all(bind=engine)

    db = SessionLocal()
    try:
        ingest_csv_data(db, force_reload=False)

        # Seed 3 test live tickets if not present
        test_tickets = [
            LiveGrievance(
                grievance_id="GRV-F6-ROUTINE",
                complaint_text="Severe potholes on Station Road, Nanded.",
                category_id="C001",
                category="Roads and Infrastructure",
                subcategory="Potholes / damaged roads",
                department_id="D001",
                broad_location_taluka="Nanded",
                broad_location_locality="Station Road",
                submission_date="2026-11-29 10:00:00",
                status="In Progress",
                priority="HIGH",
                sla_days=5,
                sensitive=False,
                identity_hiding=False,
                ai_auto_closed=False,
                citizen_name="Ramesh Kumar",
                citizen_contact="9823012345",
                ai_summary="Potholes on Station Road, Nanded.",
                ai_confidence=0.94,
                policy_gate_status="AUTO_ROUTED",
                sla_due_date="2026-12-04 10:00:00",
                sla_breach_risk=False,
            ),
            LiveGrievance(
                grievance_id="GRV-F6-SENSITIVE",
                complaint_text="Confidential child safety concern near school.",
                category_id="C018",
                category="Women and Child Welfare",
                subcategory="Child safety / protection concern",
                department_id="D018",
                broad_location_taluka="Kandhar",
                broad_location_locality="Bahadarpura",
                submission_date="2026-11-29 10:05:00",
                status="Pending Review",
                priority="CRITICAL",
                sla_days=1,
                sensitive=True,
                identity_hiding=True,
                ai_auto_closed=False,
                citizen_name="[ANONYMOUS_CITIZEN]",
                citizen_contact="[CONFIDENTIAL_PROTECTED]",
                ai_summary="Confidential child protection review requested.",
                ai_confidence=0.91,
                policy_gate_status="HUMAN_REVIEW_REQUIRED",
                sla_due_date="2026-11-30 10:05:00",
                sla_breach_risk=False,
            ),
            LiveGrievance(
                grievance_id="GRV-F6-SLA-RISK",
                complaint_text="Pipeline leakage in Mukhed main market.",
                category_id="C003",
                category="Water Supply",
                subcategory="Pipeline leakage",
                department_id="D002",
                broad_location_taluka="Mukhed",
                broad_location_locality="Main Market",
                submission_date="2026-11-25 10:00:00",
                status="In Progress",
                priority="HIGH",
                sla_days=3,
                sensitive=False,
                identity_hiding=False,
                ai_auto_closed=False,
                citizen_name="Anita Joshi",
                citizen_contact="9811122233",
                ai_summary="Drinking water pipeline leakage in Mukhed.",
                ai_confidence=0.93,
                policy_gate_status="AUTO_ROUTED",
                sla_due_date="2026-11-28 10:00:00",
                sla_breach_risk=True,
            ),
        ]
        for t in test_tickets:
            db.merge(t)
        db.commit()
    finally:
        db.close()

    test_app = FastAPI()
    test_app.include_router(actions_router)

    with TestClient(test_app) as client:
        # 1. Routine AUTO_ROUTED execution (Marathi WhatsApp + Email + Webhook)
        r1 = client.post("/api/actions/execute/GRV-F6-ROUTINE", json={"language": "mr"})
        assert r1.status_code == 200, r1.text
        d1 = r1.json()
        print(f"[1] Routine Execution -> Mode: {d1['assignment']['mode']}, Assignee: {d1['assignment']['assignee']}, Webhook: {d1['webhook_dispatched']}")
        assert d1["assignment"]["mode"] == "AUTO_ASSIGNED"
        assert d1["webhook_dispatched"] is True
        assert d1["notifications_sent"] == 2

        # 2. Sensitive + Identity Hiding execution (must hold for human review & mask PII)
        r2 = client.post("/api/actions/execute/GRV-F6-SENSITIVE", json={"language": "en", "force_webhook": True})
        assert r2.status_code == 200, r2.text
        d2 = r2.json()
        print(f"[2] Sensitive Execution -> Mode: {d2['assignment']['mode']}, Status: {d2['assignment']['status']}")
        assert d2["assignment"]["mode"] == "HELD_FOR_HUMAN_REVIEW"
        assert d2["assignment"]["status"] == "Pending Review"

        # 3. Proactive SLA Escalation sweep
        r3 = client.post("/api/actions/escalate-sla")
        assert r3.status_code == 200, r3.text
        d3 = r3.json()
        print(f"[3] SLA Escalation Sweep -> Escalated: {d3['escalated_grievance_ids']}")
        assert "GRV-F6-SLA-RISK" in d3["escalated_grievance_ids"]

        # 4. Inspect Webhooks & Notifications endpoints
        r_wh = client.get("/api/actions/webhooks?grievance_id=GRV-F6-SENSITIVE")
        assert r_wh.status_code == 200
        wh_payload = json.loads(r_wh.json()[0]["payload_json"])
        assert wh_payload["locality"] == "[REDACTED_LOCALITY]"

        r_wa = client.get("/api/actions/notifications?channel=WHATSAPP&grievance_id=GRV-F6-SENSITIVE")
        assert r_wa.status_code == 200
        assert r_wa.json()[0]["recipient_address"] == "[CONFIDENTIAL_MASKED]"

        r_mr = client.get("/api/actions/notifications?channel=WHATSAPP&grievance_id=GRV-F6-ROUTINE")
        assert r_mr.status_code == 200
        assert "नमस्कार" in r_mr.json()[0]["message_body"]

        print("[4] PII masking, Marathi WhatsApp, Email, and Webhook logs verified OK!")

    print("=== FEATURE 06 VERIFICATION PASSED 100% ===")


if __name__ == "__main__":
    run_feature6_verification()
