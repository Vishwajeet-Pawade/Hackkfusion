import base64
import io
import pytest
from fastapi.testclient import TestClient
from PIL import Image

import main as app_main


@pytest.fixture
def client():
    return TestClient(app_main.app)


def _sample_png_data_url() -> str:
    img = Image.new("RGB", (32, 32), color=(24, 120, 96))
    buf = io.BytesIO()
    img.save(buf, format="PNG")
    b64 = base64.b64encode(buf.getvalue()).decode("ascii")
    return f"data:image/png;base64,{b64}"


def test_field_worker_photo_officer_preview_and_send_to_citizen(client, db_session):
    admin_login = client.post(
        "/api/auth/login",
        json={"identifier": app_main.os.getenv("ADMIN_USERNAME", "admin"), "password": "admin123"},
    )
    assert admin_login.status_code == 200
    adm_headers = {"Authorization": f"Bearer {admin_login.json()['token']}"}

    off_res = client.post(
        "/api/admin/officers",
        json={
            "name": "Photo Flow Officer",
            "role": "officer",
            "department_id": "D001",
            "temporary_password": "OfficerPass123",
            "force_password_change": False,
        },
        headers=adm_headers,
    )
    assert off_res.status_code == 201
    off_id = off_res.json()["user_id"]
    off_login = client.post(
        "/api/auth/login",
        json={"identifier": off_res.json()["username"], "password": "OfficerPass123"},
    )
    assert off_login.status_code == 200
    off_headers = {"Authorization": f"Bearer {off_login.json()['token']}"}

    fw_res = client.post(
        "/api/admin/officers",
        json={
            "name": "Photo Flow Worker",
            "role": "field_worker",
            "department_id": "D001",
            "temporary_password": "WorkerPass123",
            "force_password_change": False,
        },
        headers=adm_headers,
    )
    assert fw_res.status_code == 201
    fw_id = fw_res.json()["user_id"]

    c_res = client.post(
        "/api/auth/signup",
        json={"name": "Photo Flow Citizen", "phone": "9890066611", "password": "Password123"},
    )
    assert c_res.status_code == 201
    cit_headers = {"Authorization": f"Bearer {c_res.json()['token']}"}

    g_res = client.post(
        "/api/grievances",
        json={
            "complaint_text": "Pothole repair required near ITI Nanded road.",
            "category_id": "C001",
            "broad_location_taluka": "Nanded",
            "broad_location_locality": "ITI",
        },
        headers=cit_headers,
    )
    assert g_res.status_code == 201
    gid = g_res.json()["grievance_id"]

    # 1. Officer creates photo request for Field Worker
    req_res = client.post(
        f"/api/grievances/{gid}/field-worker-photo-request",
        json={
            "dept_id": "D001",
            "requested_by_officer_id": off_id,
            "field_worker_id": fw_id,
            "instruction": "Upload repaired road photo.",
        },
        headers=off_headers,
    )
    assert req_res.status_code == 200, req_res.text
    req_id = req_res.json()["id"]

    # 2. Field Worker uploads after-fix photo
    sample_b64 = _sample_png_data_url()
    up_res = client.post(
        f"/api/field-worker/photo-requests/{req_id}/upload",
        json={"image_b64": sample_b64},
    )
    assert up_res.status_code == 200, up_res.text
    assert up_res.json()["status"] == "UPLOADED"

    # 3. Officer views the uploaded photo
    list_res = client.get(f"/api/grievances/{gid}/field-worker-photo-requests", headers=off_headers)
    assert list_res.status_code == 200, list_res.text
    reqs = list_res.json()["requests"]
    assert len(reqs) == 1
    assert reqs[0]["photo_b64"] == sample_b64
    assert reqs[0]["status"] == "UPLOADED"

    # 4. Before officer approves, citizen does NOT see unverified photo
    pre_cit = client.get(f"/api/grievances/{gid}/resolution-photo", headers=cit_headers)
    assert pre_cit.status_code == 200
    assert pre_cit.json()["photo_b64"] is None

    # 5. Officer approves and shares with citizen
    ver_res = client.post(
        f"/api/field-worker/photo-requests/{req_id}/verify",
        json={"approve": True, "note": "Verified and shared with citizen."},
        headers=off_headers,
    )
    assert ver_res.status_code == 200, ver_res.text
    assert ver_res.json()["status"] == "VERIFIED"
    assert ver_res.json()["shared_with_citizen"] is True

    # 6. Citizen now sees the verified after-fix photo
    post_cit = client.get(f"/api/grievances/{gid}/resolution-photo", headers=cit_headers)
    assert post_cit.status_code == 200, post_cit.text
    assert post_cit.json()["photo_b64"] == sample_b64
    assert post_cit.json()["source"] == "FIELD_WORKER_VERIFIED"
