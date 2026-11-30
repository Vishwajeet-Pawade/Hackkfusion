import os
import sys
import json
import uuid
import tempfile
from pathlib import Path

# Add backend to sys.path
backend_dir = Path(__file__).resolve().parent
sys.path.insert(0, str(backend_dir))

# Configure isolated temp database so verification NEVER touches real grievance.db
temp_db = Path(tempfile.gettempdir()) / f"verify_test_{uuid.uuid4().hex[:8]}.db"
import database
database.configure_db(str(temp_db))

import main
main.engine = database.engine
main.SessionLocal = database.SessionLocal
main.DB_PATH = database.DB_PATH

from fastapi.testclient import TestClient
from main import app, lifespan
from database import SessionLocal, Base, engine
from models import Category, Department, GrievanceHistory, LiveGrievance, AuditLog
from ingestion import ingest_csv_data

def run_verification():
    print("=== STARTING BACKEND VERIFICATION ===")
    
    # 1. Ingest CSV data
    db = SessionLocal()
    try:
        print("[1] Ingesting CSVs into SQLite...")
        ingest_csv_data(db, force_reload=True)
        cat_count = db.query(Category).count()
        dept_count = db.query(Department).count()
        hist_count = db.query(GrievanceHistory).count()
        print(f"    Categories in DB: {cat_count}")
        print(f"    Departments in DB: {dept_count}")
        print(f"    Grievance History in DB: {hist_count}")
        assert cat_count > 0, "No categories ingested!"
        assert dept_count > 0, "No departments ingested!"
        assert hist_count > 0, "No grievance history ingested!"
    finally:
        db.close()

    # 2. Test Endpoints via TestClient
    with TestClient(app) as client:
        print("\n[2] Testing REST Endpoints:")

        # 0. Root frontend
        r_root = client.get("/")
        print(f"    GET / (Frontend Delivery) -> Status: {r_root.status_code}")
        assert r_root.status_code == 200
        assert "District Grievance" in r_root.text

        # 1. GET /api/categories
        r = client.get("/api/categories")
        print(f"    GET /api/categories -> Status: {r.status_code}, Found {len(r.json())} categories")
        assert r.status_code == 200
        first_cat = r.json()[0]
        assert "category_id" in first_cat and "sla_days" in first_cat

        # 2. GET /api/departments
        r = client.get("/api/departments")
        print(f"    GET /api/departments -> Status: {r.status_code}, Found {len(r.json())} departments")
        assert r.status_code == 200
        first_dept = r.json()[0]
        assert "department_id" in first_dept and "department_name" in first_dept

        # 3. GET /api/grievances/history
        r = client.get("/api/grievances/history?limit=5")
        print(f"    GET /api/grievances/history -> Status: {r.status_code}, Total: {r.json()['total']}")
        assert r.status_code == 200
        assert len(r.json()["items"]) > 0

        # 4. POST /api/intake (Multilingual)
        r = client.post("/api/intake", json={
            "text": "नांदेड मध्ये खड्डे खूप आहेत आणि रस्ता तुटला आहे. तातडीने दुरुस्ती करा.",
            "language": "mr"
        })
        print(f"    POST /api/intake (Marathi) -> Status: {r.status_code}")
        assert r.status_code == 200
        intake_res = r.json()
        print(f"    Intake Result: Category suggestion: {intake_res.get('category_id_suggestion')}, Taluka: {intake_res.get('broad_location_taluka')}")

        # 5. POST /api/grievances (Routine Auto-Routed Case)
        payload_routine = {
            "complaint_text": "Large pothole in front of Government Hospital, Nanded. Damaged road causing severe traffic.",
            "citizen_name": "Ramesh Kumar",
            "citizen_contact": "9876543210",
            "category_id": "C001",
            "broad_location_taluka": "Nanded",
            "broad_location_locality": "Station Road",
            "priority": "HIGH"
        }
        r_routine = client.post("/api/grievances", json=payload_routine)
        print(f"    POST /api/grievances (Routine) -> Status: {r_routine.status_code}")
        assert r_routine.status_code == 201
        routine_data = r_routine.json()
        gid_routine = routine_data["grievance_id"]
        print(f"    Routine Case Created: {gid_routine}, Policy Status: {routine_data['policy_gate_status']}")
        assert routine_data["policy_gate_status"] == "AUTO_ROUTED"

        # 6. POST /api/grievances (Sensitive / Confidential Case -> Must Force HUMAN_REVIEW_REQUIRED & Mask PII)
        payload_sensitive = {
            "complaint_text": "Urgent confidential child safety concern near Bahadarpura school. Contact father Ramesh at 9876543210.",
            "citizen_name": "Suresh Patil",
            "citizen_contact": "9876543210",
            "category_id": "C018", # Child safety / protection concern (sensitive = True, identity_hiding = True)
            "broad_location_taluka": "Kandhar",
            "broad_location_locality": "Bahadarpura",
            "priority": "CRITICAL"
        }
        r_sensitive = client.post("/api/grievances", json=payload_sensitive)
        print(f"    POST /api/grievances (Sensitive) -> Status: {r_sensitive.status_code}")
        assert r_sensitive.status_code == 201
        sensitive_data = r_sensitive.json()
        gid_sensitive = sensitive_data["grievance_id"]
        print(f"    Sensitive Case: {gid_sensitive}, Policy Status: {sensitive_data['policy_gate_status']}")
        print(f"    Citizen Name Masked: {sensitive_data['citizen_name']}")
        print(f"    Masked Complaint: {sensitive_data['complaint_text']}")
        assert sensitive_data["policy_gate_status"] == "HUMAN_REVIEW_REQUIRED"
        assert sensitive_data["citizen_name"] == "[ANONYMOUS_CITIZEN]"
        assert "[REDACTED_PHONE]" in sensitive_data["complaint_text"]

        # 7. Duplicate Check Test (Open ticket in same taluka within 48h)
        payload_dup = {
            "complaint_text": "Very large pothole near Station Road Government Hospital, Nanded road is broken.",
            "citizen_name": "Vijay Deshmukh",
            "citizen_contact": "9123456789",
            "category_id": "C001",
            "broad_location_taluka": "Nanded",
            "broad_location_locality": "Station Road"
        }
        r_dup = client.post("/api/grievances", json=payload_dup)
        print(f"    POST /api/grievances (Potential Duplicate) -> Status: {r_dup.status_code}")
        assert r_dup.status_code == 201
        dup_data = r_dup.json()
        gid_dup = dup_data["grievance_id"]
        print(f"    Suggested Incident Group: {dup_data.get('suggested_incident_id')}")
        assert dup_data.get("suggested_incident_id") is not None or dup_data.get("incident_group_id") is not None

        # 8. GET /api/grievances (Live tickets)
        r = client.get("/api/grievances")
        print(f"    GET /api/grievances -> Status: {r.status_code}, Count: {len(r.json())}")
        assert r.status_code == 200
        assert len(r.json()) >= 3

        # 9. PATCH /api/grievances/{id}/assign
        r = client.patch(f"/api/grievances/{gid_sensitive}/assign", json={
            "department_id": "D018",
            "officer_notes": "Assigned to Women & Child Welfare senior inspector for confidential inquiry."
        })
        print(f"    PATCH /api/grievances/{gid_sensitive}/assign -> Status: {r.status_code}")
        assert r.status_code == 200
        assert r.json()["status"] == "Assigned"

        # 10. PATCH /api/grievances/{id}/status (Resolve, then Citizen Dispute Reopen)
        r_res = client.patch(f"/api/grievances/{gid_routine}/status", json={
            "status": "Resolved",
            "resolution_text": "Pothole filled with cold mix asphalt."
        })
        assert r_res.status_code == 200
        assert r_res.json()["status"] == "Resolved"

        # Citizen dispute reopen
        r_disp = client.patch(f"/api/grievances/{gid_routine}/status", json={
            "status": "Disputed",
            "actor": "CITIZEN",
            "dispute_reason": "Pothole was only partially covered and broke again after morning rain!"
        })
        print(f"    PATCH /api/grievances/{gid_routine}/status (Citizen Dispute) -> Status: {r_disp.status_code}")
        assert r_disp.status_code == 200
        disp_data = r_disp.json()
        assert disp_data["dispute_count"] == 1
        assert "Dispute" in disp_data["status"]

        # 11. POST /api/work-orders
        r_wo = client.post("/api/work-orders", json={
            "grievance_id": gid_routine,
            "department_id": "D001",
            "category_id": "C001",
            "action_type": "EMERGENCY_ROAD_REPAIR",
            "taluka": "Nanded",
            "locality": "Station Road"
        })
        print(f"    POST /api/work-orders -> Status: {r_wo.status_code}, Order ID: {r_wo.json().get('work_order_id')}")
        assert r_wo.status_code == 200

        # 12. GET /api/audit-logs
        r_audit = client.get("/api/audit-logs")
        print(f"    GET /api/audit-logs -> Status: {r_audit.status_code}, Total logs: {len(r_audit.json())}")
        assert r_audit.status_code == 200
        assert len(r_audit.json()) > 0
        actors = {l["actor"] for l in r_audit.json()}
        print(f"    Audit actors verified: {actors}")
        assert "AI_SYSTEM" in actors

    print("\n=== ALL BACKEND ENDPOINTS AND AGENT LOGIC VERIFIED 100% OK! ===")
    try:
        database.engine.dispose()
        if temp_db.exists():
            temp_db.unlink()
    except Exception:
        pass

if __name__ == "__main__":
    run_verification()
