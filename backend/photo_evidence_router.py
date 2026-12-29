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
