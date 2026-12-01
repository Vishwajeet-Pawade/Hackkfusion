import os
import sys
from datetime import datetime
from typing import Optional, List
from fastapi import APIRouter, Depends, HTTPException, Query, Response, Request
from pydantic import BaseModel
from sqlalchemy.orm import Session
from sqlalchemy import desc

_backend_dir = os.path.dirname(os.path.abspath(__file__))
if _backend_dir not in sys.path:
    sys.path.insert(0, _backend_dir)

from database import get_db
from models import LiveGrievance, ComplaintStatusHistory, AuditLog
from receipt_generator import get_receipt_data, generate_complaint_receipt_pdf
from agents.audit_logger import AuditLogger

router = APIRouter(tags=["Complaint Timeline & Receipt"])


# ── Schemas ──────────────────────────────────────────────────────────────────
class TimelineEventOut(BaseModel):
    id: int
    grievance_id: str
    previous_status: Optional[str] = None
    new_status: str
    stage_name: str
    description: Optional[str] = None
    remarks: Optional[str] = None
    updated_by: Optional[str] = None
    updated_by_role: Optional[str] = None
    department_id: Optional[str] = None
    timestamp: str
    is_public: bool
    supporting_photo_url: Optional[str] = None

    class Config:
        from_attributes = True


class TimelineCreateRequest(BaseModel):
    new_status: Optional[str] = None
    stage_name: str
    description: str
    remarks: Optional[str] = None
    updated_by: str = "Duty Officer"
    updated_by_role: str = "OFFICER"
    is_public: bool = True
    supporting_photo_url: Optional[str] = None


# ── Helper ───────────────────────────────────────────────────────────────────
def ensure_baseline_timeline(db: Session, ticket: LiveGrievance):
    """If a ticket has zero status events, create baseline history."""
    existing = db.query(ComplaintStatusHistory).filter(
        ComplaintStatusHistory.grievance_id == ticket.grievance_id
    ).count()

    if existing == 0:
        t1 = ComplaintStatusHistory(
            grievance_id=ticket.grievance_id,
            previous_status=None,
            new_status="Submitted",
            stage_name="Complaint Registered",
            description=f"Complaint lodged for {ticket.category} in {ticket.broad_location_taluka}.",
            remarks="Registered under Maharashtra Right to Public Services Act (RTS), 2015.",
            updated_by=ticket.citizen_name or "Citizen",
            updated_by_role="CITIZEN",
            department_id=ticket.department_id,
            timestamp=ticket.submission_date or datetime.now().strftime("%Y-%m-%d %H:%M:%S"),
            is_public=True
        )
        db.add(t1)

        t2 = ComplaintStatusHistory(
            grievance_id=ticket.grievance_id,
            previous_status="Submitted",
            new_status=ticket.status,
            stage_name="Department Triage & Allocation",
            description=f"Routed to department {ticket.department_id} for redressal.",
            remarks=f"Statutory resolution target: {ticket.sla_due_date or 'Standard SLA'}.",
            updated_by="AI Governance Engine",
            updated_by_role="AI_SYSTEM",
            department_id=ticket.department_id,
            timestamp=ticket.submission_date or datetime.now().strftime("%Y-%m-%d %H:%M:%S"),
            is_public=True
        )
        db.add(t2)
        db.commit()


# ── Timeline Endpoints ────────────────────────────────────────────────────────
@router.get("/api/complaints/{grievance_id}/timeline", response_model=List[TimelineEventOut])
@router.get("/api/grievances/{grievance_id}/timeline", response_model=List[TimelineEventOut])
def get_complaint_timeline(
    grievance_id: str,
    role: str = Query("citizen", description="Role requesting timeline: 'citizen' or 'officer'"),
    db: Session = Depends(get_db)
):
    """
    Returns the complete chronological lifecycle timeline for a complaint.
    Role-based privacy filtering:
    - Citizens see public events (internal officer remarks hidden)
    - Officers see all events with complete remarks
    """
    ticket = db.query(LiveGrievance).filter(LiveGrievance.grievance_id == grievance_id).first()
    if not ticket:
        raise HTTPException(status_code=404, detail=f"Grievance {grievance_id} not found")

    ensure_baseline_timeline(db, ticket)

    query = db.query(ComplaintStatusHistory).filter(
        ComplaintStatusHistory.grievance_id == grievance_id
    )

    is_officer = (role.lower() == "officer")
    if not is_officer:
        query = query.filter(ComplaintStatusHistory.is_public == True)

    events = query.order_by(ComplaintStatusHistory.timestamp.asc(), ComplaintStatusHistory.id.asc()).all()

    # Format result and sanitize internal notes for citizens
    results = []
    for ev in events:
        remarks = ev.remarks
        if not is_officer and not ev.is_public:
            remarks = "Internal administrative progress recorded."
        results.append(
            TimelineEventOut(
                id=ev.id,
                grievance_id=ev.grievance_id,
                previous_status=ev.previous_status,
                new_status=ev.new_status,
                stage_name=ev.stage_name,
                description=ev.description,
                remarks=remarks,
                updated_by=ev.updated_by,
                updated_by_role=ev.updated_by_role,
                department_id=ev.department_id,
                timestamp=ev.timestamp,
                is_public=ev.is_public,
                supporting_photo_url=getattr(ev, "supporting_photo_url", None)
            )
        )
    return results


@router.post("/api/complaints/{grievance_id}/timeline", response_model=TimelineEventOut)
@router.post("/api/grievances/{grievance_id}/timeline", response_model=TimelineEventOut)
def append_timeline_event(
    grievance_id: str,
    payload: TimelineCreateRequest,
    db: Session = Depends(get_db)
):
    """
    Appends a new milestone or action to the complaint timeline.
    Also updates the LiveGrievance status if new_status is provided.
    """
    ticket = db.query(LiveGrievance).filter(LiveGrievance.grievance_id == grievance_id).first()
    if not ticket:
        raise HTTPException(status_code=404, detail=f"Grievance {grievance_id} not found")

    now_str = datetime.now().strftime("%Y-%m-%d %H:%M:%S")
    prev_status = ticket.status

    if payload.new_status:
        ticket.status = payload.new_status
        if payload.new_status.lower() == "resolved":
            ticket.resolution_date = now_str
            ticket.resolution_text = payload.description
            ticket.resolution_actor = payload.updated_by_role

    ev = ComplaintStatusHistory(
        grievance_id=grievance_id,
        previous_status=prev_status,
        new_status=payload.new_status or prev_status,
        stage_name=payload.stage_name,
        description=payload.description,
        remarks=payload.remarks,
        updated_by=payload.updated_by,
        updated_by_role=payload.updated_by_role.upper(),
        department_id=ticket.department_id,
        timestamp=now_str,
        is_public=payload.is_public
    )
    db.add(ev)
    db.commit()
    db.refresh(ev)

    AuditLogger.log(
        db=db,
        actor=payload.updated_by_role.upper(),
        grievance_id=grievance_id,
        tool_action="TIMELINE_MILESTONE_LOGGED",
        policy_rule="COMPLAINT_LIFECYCLE_TRACKING",
        reasoning=f"Milestone '{payload.stage_name}' logged by {payload.updated_by} ({payload.updated_by_role}). Status: {ticket.status}.",
        confidence=1.0
    )

    return ev


# ── Receipt Endpoints ─────────────────────────────────────────────────────────
@router.get("/api/complaints/{grievance_id}/receipt")
@router.get("/api/grievances/{grievance_id}/receipt")
def get_complaint_receipt(
    grievance_id: str,
    request: Request,
    db: Session = Depends(get_db)
):
    """
    Returns official RTS Act 2015 receipt JSON with embedded vector QR code data URL.
    """
    base_url = str(request.base_url).rstrip("/")
    try:
        data = get_receipt_data(db, grievance_id, base_url=base_url)
        return data
    except ValueError as e:
        raise HTTPException(status_code=404, detail=str(e))
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Receipt generation error: {str(e)}")


@router.get("/api/complaints/{grievance_id}/receipt/pdf")
@router.get("/api/grievances/{grievance_id}/receipt/pdf")
def download_complaint_receipt_pdf(
    grievance_id: str,
    request: Request,
    db: Session = Depends(get_db)
):
    """
    Generates and downloads a formal A4 PDF acknowledgment receipt with embedded QR code.
    """
    base_url = str(request.base_url).rstrip("/")
    try:
        pdf_bytes = generate_complaint_receipt_pdf(db, grievance_id, base_url=base_url)
        filename = f"RTS_Acknowledgment_{grievance_id}.pdf"
        return Response(
            content=pdf_bytes,
            media_type="application/pdf",
            headers={
                "Content-Disposition": f"attachment; filename={filename}",
                "Access-Control-Expose-Headers": "Content-Disposition"
            }
        )
    except ValueError as e:
        raise HTTPException(status_code=404, detail=str(e))
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"PDF receipt generation error: {str(e)}")
