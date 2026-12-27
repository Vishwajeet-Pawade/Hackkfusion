import uuid
from fastapi.testclient import TestClient

import main
from auth import AuthPrincipal, create_auth_session


def _session_headers(db_session, role: str, department_id: str | None = None):
    uid = f"USR-{role.upper()}-{uuid.uuid4().hex[:6]}"
    token = create_auth_session(
        db_session,
        AuthPrincipal(
            user_id=uid,
            role=role,
            name=f"Test {role.title()}",
            username=f"{role}_{uid.lower()}",
            department_id=department_id,
        ),
    )
    return {"Authorization": f"Bearer {token}"}


def test_admin_and_supervisor_officer_lifecycle_and_forced_password_change(
    db_session, officer_headers, citizen_session
):
    """
    Item 11:
    - Admin and Supervisor can create officer (name, phone, dept), change dept,
      deactivate/reactivate, and reset password with forced change on next login.
    - Officer, citizen, and field_worker receive 403 on all /api/admin/officers* routes.
    """
    client = TestClient(main.app)
    admin_hdrs = _session_headers(db_session, "admin")
    sup_hdrs = _session_headers(db_session, "supervisor")
    fw_hdrs = _session_headers(db_session, "field_worker", department_id="D001")

    # Non-supervisor roles are blocked via access.py SUPERVISOR_ROLES
    for forbidden_hdrs in (officer_headers, citizen_session["headers"], fw_hdrs):
        assert client.get("/api/admin/officers", headers=forbidden_hdrs).status_code == 403
        assert (
            client.post(
                "/api/admin/officers",
                headers=forbidden_hdrs,
                json={"name": "Blocked Officer", "department_id": "D001", "temporary_password": "TempPass#1"},
            ).status_code
            == 403
        )

    # Supervisor creates an officer with name, phone, department, and temp password
    uname = f"off_item11_{uuid.uuid4().hex[:6]}"
    phone = f"98{int(uuid.uuid4().hex[:8], 16) % 100000000:08d}"
    r_create = client.post(
        "/api/admin/officers",
        headers=sup_hdrs,
        json={
            "name": "Inspector Deshmukh",
            "phone": phone,
            "department_id": "D001",
            "username": uname,
            "temporary_password": "InitTemp#123",
            "force_password_change": True,
        },
    )
    assert r_create.status_code == 201, r_create.text
    created = r_create.json()
    uid = created["user_id"]
    assert created["department_id"] == "D001"
    assert created["must_change_password"] is True

    # Admin can assign/change the officer's department
    r_patch = client.patch(
        f"/api/admin/officers/{uid}",
        headers=admin_hdrs,
        json={"department_id": "D002"},
    )
    assert r_patch.status_code == 200, r_patch.text
    assert r_patch.json()["department_id"] == "D002"

    # Supervisor deactivates officer -> login rejected (403)
    r_deact = client.patch(
        f"/api/admin/officers/{uid}/status",
        headers=sup_hdrs,
        json={"is_active": False},
    )
    assert r_deact.status_code == 200
    assert r_deact.json()["is_active"] is False
    r_login_blocked = client.post("/api/auth/login", json={"identifier": uname, "password": "InitTemp#123"})
    assert r_login_blocked.status_code == 403

    # Admin re-activates officer and resets temporary password (forced change on next login)
    assert (
        client.patch(
            f"/api/admin/officers/{uid}/status",
            headers=admin_hdrs,
            json={"is_active": True},
        ).status_code
        == 200
    )
    temp_reset_pw = "TempReset#99"
    r_reset = client.post(
        f"/api/admin/officers/{uid}/reset-password",
        headers=sup_hdrs,
        json={"new_password": temp_reset_pw},
    )
    assert r_reset.status_code == 200, r_reset.text
    assert r_reset.json()["must_change_password"] is True

    # Officer logs in with temporary password -> must_change_password=True
    r_login_temp = client.post("/api/auth/login", json={"identifier": uname, "password": temp_reset_pw})
    assert r_login_temp.status_code == 200, r_login_temp.text
    body = r_login_temp.json()
    assert body["user"]["must_change_password"] is True
    temp_hdrs = {"Authorization": f"Bearer {body['token']}"}

    # Operational endpoints are blocked until password is changed
    r_griev_blocked = client.get("/api/grievances", headers=temp_hdrs)
    assert r_griev_blocked.status_code == 403

    # Officer changes password -> clears must_change_password and unlocks endpoints
    final_pw = "StrongFinal#77"
    r_chg = client.post(
        "/api/auth/change-password",
        headers=temp_hdrs,
        json={"current_password": temp_reset_pw, "new_password": final_pw},
    )
    assert r_chg.status_code == 200, r_chg.text
    assert r_chg.json()["must_change_password"] is False

    assert client.get("/api/grievances", headers=temp_hdrs).status_code == 200
    # Old temporary password no longer works
    assert client.post("/api/auth/login", json={"identifier": uname, "password": temp_reset_pw}).status_code == 401
    # New password works cleanly with must_change_password == False
    r_login_final = client.post("/api/auth/login", json={"identifier": uname, "password": final_pw})
    assert r_login_final.status_code == 200
    assert r_login_final.json()["user"]["must_change_password"] is False
