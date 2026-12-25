"""Phase 1 RBAC & access helper tests for backend/access.py, guest, and field_worker roles."""

import uuid
from datetime import datetime

import pytest
from fastapi import HTTPException
from fastapi.testclient import TestClient

import main
from access import (
    ensure_department_access,
    ensure_ticket_access,
    filter_tickets_for_user,
    format_guest_tracking_view,
    is_supervisor,
    verify_guest_ticket_access,
)
from auth import AuthPrincipal, create_auth_session, hash_contact, hash_password
from models import LiveGrievance, User


def test_ensure_ticket_access_matrix(db_session):
    t_d001 = LiveGrievance(
        grievance_id="GRV-ACC-001",
        complaint_text="Pothole on Station Road",
        category_id="C001",
        department_id="D001",
        citizen_name="Citizen One",
        citizen_contact="9823001122",
        citizen_contact_hash=hash_contact("9823001122"),
        citizen_user_id="CIT-ONE",
    )
    t_d002 = LiveGrievance(
        grievance_id="GRV-ACC-002",
        complaint_text="Water pipe leak",
        category_id="C003",
        department_id="D002",
        citizen_name="Citizen Two",
        citizen_contact="9823009999",
        citizen_contact_hash=hash_contact("9823009999"),
        citizen_user_id="CIT-TWO",
    )
    db_session.add_all([t_d001, t_d002])
    db_session.commit()

    officer_d001 = AuthPrincipal(user_id="OFF-1", role="officer", name="Off 1", username="off1", department_id="D001")
    field_d001 = AuthPrincipal(user_id="FW-1", role="field_worker", name="FW 1", username="fw1", department_id="D001")
    supervisor = AuthPrincipal(user_id="SUP-1", role="supervisor", name="Sup", username="sup")
    admin = AuthPrincipal(user_id="ADM-1", role="admin", name="Adm", username="adm")
    dev = AuthPrincipal(user_id="DEV-1", role="developer", name="Dev", username="dev")
    cit_one = AuthPrincipal(user_id="CIT-ONE", role="citizen", name="C1", username="9823001122", phone="9823001122")
    guest = AuthPrincipal(user_id="GUEST-1", role="guest", name="Guest", username="guest-1")

    assert is_supervisor(supervisor) is True
    assert is_supervisor(admin) is True
    assert is_supervisor(officer_d001) is False

    # Officer & field_worker: same dept allowed, cross-dept 403
    ensure_ticket_access(officer_d001, t_d001)
    ensure_ticket_access(field_d001, t_d001, write=True)
    with pytest.raises(HTTPException) as exc1:
        ensure_ticket_access(officer_d001, t_d002)
    assert exc1.value.status_code == 403
    with pytest.raises(HTTPException) as exc2:
        ensure_ticket_access(field_d001, t_d002)
    assert exc2.value.status_code == 403

    # Supervisor / admin: all allowed
    ensure_ticket_access(supervisor, t_d002, write=True)
    ensure_ticket_access(admin, t_d001, write=True)

    # Developer: read allowed, write 403
    ensure_ticket_access(dev, t_d001, write=False)
    with pytest.raises(HTTPException) as exc_dev:
        ensure_ticket_access(dev, t_d001, write=True)
    assert exc_dev.value.status_code == 403

    # Citizen: owner only
    ensure_ticket_access(cit_one, t_d001)
    with pytest.raises(HTTPException) as exc_cit:
        ensure_ticket_access(cit_one, t_d002)
    assert exc_cit.value.status_code == 403

    # Guest: 403 on direct ticket access / write
    with pytest.raises(HTTPException) as exc_guest:
        ensure_ticket_access(guest, t_d001)
    assert exc_guest.value.status_code == 403

    # Department access helper
    ensure_department_access(officer_d001, "D001")
    with pytest.raises(HTTPException) as exc_dept:
        ensure_department_access(officer_d001, "D002")
    assert exc_dept.value.status_code == 403

    # Query filter
    d001_rows = filter_tickets_for_user(db_session.query(LiveGrievance), officer_d001).all()
    d001_ids = {r.grievance_id for r in d001_rows}
    assert "GRV-ACC-001" in d001_ids
    assert "GRV-ACC-002" not in d001_ids
    assert all(r.department_id == "D001" for r in d001_rows)
    cit_rows = filter_tickets_for_user(db_session.query(LiveGrievance), cit_one).all()
    cit_ids = {r.grievance_id for r in cit_rows}
    assert "GRV-ACC-001" in cit_ids
    assert "GRV-ACC-002" not in cit_ids
    guest_rows = filter_tickets_for_user(db_session.query(LiveGrievance), guest).all()
    assert guest_rows == []


def test_guest_login_and_field_worker_auth_and_guest_tracking_masking(db_session):
    client = TestClient(main.app)

    # 1. Guest session endpoint works and cannot write
    r_guest = client.post("/api/auth/guest")
    assert r_guest.status_code == 200, r_guest.text
    g_data = r_guest.json()
    assert g_data["user"]["role"] == "guest"
    g_headers = {"Authorization": f"Bearer {g_data['token']}"}

    assert client.get("/api/auth/me", headers=g_headers).json()["role"] == "guest"
    r_write = client.post(
        "/api/grievances",
        headers=g_headers,
        json={"complaint_text": "Guest cannot file"},
    )
    assert r_write.status_code == 403

    # 2. Field worker DB user can log in and authenticate
    suffix = uuid.uuid4().hex[:6]
    fw_user = User(
        user_id=f"USR-FW-{suffix.upper()}",
        role="field_worker",
        name="Ground Worker",
        username=f"fw_{suffix}",
        department_id="D001",
        password_hash=hash_password("FieldPass#1"),
        is_active=True,
        created_by="PYTEST",
        created_at=datetime.now().strftime("%Y-%m-%d %H:%M:%S"),
    )
    db_session.add(fw_user)
    db_session.commit()

    r_fw = client.post("/api/auth/login", json={"identifier": f"fw_{suffix}", "password": "FieldPass#1"})
    assert r_fw.status_code == 200, r_fw.text
    assert r_fw.json()["user"]["role"] == "field_worker"
    assert r_fw.json()["user"]["department_id"] == "D001"

    # 3. Guest tracking verification & strict PII stripping
    t = LiveGrievance(
        grievance_id="GRV-GUEST-CHK",
        complaint_text="Secret complaint text",
        category_id="C001",
        department_id="D001",
        status="In Progress",
        priority="HIGH",
        broad_location_taluka="Nanded",
        citizen_name="Rameshwar Patil",
        citizen_contact="9823004455",
        citizen_contact_hash=hash_contact("9823004455"),
    )
    assert verify_guest_ticket_access(t, "4455") is True
    assert verify_guest_ticket_access(t, "0000") is False
    view = format_guest_tracking_view(t)
    assert view["grievance_id"] == "GRV-GUEST-CHK"
    assert view["status"] == "In Progress"
    assert "citizen_name" not in view
    assert "citizen_contact" not in view
    assert "complaint_text" not in view
