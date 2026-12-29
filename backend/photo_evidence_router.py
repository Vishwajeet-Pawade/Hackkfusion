"""FastAPI routes for E4 photo evidence verification."""

from typing import Optional
from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel
from sqlalchemy.orm import Session

from database import get_db
from photo_evidence import list_admin_officer_complaints, list_photo_evidence, verify_and_record_photo

router = APIRouter(prefix="/api", tags=["Photo Evidence (E4)"])


@router.get("/admin/officer-complaints")
def api_admin_officer_complaints(db: Session = Depends(get_db)):
    items = list_admin_officer_complaints(db)
    return {"count": len(items), "complaints": items}


class PhotoVerifyIn(BaseModel):
    image_b64: str
    role: str = "after"
    exif_lat: Optional[float] = None
    exif_lon: Optional[float] = None
    exif_time: Optional[str] = None
    expected_lat: Optional[float] = None
    expected_lon: Optional[float] = None
    submitted_at: Optional[str] = None


@router.post("/grievances/{grievance_id}/photo-evidence/verify")
def api_verify_photo(grievance_id: str, body: PhotoVerifyIn, db: Session = Depends(get_db)):
    try:
        return verify_and_record_photo(
            db,
            grievance_id=grievance_id,
            image_b64=body.image_b64,
            role=body.role,
            exif_lat=body.exif_lat,
            exif_lon=body.exif_lon,
            exif_time=body.exif_time,
            expected_lat=body.expected_lat,
            expected_lon=body.expected_lon,
            submitted_at=body.submitted_at,
        )
    except Exception as e:
        raise HTTPException(status_code=400, detail=f"Invalid image payload: {e}")


@router.get("/grievances/{grievance_id}/photo-evidence")
def api_list_photo_evidence(grievance_id: str, db: Session = Depends(get_db)):
    return {"grievance_id": grievance_id, "records": list_photo_evidence(db, grievance_id)}


class FieldWorkerPhotoReqIn(BaseModel):
    field_worker_id: str
    dept_id: str
    requested_by_officer_id: str
    instruction: str = "Please visit the site and upload a live after-fix photo."


class FieldWorkerUploadIn(BaseModel):
    image_b64: str
    exif_lat: Optional[float] = None
    exif_lon: Optional[float] = None
    exif_time: Optional[str] = None
    expected_lat: Optional[float] = None
    expected_lon: Optional[float] = None
    submitted_at: Optional[str] = None


class OfficerVerifyPhotoIn(BaseModel):
    approve: bool
    note: str = ""


@router.get("/departments/{dept_id}/field-workers")
def api_list_dept_field_workers(dept_id: str, db: Session = Depends(get_db)):
    from models import User
    rows = db.query(User).filter(User.role == "field_worker", User.department_id == dept_id).all()
    return {
        "department_id": dept_id,
        "field_workers": [
            {"user_id": u.user_id, "username": u.username, "name": u.name, "department_id": u.department_id}
            for u in rows
        ],
    }


@router.post("/grievances/{grievance_id}/field-worker-photo-request")
def api_create_fw_photo_request(grievance_id: str, body: FieldWorkerPhotoReqIn, db: Session = Depends(get_db)):
    from datetime import datetime
    from sqlalchemy import text
    from photo_evidence import ensure_photo_evidence_table
    ensure_photo_evidence_table(db)
    now_str = datetime.now().strftime("%Y-%m-%d %H:%M:%S")
    res = db.execute(
        text(
            """
            INSERT INTO field_worker_photo_requests
              (grievance_id, dept_id, requested_by_officer_id, field_worker_id, instruction, status, created_at, updated_at)
            VALUES (:g, :d, :o, :fw, :i, 'REQUESTED', :c, :c)
            """
        ),
        {"g": grievance_id, "d": body.dept_id, "o": body.requested_by_officer_id, "fw": body.field_worker_id, "i": body.instruction, "c": now_str},
    )
    db.commit()
    return {"id": res.lastrowid, "grievance_id": grievance_id, "field_worker_id": body.field_worker_id, "status": "REQUESTED"}


@router.get("/field-worker/{field_worker_id}/photo-requests")
def api_list_fw_photo_requests(field_worker_id: str, db: Session = Depends(get_db)):
    import json
    from sqlalchemy import text
    from photo_evidence import ensure_photo_evidence_table
    ensure_photo_evidence_table(db)
    rows = db.execute(
        text(
            """
            SELECT id, grievance_id, dept_id, requested_by_officer_id, field_worker_id, instruction, verdict, reasons_json, status, created_at, updated_at
            FROM field_worker_photo_requests
            WHERE field_worker_id = :fw
            ORDER BY id DESC
            """
        ),
        {"fw": field_worker_id},
    ).fetchall()
    return {
        "field_worker_id": field_worker_id,
        "requests": [
            {
                "id": r[0],
                "grievance_id": r[1],
                "dept_id": r[2],
                "requested_by_officer_id": r[3],
                "field_worker_id": r[4],
                "instruction": r[5],
                "verdict": r[6],
                "reasons": json.loads(r[7] or "[]"),
                "status": r[8],
                "created_at": r[9],
                "updated_at": r[10],
            }
            for r in rows
        ],
    }


@router.post("/field-worker/photo-requests/{req_id}/upload")
def api_fw_upload_photo(req_id: int, body: FieldWorkerUploadIn, db: Session = Depends(get_db)):
    import json
    from datetime import datetime
    from sqlalchemy import text
    from photo_evidence import ensure_photo_evidence_table, record_officer_photo_warning
    ensure_photo_evidence_table(db)
    row = db.execute(
        text("SELECT grievance_id, field_worker_id FROM field_worker_photo_requests WHERE id = :id"),
        {"id": req_id},
    ).fetchone()
    if not row:
        raise HTTPException(status_code=404, detail="Photo request not found")
    gid, fw_id = row[0], row[1]
    pe = verify_and_record_photo(
        db,
        grievance_id=gid,
        image_b64=body.image_b64,
        role="after",
        exif_lat=body.exif_lat,
        exif_lon=body.exif_lon,
        exif_time=body.exif_time,
        expected_lat=body.expected_lat,
        expected_lon=body.expected_lon,
        submitted_at=body.submitted_at,
    )
    warning = None
    if pe["verdict"] != "MATCHED":
        warning = record_officer_photo_warning(db, fw_id, gid, pe["verdict"], pe["reasons"])
    now_str = datetime.now().strftime("%Y-%m-%d %H:%M:%S")
    db.execute(
        text(
            """
            UPDATE field_worker_photo_requests
            SET photo_b64 = :p, verdict = :v, reasons_json = :r, status = 'UPLOADED', updated_at = :u
            WHERE id = :id
            """
        ),
        {"p": body.image_b64, "v": pe["verdict"], "r": json.dumps(pe["reasons"]), "u": now_str, "id": req_id},
    )
    db.commit()
    return {"request_id": req_id, "grievance_id": gid, "evidence": pe, "warning": warning, "status": "UPLOADED"}


@router.post("/field-worker/photo-requests/{req_id}/verify")
def api_officer_verify_fw_photo(req_id: int, body: OfficerVerifyPhotoIn, db: Session = Depends(get_db)):
    from datetime import datetime
    from sqlalchemy import text
    from photo_evidence import ensure_photo_evidence_table
    ensure_photo_evidence_table(db)
    new_status = "VERIFIED" if body.approve else "REJECTED"
    now_str = datetime.now().strftime("%Y-%m-%d %H:%M:%S")
    res = db.execute(
        text("UPDATE field_worker_photo_requests SET status = :s, updated_at = :u WHERE id = :id"),
        {"s": new_status, "u": now_str, "id": req_id},
    )
    db.commit()
    if res.rowcount == 0:
        raise HTTPException(status_code=404, detail="Photo request not found")
    return {"request_id": req_id, "status": new_status, "note": body.note}
