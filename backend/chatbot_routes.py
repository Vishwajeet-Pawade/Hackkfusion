import os
import sys
import json
import uuid
from datetime import datetime
from typing import Optional, List, Dict, Any
from fastapi import APIRouter, Depends, HTTPException, Body
from pydantic import BaseModel, Field
from sqlalchemy.orm import Session

_backend_dir = os.path.dirname(os.path.abspath(__file__))
if _backend_dir not in sys.path:
    sys.path.insert(0, _backend_dir)

from database import get_db
from models import LiveGrievance, Category, Department, ChatSession, ComplaintStatusHistory, AuditLog
from agents.chatbot_agent import ChatbotAgent
from agents.sla_predictor import SLAPredictor
from agents.policy_gate_agent import PolicyGateAgent
from agents.audit_logger import AuditLogger

router = APIRouter(prefix="/api/chatbot", tags=["AI Citizen Chatbot"])
chatbot_agent = ChatbotAgent()
sla_predictor = SLAPredictor()
policy_agent = PolicyGateAgent()

# ── Schemas ──────────────────────────────────────────────────────────────────
class ChatMessageRequest(BaseModel):
    session_id: Optional[str] = None
    message: str
    language: Optional[str] = "mr" # mr | hi | en
    citizen_name: Optional[str] = None
    citizen_contact: Optional[str] = None
    citizen_taluka: Optional[str] = None
    citizen_district: Optional[str] = "Nanded"

class ChatConfirmRequest(BaseModel):
    session_id: str
    category_id: Optional[str] = "C001"
    problem_type: Optional[str] = "Civic Grievance"
    description: str
    original_text: Optional[str] = None
    taluka: Optional[str] = "Nanded"
    locality: Optional[str] = "District Area"
    landmark: Optional[str] = None
    priority: Optional[str] = "MEDIUM"
    citizen_name: Optional[str] = "Sunil Ramesh Deshmukh"
    citizen_contact: Optional[str] = "9823012345"
    photo_url: Optional[str] = None
    gps_latitude: Optional[float] = None
    gps_longitude: Optional[float] = None
    gps_address: Optional[str] = None
    incident_group_id: Optional[str] = None

# ── Endpoints ────────────────────────────────────────────────────────────────

@router.post("/message")
def chat_message(
    payload: ChatMessageRequest,
    db: Session = Depends(get_db)
):
    """
    Multilingual AI Citizen Chatbot message turn:
    Accepts informal/mixed messages in Marathi, Hindi, or English.
    Intelligently extracts complaint facts and asks only for missing details.
    """
    sid = payload.session_id or f"CHAT-{uuid.uuid4().hex[:10].upper()}"
    citizen_profile = {
        "name": payload.citizen_name,
        "contact": payload.citizen_contact,
        "taluka": payload.citizen_taluka,
        "district": payload.citizen_district
    }

    try:
        turn_result = chatbot_agent.process_turn(
            session_id=sid,
            user_message=payload.message,
            language=payload.language or "mr",
            db=db,
            citizen_profile=citizen_profile
        )
        return turn_result
    except Exception as e:
        print(f"[ChatbotRoute] Turn error: {e}")
        raise HTTPException(status_code=500, detail=f"Chat processing error: {str(e)}")


@router.get("/session/{session_id}")
def get_chat_session(
    session_id: str,
    db: Session = Depends(get_db)
):
    """Retrieves conversation history and accumulated state for a session."""
    session = db.query(ChatSession).filter(ChatSession.session_id == session_id).first()
    if not session:
        raise HTTPException(status_code=404, detail="Chat session not found")

    try:
        collected = json.loads(session.collected_data_json or "{}")
        messages = json.loads(session.messages_json or "[]")
    except Exception:
        collected = {}
        messages = []

    return {
        "session_id": session.session_id,
        "language": session.language,
        "is_submitted": session.is_submitted,
        "grievance_id": session.grievance_id,
        "state": collected,
        "messages": messages,
        "created_at": session.created_at,
        "updated_at": session.updated_at
    }


@router.post("/confirm")
def confirm_complaint(
    payload: ChatConfirmRequest,
    db: Session = Depends(get_db)
):
    """
    Explicit Citizen Confirmation & Submission:
    Takes the reviewed chatbot draft, runs policy gates, registers the real LiveGrievance record,
    creates the initial timeline history, and returns receipt data with tracking link.
    """
    now_str = datetime.now().strftime("%Y-%m-%d %H:%M:%S")

    # 1. Generate real grievance ID (GRV-LIVE-XXXX)
    count = db.query(LiveGrievance).count() + 1
    new_id = f"GRV-LIVE-{count:04d}"

    # 2. Category & Department lookup
    cid = payload.category_id or "C001"
    cat_obj = db.query(Category).filter(Category.category_id == cid).first()
    cat_name = cat_obj.category if cat_obj else "General"
    subcat_name = cat_obj.subcategory if cat_obj else "General Grievance"
    default_dept = cat_obj.responsible_department_id if cat_obj else "D001"
    sla_days = cat_obj.sla_days if cat_obj else 7

    taluka = (payload.taluka or "Nanded").strip()
    locality = (payload.locality or "District Area").strip()
    district = "Nanded"

    # 3. Policy Gate Evaluation
    policy_res = policy_agent.evaluate(
        category_id=cid,
        ai_confidence=0.96,
        complaint_text=payload.original_text or payload.description,
        citizen_name=payload.citizen_name,
        citizen_contact=payload.citizen_contact,
        db=db
    )

    policy_status = policy_res["policy_gate_status"]
    policy_reason = policy_res["policy_gate_reason"]
    sensitive = policy_res["sensitive"]
    identity_hiding = policy_res["identity_hiding"]
    dept_id = policy_res["department_id"] or default_dept

    # 4. Status determination
    if policy_status == "AUTO_RESOLVED":
        initial_status = "Resolved"
        res_text = f"Auto-resolved under policy {cid}."
        actor = "AI_SYSTEM"
    elif policy_status == "AUTO_ROUTED":
        initial_status = "Assigned"
        res_text = None
        actor = "AI_SYSTEM"
    else:
        initial_status = "Pending Review"
        res_text = None
        actor = "AI_SYSTEM"

    # SLA Prediction
    sla_calc = sla_predictor.calculate_sla(now_str, sla_days)

    # Resolve GPS Coordinates (ensuring distinct dispersion if missing)
    final_lat = payload.gps_latitude
    final_lng = payload.gps_longitude
    final_addr = payload.gps_address

    TALUKA_CENTERS = {
        "nanded": (19.1383, 77.3210), "mukhed": (18.7042, 77.3692),
        "degloor": (18.5524, 77.5812), "biloli": (18.7738, 77.7335),
        "kandhar": (18.8953, 77.1952), "bhokar": (19.2248, 77.6717),
        "loha": (18.9482, 77.1172), "hadgaon": (19.4932, 77.6625),
        "kinwat": (19.6342, 78.2045), "mudkhed": (19.1672, 77.5186),
        "ardhapur": (19.2618, 77.4125), "dharmabad": (18.9056, 77.8519),
        "himayatnagar": (19.3412, 77.8923), "naigaon": (18.8514, 77.5312),
        "umri": (19.0521, 77.7015), "mahur": (19.8324, 77.9126)
    }

    if not final_lat or not final_lng:
        base_c = TALUKA_CENTERS.get(taluka.lower().strip(), (19.1383, 77.3210))
        offset_lat = ((count * 13) % 19 - 9) * 0.0016
        offset_lng = ((count * 17) % 19 - 9) * 0.0016
        final_lat = round(base_c[0] + offset_lat, 6)
        final_lng = round(base_c[1] + offset_lng, 6)
        if not final_addr:
            final_addr = f"{locality}, {taluka} Taluka, Nanded District, Maharashtra"

    # 5. Create LiveGrievance record
    live_ticket = LiveGrievance(
        grievance_id=new_id,
        complaint_text=policy_res["masked_text"] or payload.original_text or payload.description,
        category_id=cid,
        category=cat_name,
        subcategory=subcat_name,
        department_id=dept_id,
        district=district,
        broad_location_taluka=taluka,
        broad_location_locality=locality,
        photo_url=payload.photo_url,
        gps_latitude=final_lat,
        gps_longitude=final_lng,
        gps_address=final_addr,
        submission_date=now_str,
        resolution_date=now_str if initial_status == "Resolved" else None,
        status=initial_status,
        resolution_text=res_text,
        citizen_feedback="Not yet provided",
        priority=payload.priority or "MEDIUM",
        sla_days=sla_days,
        sensitive=sensitive,
        identity_hiding=identity_hiding,
        resolution_actor=actor,
        ai_auto_closed=(initial_status == "Resolved"),
        data_origin="AI_CHATBOT",
        citizen_name=policy_res["masked_name"] or payload.citizen_name or "Sunil Ramesh Deshmukh",
        citizen_contact=policy_res["masked_contact"] or payload.citizen_contact or "9823012345",
        ai_summary=payload.description[:250],
        sentiment="Neutral" if not sensitive else "High Concern",
        ai_confidence=0.96,
        policy_gate_status=policy_status,
        policy_gate_reason=policy_reason,
        incident_group_id=payload.incident_group_id,
        sla_due_date=sla_calc["sla_due_date"],
        sla_breach_risk=sla_calc["sla_breach_risk"],
        dispute_count=0
    )
    db.add(live_ticket)
    db.flush()

    # 6. Record Initial Timeline Events in ComplaintStatusHistory
    # Event 1: Registration
    t1 = ComplaintStatusHistory(
        grievance_id=new_id,
        previous_status=None,
        new_status="Submitted",
        stage_name="Complaint Registered",
        description=f"Complaint registered via Multilingual AI Chatbot in {taluka}.",
        remarks=f"Citizen affirmed complaint details under Maharashtra RTS Act 2015. Problem: {payload.problem_type}.",
        updated_by=live_ticket.citizen_name or "Citizen",
        updated_by_role="CITIZEN",
        department_id=dept_id,
        timestamp=now_str,
        is_public=True
    )
    db.add(t1)

    # Event 2: Department Assignment & Triage
    t2 = ComplaintStatusHistory(
        grievance_id=new_id,
        previous_status="Submitted",
        new_status=initial_status,
        stage_name="Department Assigned" if initial_status == "Assigned" else "Triage & Review",
        description=f"Assigned to {dept_id} ({cat_name}) for field inspection and statutory redressal.",
        remarks=f"Policy decision: {policy_status}. Statutory SLA deadline: {sla_calc['sla_due_date']}.",
        updated_by="AI Governance Engine",
        updated_by_role="AI_SYSTEM",
        department_id=dept_id,
        timestamp=now_str,
        is_public=True
    )
    db.add(t2)

    # 7. Update ChatSession as submitted
    chat_sess = db.query(ChatSession).filter(ChatSession.session_id == payload.session_id).first()
    if chat_sess:
        chat_sess.is_submitted = True
        chat_sess.grievance_id = new_id
        chat_sess.updated_at = now_str

    # 8. Log Audit
    AuditLogger.log(
        db=db,
        actor="AI_CHATBOT",
        grievance_id=new_id,
        tool_action="CHATBOT_COMPLAINT_REGISTRATION",
        policy_rule="CITIZEN_CONFIRMED_SUBMISSION",
        reasoning=f"Chatbot session {payload.session_id} officially confirmed and registered as {new_id}.",
        confidence=0.98
    )

    db.commit()
    db.refresh(live_ticket)

    # 9. Return Receipt Payload
    dept_obj = db.query(Department).filter(Department.department_id == dept_id).first()
    dept_name = dept_obj.department_name if dept_obj else "Public Works Department"

    receipt_data = {
        "portal_name": "Government of Maharashtra · Public Grievance Redressal System",
        "act_name": "Maharashtra Right to Public Services Act (RTS), 2015",
        "grievance_id": new_id,
        "submission_date": now_str,
        "citizen_name": live_ticket.citizen_name,
        "citizen_contact": live_ticket.citizen_contact,
        "category": cat_name,
        "problem_type": payload.problem_type,
        "description": payload.description,
        "location": f"{locality}, {taluka} Taluka, Nanded District",
        "taluka": taluka,
        "locality": locality,
        "landmark": payload.landmark or "Near public road",
        "department": dept_name,
        "department_id": dept_id,
        "priority": live_ticket.priority,
        "sla_days": sla_days,
        "sla_due_date": sla_calc["sla_due_date"],
        "status": initial_status,
        "tracking_url": f"/track/{new_id}"
    }

    return {
        "status": "SUCCESS",
        "grievance_id": new_id,
        "message": f"Your complaint has been officially registered with ID {new_id}.",
        "receipt": receipt_data,
        "ticket": {
            "grievance_id": live_ticket.grievance_id,
            "status": live_ticket.status,
            "category": live_ticket.category,
            "taluka": live_ticket.broad_location_taluka,
            "submission_date": live_ticket.submission_date,
            "sla_due_date": live_ticket.sla_due_date,
            "sla_breach_risk": live_ticket.sla_breach_risk
        }
    }
