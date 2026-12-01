import os
import re
import json
import uuid
import base64
import hashlib
from datetime import datetime, timedelta
from contextlib import asynccontextmanager
from typing import List, Optional

from fastapi import FastAPI, Depends, HTTPException, Query, BackgroundTasks, status
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from sqlalchemy.orm import Session
from sqlalchemy import desc

from database import engine, Base, get_db, SessionLocal
from models import Category, Department, GrievanceHistory, LiveGrievance, AuditLog, Reminder
from schemas import (
    CategoryBase, DepartmentBase, GrievanceCreate, GrievanceOut,
    AssignRequest, StatusUpdateRequest, ConfirmGroupRequest,
    WorkOrderRequest, AuditLogOut, IntakeRequest, IntakeResponse
)
from ingestion import ingest_csv_data
from agents import (
    IntakeAgent, RAGDuplicateAgent, PolicyGateAgent,
    SLAPredictor, AuditLogger
)
from agents.priority_scorer import PriorityScorer, compute_priority
from agents.sensitivity_guard import assess_sensitivity

# Initialize AI Agents
intake_agent = IntakeAgent()
rag_agent = RAGDuplicateAgent()
policy_agent = PolicyGateAgent()
sla_predictor = SLAPredictor()
priority_scorer = PriorityScorer()

_PRIORITY_LADDER = ["LOW", "MEDIUM", "HIGH", "CRITICAL"]


def _hash_contact(contact: Optional[str]) -> Optional[str]:
    raw = (contact or "").strip()
    if not raw:
        return None
    digits = re.sub(r"\D", "", raw)
    norm = digits if len(digits) >= 6 else raw.lower()
    return hashlib.sha256(norm.encode("utf-8")).hexdigest()


def _bump_priority_one_level(current: Optional[str]) -> str:
    cur = (current or "MEDIUM").strip().upper()
    if cur in _PRIORITY_LADDER:
        idx = _PRIORITY_LADDER.index(cur)
        return _PRIORITY_LADDER[min(len(_PRIORITY_LADDER) - 1, idx + 1)]
    return "HIGH"


def _parse_dt(dt_str: Optional[str]) -> Optional[datetime]:
    if not dt_str:
        return None
    for fmt in ("%Y-%m-%d %H:%M:%S", "%Y-%m-%d", "%Y-%m-%dT%H:%M:%S"):
        try:
            return datetime.strptime(str(dt_str).split(".")[0], fmt)
        except ValueError:
            pass
    return None


def _is_sla_passed(sla_due_date_str: Optional[str]) -> bool:
    if os.getenv("DEMO_ALLOW_PAST_SLA", "false").strip().lower() in ("1", "true", "yes", "on"):
        return True
    due_dt = _parse_dt(sla_due_date_str)
    if not due_dt:
        return False
    return datetime.now() > due_dt


def _notify_supervisor_five_stars(db: Session, ticket: LiveGrievance) -> None:
    try:
        from agents.action_agent import ActionAgent
        action_agent = ActionAgent()
        action_agent.ensure_tables()
        dept_obj = db.query(Department).filter(Department.department_id == ticket.department_id).first()
        cat_obj = db.query(Category).filter(Category.category_id == ticket.category_id).first()
        assignee = (cat_obj.default_assignee if cat_obj and cat_obj.default_assignee else "Department Supervisor")
        action_agent.send_status_notifications(
            db, ticket, dept_obj, assignee=assignee, event_type="SLA_ESCALATION", language=ticket.original_language or "en"
        )
    except Exception as e:
        print(f"[SupervisorEscalation] Note for {ticket.grievance_id}: {e}")


def _auto_close_expired_confirmations(db: Session) -> None:
    pending = (
        db.query(LiveGrievance)
        .filter(
            LiveGrievance.status.in_(["Resolved - awaiting citizen confirmation", "Proposed Resolved"]),
            LiveGrievance.awaiting_confirmation_since.isnot(None),
        )
        .all()
    )
    now = datetime.now()
    now_str = now.strftime("%Y-%m-%d %H:%M:%S")
    changed = False
    for t in pending:
        awaiting_dt = _parse_dt(t.awaiting_confirmation_since)
        if awaiting_dt and (now - awaiting_dt).total_seconds() >= 72 * 3600:
            t.status = "Resolved"
            t.resolution_date = now_str
            t.awaiting_confirmation_since = None
            if not t.citizen_feedback or t.citizen_feedback == "Not yet provided":
                t.citizen_feedback = "Auto-closed after 72h with no citizen objection"
            changed = True
            AuditLogger.log(
                db=db,
                actor="AI_SYSTEM",
                grievance_id=t.grievance_id,
                tool_action="AUTO_CLOSE_72H_TIMEOUT",
                policy_rule="CITIZEN_CONFIRMATION_72H_EXPIRY",
                reasoning="Ticket automatically closed after 72 hours awaiting citizen confirmation with no dispute.",
                confidence=1.0
            )
    if changed:
        db.commit()

@asynccontextmanager
async def lifespan(app: FastAPI):
    # Startup: create tables, ingest CSV data dynamically, index RAG
    print("[Startup] Initializing SQLite database tables...")
    Base.metadata.create_all(bind=engine)
    
    db = SessionLocal()
    try:
        print("[Startup] Dynamically ingesting CSVs from /data...")
        ingest_csv_data(db, force_reload=False)
        print("[Startup] Indexing RAG ChromaDB collection...")
        rag_agent.index_history_if_needed(db, max_records=800)
    finally:
        db.close()
    yield
    print("[Shutdown] Application stopping...")

app = FastAPI(
    title="District Grievance AI Portal",
    version="4.0.0",
    description="Standalone District Grievance AI system with dynamic CSV ingestion, multi-agent pipeline, and full auditability.",
    lifespan=lifespan
)

# Enable CORS
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# -------------------------------------------------------------
# REST Endpoints
# -------------------------------------------------------------

@app.get("/api/categories", response_model=List[CategoryBase])
def get_categories(db: Session = Depends(get_db)):
    """Dynamically returns all categories from SQLite (never hardcoded)."""
    return db.query(Category).all()

@app.get("/api/departments", response_model=List[DepartmentBase])
def get_departments(db: Session = Depends(get_db)):
    """Dynamically returns all departments from SQLite (never hardcoded)."""
    return db.query(Department).all()

@app.get("/api/grievances/history")
def get_grievance_history(
    limit: int = Query(50, ge=1, le=500),
    offset: int = Query(0, ge=0),
    taluka: Optional[str] = None,
    category_id: Optional[str] = None,
    status: Optional[str] = None,
    db: Session = Depends(get_db)
):
    """Retrieves historical grievances from mock_grievance_history table."""
    query = db.query(GrievanceHistory)
    if taluka:
        query = query.filter(GrievanceHistory.broad_location_taluka.ilike(f"%{taluka}%"))
    if category_id:
        query = query.filter(GrievanceHistory.category_id == category_id)
    if status:
        query = query.filter(GrievanceHistory.status.ilike(status))
    
    total = query.count()
    items = query.order_by(GrievanceHistory.submission_date.desc()).offset(offset).limit(limit).all()
    return {
        "total": total,
        "limit": limit,
        "offset": offset,
        "items": items
    }

@app.get("/api/grievances", response_model=List[GrievanceOut])
def get_live_grievances(
    status: Optional[str] = None,
    taluka: Optional[str] = None,
    district: Optional[str] = None,
    location: Optional[str] = None,
    policy_status: Optional[str] = None,
    db: Session = Depends(get_db)
):
    """Retrieves all live grievances submitted through the portal."""
    _auto_close_expired_confirmations(db)
    query = db.query(LiveGrievance)
    if status:
        query = query.filter(LiveGrievance.status.ilike(status))
    if taluka:
        query = query.filter(LiveGrievance.broad_location_taluka.ilike(f"%{taluka}%"))
    if district:
        query = query.filter(LiveGrievance.district.ilike(f"%{district}%"))
    if location:
        query = query.filter(
            (LiveGrievance.broad_location_taluka.ilike(f"%{location}%")) |
            (LiveGrievance.broad_location_locality.ilike(f"%{location}%")) |
            (LiveGrievance.district.ilike(f"%{location}%"))
        )
    if policy_status:
        query = query.filter(LiveGrievance.policy_gate_status == policy_status)
    
    records = query.order_by(desc(LiveGrievance.submission_date), desc(LiveGrievance.grievance_id)).all()
    
    # Recalculate live SLA breach risks on read
    for r in records:
        if r.status not in ["Resolved", "Closed"]:
            sla_info = sla_predictor.calculate_sla(r.submission_date, r.sla_days)
            # Elapsed-time breach can trigger alarm; never erase a True flag set by creation alarm
            if sla_info["sla_breach_risk"]:
                r.sla_breach_risk = True
    db.commit()
    return records

@app.get("/api/grievances/{grievance_id}", response_model=GrievanceOut)
def get_grievance_by_id(grievance_id: str, db: Session = Depends(get_db)):
    """Retrieves a single live grievance by ID."""
    _auto_close_expired_confirmations(db)
    record = db.query(LiveGrievance).filter(LiveGrievance.grievance_id == grievance_id).first()
    if not record:
        # Check history table as fallback
        hist = db.query(GrievanceHistory).filter(GrievanceHistory.grievance_id == grievance_id).first()
        if hist:
            return hist
        raise HTTPException(status_code=404, detail="Grievance not found")
    return record

@app.get("/api/grievances/{grievance_id}/evidence")
def get_grievance_evidence(grievance_id: str, db: Session = Depends(get_db)):
    """
    Read-only evidence inspection endpoint.
    Retrieves top similar past cases, evidence verdict, predicted delay reason, and explainable priority breakdown.
    Does NOT write anything to the database.
    """
    record = db.query(LiveGrievance).filter(LiveGrievance.grievance_id == grievance_id).first()
    if not record:
        record = db.query(GrievanceHistory).filter(GrievanceHistory.grievance_id == grievance_id).first()
    if not record:
        raise HTTPException(status_code=404, detail="Grievance not found")

    complaint_text = record.complaint_text or ""
    category_id = record.category_id or "C001"
    sla_days = getattr(record, "sla_days", 7) or 7
    sensitive = getattr(record, "sensitive", False) or False

    # 1. Retrieve top 3 similar past cases
    similar_raw = rag_agent.retrieve_similar_cases(complaint_text, n_results=3, db=db)
    similar_cases = []
    for c in similar_raw:
        snippet_raw = str(c.get("complaint_text") or "")
        snippet = snippet_raw[:160]
        similar_cases.append({
            "id": c.get("grievance_id"),
            "grievance_id": c.get("grievance_id"),
            "category": c.get("category", ""),
            "subcategory": c.get("subcategory", ""),
            "similarity": round(float(c.get("similarity", 0.0)), 3),
            "days_to_resolve": c.get("days_to_resolve"),
            "citizen_feedback": c.get("citizen_feedback") or "Not provided",
            "resolution_actor": c.get("resolution_actor") or "OFFICER",
            "status": c.get("status") or "Resolved",
            "snippet": snippet,
        })

    # 2. Compute evidence verdict
    evidence_data = rag_agent.compute_evidence(similar_raw, category_id)

    # 3. Predict SLA delay
    delay_pred = sla_predictor.predict_delay(category_id, sla_days, db)

    # 4. Explainable priority breakdown
    cat_obj = db.query(Category).filter(Category.category_id == category_id).first()
    cat_default_priority = cat_obj.default_priority if cat_obj else "MEDIUM"
    if evidence_data.get("verdict") in ("WEAK", "NO_PRECEDENT"):
        eff_start_severity = "MEDIUM"
    else:
        eff_start_severity = cat_default_priority or "MEDIUM"

    priority_res = priority_scorer.score(
        category_default_priority=eff_start_severity,
        urgency="MEDIUM",
        sensitive=sensitive,
        complaint_text=complaint_text,
        duplicate_count=0
    )

    return {
        "grievance_id": grievance_id,
        "similar_cases": similar_cases,
        "evidence": {
            "verdict": evidence_data.get("verdict"),
            "score": evidence_data.get("score"),
            "reasons": evidence_data.get("reasons", []),
            "agree_count": evidence_data.get("agree_count", 0),
            "failed_count": evidence_data.get("failed_count", 0),
            "median_days": evidence_data.get("median_days")
        },
        "predicted_delay_reason": delay_pred.get("reason"),
        "priority_details": {
            "parts": priority_res.get("parts"),
            "reasons": priority_res.get("reasons"),
            "score": priority_res.get("score"),
            "label": priority_res.get("label")
        }
    }

@app.post("/api/intake", response_model=IntakeResponse)
def analyze_intake(request: IntakeRequest, db: Session = Depends(get_db)):
    """
    Intake Agent endpoint:
    Accepts text or voice (Marathi/Hindi/English), extracts structured JSON draft:
    description, category suggestion, taluka, locality, urgency, missing details.
    """
    res = intake_agent.process_intake(
        text=request.text,
        audio_base64=request.audio_base64,
        language_hint=request.language,
        db=db
    )
    return IntakeResponse(**res)

@app.post("/api/grievances", response_model=GrievanceOut, status_code=status.HTTP_201_CREATED)
def create_grievance(
    payload: GrievanceCreate,
    background_tasks: BackgroundTasks,
    db: Session = Depends(get_db)
):
    """
    Full Agent Pipeline Execution:
    1. Validate photo size limit (max ~6 MB decoded)
    2. Intake structured normalization
    3. Category master lookup & extraction of sensitive / identity_hiding flags
    4. RAG retrieval of top-3 historical cases as evidence
    5. Incident matching & duplicate clustering (multi-stage multilingual pipeline; skipped if sensitive)
    6. Policy Gate enforcement
    7. SLA Predictor calculates sla_due_date and breach risk
    8. Initial status determination & LiveGrievance persistence (photo/GPS stripped if sensitive)
    9. Complete audit trail logged with AI_SYSTEM
    10. Work order webhook dispatch if routine auto-routed
    """
    now_str = datetime.now().strftime("%Y-%m-%d %H:%M:%S")

    # Photo evidence size limit check (max ~6 MB decoded)
    if payload.photo_url:
        photo_str = payload.photo_url
        if "," in photo_str:
            photo_data_part = photo_str.split(",", 1)[1]
        else:
            photo_data_part = photo_str
        try:
            decoded_bytes = base64.b64decode(photo_data_part)
            if len(decoded_bytes) > 6 * 1024 * 1024:
                raise HTTPException(status_code=400, detail="Photo size exceeds maximum limit of 6 MB")
        except HTTPException:
            raise
        except Exception:
            if len(photo_str.encode('utf-8')) > 6 * 1024 * 1024:
                raise HTTPException(status_code=400, detail="Photo size exceeds maximum limit of 6 MB")

    # Generate custom Grievance ID
    count = db.query(LiveGrievance).count() + 1
    new_id = f"GRV-LIVE-{count:04d}"

    complaint_raw = payload.complaint_text.strip()
    contact_hash = _hash_contact(payload.citizen_contact)

    # Step 1: Intake Agent Analysis
    intake_data = intake_agent.process_intake(
        text=complaint_raw,
        audio_base64=payload.audio_base64,
        db=db
    )
    detected_lang = (intake_data.get("detected_language") or "en").strip().lower()
    confidence = intake_data.get("ai_confidence", 0.90)
    category_id = payload.category_id or intake_data.get("category_id_suggestion") or "C001"

    district = (payload.district or intake_data.get("district_suggestion") or "Nanded").strip()
    taluka = (payload.broad_location_taluka or intake_data.get("broad_location_taluka") or district or "Nanded").strip()
    locality = (payload.broad_location_locality or intake_data.get("broad_location_locality") or "District Area").strip()
    
    # Query category info dynamically & identify master sensitive / identity_hiding flags
    cat_obj = db.query(Category).filter(Category.category_id == category_id).first()
    category_name = cat_obj.category if cat_obj else "General"
    subcategory_name = cat_obj.subcategory if cat_obj else "General Grievance"
    default_dept_id = cat_obj.responsible_department_id if cat_obj else "D001"
    is_sensitive_cat = bool(cat_obj.sensitive) if cat_obj else False
    is_identity_hiding_cat = bool(cat_obj.identity_hiding) if cat_obj else False
    pre_sensitive = is_sensitive_cat or bool(payload.sensitive)
    pre_identity_hiding = is_identity_hiding_cat or bool(payload.identity_hiding)

    # Step 2: RAG Retrieval (Top-3 historical evidence)
    similar_cases = rag_agent.retrieve_similar_cases(complaint_raw, n_results=3, db=db)
    retrieved_case_ids = [c["grievance_id"] for c in similar_cases]
    evidence_data = rag_agent.compute_evidence(similar_cases, category_id)

    # Sensitivity Safety Net (before priority & incident matching; only ADDS caution)
    guard_res = assess_sensitivity(
        text=complaint_raw,
        category_sensitive=is_sensitive_cat,
        intake_sensitive=bool(intake_data.get("sensitive_flag") or payload.sensitive),
        intake_identity_hiding=bool(intake_data.get("identity_hiding_flag") or payload.identity_hiding),
        similar_cases=similar_cases
    )
    if guard_res.get("triggered"):
        pre_sensitive = True
        pre_identity_hiding = True

    # Priority Scoring: explainable multi-factor priority
    cat_default_priority = cat_obj.default_priority if cat_obj else "MEDIUM"
    if evidence_data.get("verdict") in ("WEAK", "NO_PRECEDENT"):
        start_severity = "MEDIUM"
    else:
        start_severity = cat_default_priority or "MEDIUM"

    priority_res = priority_scorer.score(
        category_default_priority=start_severity,
        urgency=intake_data.get("urgency", "MEDIUM"),
        sensitive=pre_sensitive,
        complaint_text=complaint_raw,
        duplicate_count=0
    )

    # Step 3: Incident Matching & Duplicate Clustering (Multi-stage multilingual pipeline)
    # If category/payload is sensitive or identity_hiding, skip clustering: decision NEW_INCIDENT
    auto_group_id = None
    suggested_group_id = None
    if pre_sensitive or pre_identity_hiding:
        match_res = {
            "decision": "NEW",
            "decision_type": "NEW_INCIDENT",
            "incident_group_id": None,
            "suggested_incident_id": None,
            "confidence": 0.0,
            "reason": "sensitive: never clustered"
        }
    else:
        match_res = rag_agent.match_grievance(
            new_complaint=complaint_raw,
            taluka=taluka,
            db=db,
            category_id=category_id,
            normalized_text=intake_data.get("description")
        )
        if match_res.get("decision") == "MATCH":
            auto_group_id = match_res.get("incident_group_id")
            suggested_group_id = match_res.get("incident_group_id")
        elif match_res.get("decision") == "REVIEW":
            suggested_group_id = match_res.get("suggested_incident_id")

    # Task 1: Repeat-complaint detection (Same citizen contact hash + duplicate match + original unresolved)
    # Sensitive tickets stay ungrouped, but the same citizen may still remind on their own ticket.
    repeat_orig = None
    if contact_hash:
        matched_gid = match_res.get("matched_grievance_id") if match_res.get("decision") in ("MATCH", "REVIEW") else None
        if matched_gid and not (pre_sensitive or pre_identity_hiding):
            cand = db.query(LiveGrievance).filter(LiveGrievance.grievance_id == matched_gid).first()
            if cand and cand.citizen_contact_hash == contact_hash and cand.status not in ("Resolved", "Closed"):
                repeat_orig = cand

        if not repeat_orig:
            own_open = (
                db.query(LiveGrievance)
                .filter(
                    LiveGrievance.citizen_contact_hash == contact_hash,
                    LiveGrievance.status.notin_(["Resolved", "Closed"]),
                )
                .order_by(desc(LiveGrievance.submission_date))
                .all()
            )
            new_inc = rag_agent.pipeline.extract_incident(
                text=complaint_raw,
                normalized_hint=intake_data.get("description"),
                category_hint=category_id,
            )
            for cand in own_open:
                if bool(cand.sensitive) != bool(pre_sensitive or pre_identity_hiding):
                    continue
                cand_text = cand.original_complaint_text or cand.complaint_text or ""
                cand_inc = rag_agent.pipeline.extract_incident(
                    text=cand_text,
                    normalized_hint=None,
                    category_hint=cand.category_id,
                )
                cat_ok, _prob_ok, _cscore = rag_agent.pipeline.validate_category_and_problem(new_inc, cand_inc)
                if not cat_ok and cand.category_id != category_id:
                    continue
                _lscore, _lm, loc_conflict, _lexp = rag_agent.pipeline.validate_location(new_inc, cand_inc)
                if loc_conflict:
                    continue
                sim = rag_agent.pipeline.embedder.compute_similarity(
                    new_inc.normalized_text or complaint_raw,
                    cand_inc.normalized_text or cand_text,
                )
                if sim >= 0.55 or (cand.incident_group_id and cand.incident_group_id == auto_group_id):
                    repeat_orig = cand
                    break

    if repeat_orig:
        if not _is_sla_passed(repeat_orig.sla_due_date):
            out_data = GrievanceOut.model_validate(repeat_orig).model_dump()
            out_data.update({
                "repeat_detected": True,
                "new_ticket_created": False,
                "reminder_added": False,
                "message": f"Already registered as {repeat_orig.grievance_id}, expected by {repeat_orig.sla_due_date}",
            })
            return JSONResponse(status_code=200, content=out_data)

        # SLA deadline HAS passed: max 1 reminder per 24h
        last_rem_dt = _parse_dt(repeat_orig.last_reminder_at)
        if last_rem_dt and (datetime.now() - last_rem_dt).total_seconds() < 24 * 3600:
            out_data = GrievanceOut.model_validate(repeat_orig).model_dump()
            out_data.update({
                "repeat_detected": True,
                "new_ticket_created": False,
                "reminder_added": False,
                "message": f"Already registered as {repeat_orig.grievance_id}; reminder cooldown active (max 1 reminder per 24h). Current stars: {repeat_orig.stars}/5",
            })
            return JSONResponse(status_code=200, content=out_data)

        repeat_orig.repeat_count = (repeat_orig.repeat_count or 0) + 1
        repeat_orig.stars = min(5, 1 + repeat_orig.repeat_count)
        repeat_orig.last_reminder_at = now_str

        safe_rem_text = (
            policy_agent.mask_pii(complaint_raw)["masked_text"]
            if (repeat_orig.sensitive or repeat_orig.identity_hiding)
            else complaint_raw
        )
        rem_row = Reminder(
            grievance_id=repeat_orig.grievance_id,
            citizen_contact_hash=contact_hash,
            complaint_text=safe_rem_text,
            detected_language=detected_lang,
            stars_after=repeat_orig.stars,
            created_at=now_str,
        )
        db.add(rem_row)

        escalation_notes = []
        if repeat_orig.stars == 3:
            old_p = repeat_orig.priority
            repeat_orig.priority = _bump_priority_one_level(old_p)
            escalation_notes.append(f"priority raised {old_p} -> {repeat_orig.priority}")
        if repeat_orig.stars >= 5:
            repeat_orig.sla_breach_risk = True
            escalation_notes.append("SLA breach flagged and supervisor notified")

        db.commit()
        db.refresh(repeat_orig)

        AuditLogger.log(
            db=db,
            actor="CITIZEN",
            grievance_id=repeat_orig.grievance_id,
            tool_action="REPEAT_REMINDER",
            policy_rule="SLA_REPEAT_STAR_ESCALATION",
            reasoning=(
                f"Citizen sent repeat reminder after SLA ({repeat_orig.sla_due_date}). "
                f"repeat_count={repeat_orig.repeat_count}, stars={repeat_orig.stars}/5. "
                + ("; ".join(escalation_notes) if escalation_notes else "Standard reminder logged.")
            ),
            confidence=None,
        )

        if repeat_orig.stars >= 5:
            _notify_supervisor_five_stars(db, repeat_orig)

        out_data = GrievanceOut.model_validate(repeat_orig).model_dump()
        out_data.update({
            "repeat_detected": True,
            "new_ticket_created": False,
            "reminder_added": True,
            "message": f"Reminder logged on {repeat_orig.grievance_id} (Stars: {repeat_orig.stars}/5)",
        })
        return JSONResponse(status_code=200, content=out_data)

    # Step 4: Policy Gate Enforcement
    policy_res = policy_agent.evaluate(
        category_id=category_id,
        ai_confidence=confidence,
        complaint_text=complaint_raw,
        citizen_name=payload.citizen_name,
        citizen_contact=payload.citizen_contact,
        db=db,
        evidence=evidence_data,
        guard_triggered=guard_res.get("triggered"),
        guard_signals=guard_res.get("signals"),
        force_identity_hiding=pre_identity_hiding
    )

    policy_status = policy_res["policy_gate_status"]
    policy_reason = policy_res["policy_gate_reason"]
    sensitive = policy_res["sensitive"] or pre_sensitive
    identity_hiding = policy_res["identity_hiding"] or pre_identity_hiding
    sla_days = policy_res["sla_days"]
    dept_id = policy_res["department_id"] or default_dept_id

    # If policy evaluation confirmed sensitive/identity_hiding, ensure cluster links are cleared
    if sensitive or identity_hiding:
        auto_group_id = None
        suggested_group_id = None
        if not pre_sensitive:
            priority_res = priority_scorer.score(
                category_default_priority=start_severity,
                urgency=intake_data.get("urgency", "MEDIUM"),
                sensitive=True,
                complaint_text=complaint_raw,
                duplicate_count=0
            )

    # Step 5: SLA Prediction
    delay_pred = sla_predictor.predict_delay(category_id, sla_days, db)
    # The predicted-delay alarm (LIKELY_BREACH) may set sla_breach_risk only when evidence verdict is STRONG
    eff_pred_risk = delay_pred.get("risk") if evidence_data.get("verdict") == "STRONG" else None
    sla_calc = sla_predictor.calculate_sla(now_str, sla_days, predicted_risk=eff_pred_risk)

    # Step 6: Initial Status determination (Auto-Resolved + Confirmation Loop)
    initial_status = "In Progress"
    resolution_text = None
    ai_auto_closed = False
    resolution_actor = "NOT_RESOLVED"
    awaiting_conf_since = None

    is_guard_or_sensitive = bool(sensitive or identity_hiding or guard_res.get("triggered"))
    allow_auto_res = bool(cat_obj.auto_resolution_allowed) if cat_obj else False

    if (
        not is_guard_or_sensitive
        and allow_auto_res
        and policy_status == "AUTO_ROUTED"
        and evidence_data.get("verdict") == "STRONG"
        and confidence >= 0.85
    ):
        initial_status = "Resolved - awaiting citizen confirmation"
        precedent_str = ", ".join(retrieved_case_ids) if retrieved_case_ids else "historical records"
        resolution_text = (
            f"AI-suggested, based on similar past cases ({precedent_str}): "
            f"Standard {subcategory_name} remediation steps prepared and routed to department. "
            f"Physical field work is NOT claimed as completed; please confirm if fixed or report 'Not fixed'."
        )
        ai_auto_closed = True
        resolution_actor = "AI_SYSTEM"
        awaiting_conf_since = now_str
    elif policy_status == "AUTO_RESOLVED":
        initial_status = "Resolved"
        resolution_text = f"Auto-resolved under policy {category_id}: standard automated routine process completed."
        ai_auto_closed = True
        resolution_actor = "AI_SYSTEM_DEMO"
    elif policy_status == "AUTO_ROUTED":
        initial_status = "In Progress"
        resolution_actor = "AI_SYSTEM"
    else:
        initial_status = "Pending Review"
        resolution_actor = "HUMAN_OFFICER_QUEUED"

    # Privacy enforcement: if sensitive or identity_hiding, store NULL for photo and GPS
    if sensitive or identity_hiding:
        final_photo_url = None
        final_gps_lat = None
        final_gps_lon = None
        final_gps_addr = None
    else:
        final_photo_url = payload.photo_url
        final_gps_lat = payload.gps_latitude
        final_gps_lon = payload.gps_longitude
        final_gps_addr = payload.gps_address

    # Save to LiveGrievance
    live_ticket = LiveGrievance(
        grievance_id=new_id,
        complaint_text=policy_res["masked_text"],
        category_id=category_id,
        category=category_name,
        subcategory=subcategory_name,
        department_id=dept_id,
        district=district,
        broad_location_taluka=taluka,
        broad_location_locality=locality,
        photo_url=final_photo_url,
        gps_latitude=final_gps_lat,
        gps_longitude=final_gps_lon,
        gps_address=final_gps_addr,
        submission_date=now_str,
        resolution_date=now_str if initial_status == "Resolved" else None,
        status=initial_status,
        resolution_text=resolution_text,
        citizen_feedback="Not yet provided",
        priority=priority_res["label"],
        sla_days=sla_days,
        sensitive=sensitive,
        identity_hiding=identity_hiding,
        resolution_actor=resolution_actor,
        ai_auto_closed=ai_auto_closed,
        data_origin="LIVE_PORTAL",
        citizen_name=policy_res["masked_name"],
        citizen_contact=policy_res["masked_contact"],
        citizen_contact_hash=contact_hash,
        repeat_count=0,
        stars=1,
        last_reminder_at=None,
        original_language=detected_lang,
        original_complaint_text=policy_res["masked_text"],
        awaiting_confirmation_since=awaiting_conf_since,
        ai_summary=(
            f"Confidential {category_name} ({subcategory_name}) grievance held for mandatory human review."
            if (sensitive or identity_hiding)
            else intake_data.get("description", complaint_raw)[:250]
        ),
        sentiment="Neutral" if not sensitive else "High Concern",
        ai_confidence=confidence,
        policy_gate_status=policy_status,
        policy_gate_reason=policy_reason,
        retrieved_case_ids=json.dumps(retrieved_case_ids),
        incident_group_id=auto_group_id,
        suggested_incident_id=suggested_group_id,
        sla_due_date=sla_calc["sla_due_date"],
        sla_breach_risk=sla_calc["sla_breach_risk"],
        dispute_count=0,
        dispute_reason=None
    )

    db.add(live_ticket)
    db.commit()
    db.refresh(live_ticket)

    # Step 7: Audit Logs (Every agent step logged with AI_SYSTEM)
    AuditLogger.log(
        db=db,
        actor="AI_SYSTEM",
        grievance_id=new_id,
        tool_action="INTAKE_CLASSIFICATION",
        policy_rule="DYNAMIC_CATEGORY_MAPPING",
        reasoning=f"Classified into category {category_id} ({category_name}). Confidence: {confidence}.",
        confidence=confidence
    )

    AuditLogger.log(
        db=db,
        actor="AI_SYSTEM",
        grievance_id=new_id,
        tool_action="RAG_EVIDENCE_RETRIEVAL",
        policy_rule="RETRIEVE_TOP_3_SIMILAR_CASES",
        reasoning=(
            f"Retrieved {len(retrieved_case_ids)} historical cases: {retrieved_case_ids}. "
            f"Evidence: {evidence_data['verdict']} (score: {evidence_data['score']}, "
            f"agree: {evidence_data['agree_count']}/{len(similar_cases)}, failed: {evidence_data['failed_count']}, "
            f"median_days: {evidence_data['median_days']}). Reasons: {'; '.join(evidence_data['reasons'])}"
        ),
        confidence=confidence
    )

    AuditLogger.log(
        db=db,
        actor="AI_SYSTEM",
        grievance_id=new_id,
        tool_action="POLICY_GATE_CHECK",
        policy_rule="SENSITIVE_IDENTITY_SAFETY_GATE",
        reasoning=f"Policy decision: {policy_status}. Reason: {policy_reason}. Sensitive: {sensitive}, Identity Hiding: {identity_hiding}.",
        confidence=confidence
    )

    if guard_res.get("by_precedent") or guard_res.get("by_keywords"):
        AuditLogger.log(
            db=db,
            actor="AI_SYSTEM",
            grievance_id=new_id,
            tool_action="SENSITIVITY_GUARD",
            policy_rule="SENSITIVITY_SAFETY_NET",
            reasoning=f"Sensitivity safety net triggered. Signals: {guard_res.get('signals', [])}. Matched terms: {guard_res.get('matched_terms', [])}.",
            confidence=None
        )

    AuditLogger.log(
        db=db,
        actor="AI_SYSTEM",
        grievance_id=new_id,
        tool_action="SLA_PREDICTION",
        policy_rule="HISTORICAL_SLA_BREACH_PREDICTION",
        reasoning=f"SLA Due: {sla_calc['sla_due_date']} ({sla_days} days). Breach Risk: {sla_calc['sla_breach_risk']}. {delay_pred['reason']}",
        confidence=None
    )

    AuditLogger.log(
        db=db,
        actor="AI_SYSTEM",
        grievance_id=new_id,
        tool_action="PRIORITY_SCORE",
        policy_rule="EXPLAINABLE_MULTI_FACTOR_PRIORITY",
        reasoning=f"Priority {priority_res['label']} (score: {priority_res['score']}). Parts: {priority_res['parts']}. Reasons: {'; '.join(priority_res['reasons'])}",
        confidence=None
    )

    if not (sensitive or identity_hiding) and match_res.get("decision") in ("MATCH", "REVIEW"):
        target_group = auto_group_id or suggested_group_id
        AuditLogger.log(
            db=db,
            actor="AI_SYSTEM",
            grievance_id=new_id,
            tool_action="INCIDENT_CLUSTER_EVALUATION",
            policy_rule="MULTILINGUAL_MULTI_STAGE_INCIDENT_MATCH",
            reasoning=f"Incident decision: {match_res['decision_type']} for group {target_group} (confidence: {match_res['confidence']}). {match_res.get('reason', '')}",
            confidence=match_res["confidence"]
        )

    # Step 8: Autonomous Action Execution (Feature 06: Assignment, Webhook Dispatch & Notifications)
    try:
        from agents.action_agent import ActionAgent
        action_agent = ActionAgent()
        action_agent.execute_for_grievance(
            db=db,
            grievance_id=new_id,
            language=intake_data.get("detected_language", "en")
        )
    except Exception as e:
        print(f"[ActionAgent] Execution note for {new_id}: {e}")

    return live_ticket

@app.patch("/api/grievances/{grievance_id}/assign", response_model=GrievanceOut)
def assign_grievance(
    grievance_id: str,
    payload: AssignRequest,
    db: Session = Depends(get_db)
):
    """Officer reassigns a grievance to a new department/assignee."""
    ticket = db.query(LiveGrievance).filter(LiveGrievance.grievance_id == grievance_id).first()
    if not ticket:
        raise HTTPException(status_code=404, detail="Live grievance not found")

    old_dept = ticket.department_id
    if payload.department_id:
        ticket.department_id = payload.department_id
    ticket.status = "Assigned"

    db.commit()
    db.refresh(ticket)

    AuditLogger.log(
        db=db,
        actor="HUMAN_OFFICER",
        grievance_id=grievance_id,
        tool_action="REASSIGN_DEPARTMENT",
        policy_rule="OFFICER_MANUAL_DISPATCH",
        reasoning=f"Reassigned from {old_dept} to {ticket.department_id}. Note: {payload.officer_notes or 'None'}.",
        confidence=1.0
    )

    return ticket

@app.patch("/api/grievances/{grievance_id}/status", response_model=GrievanceOut)
def update_status(
    grievance_id: str,
    payload: StatusUpdateRequest,
    db: Session = Depends(get_db)
):
    """
    Updates status.
    If Citizen clicks 'Dispute Resolution':
    Reopens resolved ticket, increments dispute_count, records dispute_reason, and logs CITIZEN audit event.
    """
    ticket = db.query(LiveGrievance).filter(LiveGrievance.grievance_id == grievance_id).first()
    if not ticket:
        raise HTTPException(status_code=404, detail="Live grievance not found")

    actor = payload.actor.upper()
    now_str = datetime.now().strftime("%Y-%m-%d %H:%M:%S")

    if payload.status.lower() in ["reopened", "disputed", "not fixed", "not_fixed"] or payload.dispute_reason:
        # Reopen on citizen dispute / Not fixed (+1 star and a new SLA)
        ticket.status = "Reopened - Dispute Under Review"
        ticket.dispute_count += 1
        ticket.dispute_reason = payload.dispute_reason or "Citizen reported issue not fixed."
        ticket.policy_gate_status = "HUMAN_REVIEW_REQUIRED"
        ticket.resolution_date = None
        ticket.awaiting_confirmation_since = None

        ticket.repeat_count = (ticket.repeat_count or 0) + 1
        ticket.stars = min(5, (ticket.stars or 1) + 1)
        new_sla = sla_predictor.calculate_sla(now_str, ticket.sla_days or 7)
        ticket.sla_due_date = new_sla["sla_due_date"]
        ticket.sla_breach_risk = False

        if ticket.stars == 3:
            ticket.priority = _bump_priority_one_level(ticket.priority)
        if ticket.stars >= 5:
            ticket.sla_breach_risk = True

        db.commit()
        db.refresh(ticket)

        AuditLogger.log(
            db=db,
            actor="CITIZEN" if "CITIZEN" in actor else "HUMAN_OFFICER",
            grievance_id=grievance_id,
            tool_action="CITIZEN_DISPUTE_REOPEN",
            policy_rule="CITIZEN_RIGHT_TO_DISPUTE",
            reasoning=(
                f"Ticket reopened by citizen ('Not fixed'). Dispute count: {ticket.dispute_count}. "
                f"Stars: {ticket.stars}/5. New SLA: {ticket.sla_due_date}. Reason: {ticket.dispute_reason}"
            ),
            confidence=1.0
        )
        if ticket.stars >= 5:
            _notify_supervisor_five_stars(db, ticket)
        return ticket

    # Citizen confirmation closes awaiting-confirmation / Proposed Resolved ticket
    if "CITIZEN" in actor and payload.status.lower() in ["resolved", "confirmed", "confirm", "closed"]:
        ticket.status = "Resolved"
        ticket.resolution_date = now_str
        ticket.awaiting_confirmation_since = None
        ticket.citizen_feedback = payload.citizen_feedback or "Confirmed fixed by citizen"

        db.commit()
        db.refresh(ticket)

        AuditLogger.log(
            db=db,
            actor="CITIZEN",
            grievance_id=grievance_id,
            tool_action="CITIZEN_CONFIRM_RESOLUTION",
            policy_rule="CITIZEN_CONFIRMATION_CLOSED",
            reasoning=f"Citizen confirmed resolution and closed grievance. Feedback: {ticket.citizen_feedback}.",
            confidence=1.0
        )
        return ticket

    # Officer close goes to "Proposed Resolved" awaiting citizen confirmation (72h auto-close)
    if payload.status.lower() in ["resolved", "proposed resolved"]:
        ticket.status = "Proposed Resolved"
        ticket.resolution_date = None
        ticket.awaiting_confirmation_since = now_str
        ticket.resolution_text = payload.resolution_text or "Proposed resolved by department duty officer."
        ticket.resolution_actor = actor
        if payload.citizen_feedback:
            ticket.citizen_feedback = payload.citizen_feedback

        db.commit()
        db.refresh(ticket)

        AuditLogger.log(
            db=db,
            actor=actor,
            grievance_id=grievance_id,
            tool_action="OFFICER_PROPOSED_RESOLUTION",
            policy_rule="OFFICER_CLOSE_AWAITING_CITIZEN_CONFIRM",
            reasoning=f"Officer marked as Proposed Resolved (awaiting citizen confirmation / 72h auto-close). Resolution: {ticket.resolution_text}.",
            confidence=1.0
        )
        return ticket

    # Other status update
    ticket.status = payload.status
    if payload.citizen_feedback:
        ticket.citizen_feedback = payload.citizen_feedback

    db.commit()
    db.refresh(ticket)

    AuditLogger.log(
        db=db,
        actor=actor,
        grievance_id=grievance_id,
        tool_action="STATUS_UPDATE",
        policy_rule="OFFICER_STATUS_WORKFLOW",
        reasoning=f"Status set to {payload.status}. Resolution: {ticket.resolution_text or 'In progress'}.",
        confidence=1.0
    )

    return ticket


@app.post("/api/grievances/{grievance_id}/expire-sla", response_model=GrievanceOut)
def expire_sla_for_demo(grievance_id: str, db: Session = Depends(get_db)):
    """Admin/demo endpoint: moves a ticket's SLA deadline into the past for repeat-reminder demos."""
    ticket = db.query(LiveGrievance).filter(LiveGrievance.grievance_id == grievance_id).first()
    if not ticket:
        raise HTTPException(status_code=404, detail="Live grievance not found")

    past_due = (datetime.now() - timedelta(days=2)).strftime("%Y-%m-%d %H:%M:%S")
    ticket.sla_due_date = past_due
    db.commit()
    db.refresh(ticket)

    AuditLogger.log(
        db=db,
        actor="HUMAN_OFFICER",
        grievance_id=grievance_id,
        tool_action="DEMO_EXPIRE_SLA",
        policy_rule="ADMIN_DEMO_SLA_OVERRIDE",
        reasoning=f"Moved SLA deadline to the past ({past_due}) for demo verification.",
        confidence=1.0
    )
    return ticket

@app.post("/api/grievances/{grievance_id}/confirm-group", response_model=GrievanceOut)
def confirm_incident_group(
    grievance_id: str,
    payload: ConfirmGroupRequest,
    db: Session = Depends(get_db)
):
    """
    Officer confirms duplicate incident group.
    Hard safety rule: Does NOT delete or merge records! Links them under incident_group_id.
    """
    ticket = db.query(LiveGrievance).filter(LiveGrievance.grievance_id == grievance_id).first()
    if not ticket:
        raise HTTPException(status_code=404, detail="Live grievance not found")

    target_group = payload.incident_group_id or ticket.suggested_incident_id or f"INC-{ticket.grievance_id}"
    ticket.incident_group_id = target_group
    ticket.suggested_incident_id = None

    db.commit()
    db.refresh(ticket)

    AuditLogger.log(
        db=db,
        actor="HUMAN_OFFICER",
        grievance_id=grievance_id,
        tool_action="CONFIRM_INCIDENT_GROUP",
        policy_rule="HUMAN_CONFIRMATION_DUPLICATE_GROUP",
        reasoning=f"Officer confirmed incident cluster group {target_group} without merging or deleting ticket.",
        confidence=1.0
    )

    return ticket

@app.post("/api/work-orders")
def dispatch_work_order(
    request: WorkOrderRequest,
    db: Session = Depends(get_db)
):
    """
    Mock Webhook Dispatcher:
    Simulates sending work-order payload to department field teams and logs AI_SYSTEM audit entry.
    """
    work_order_id = f"WO-{uuid.uuid4().hex[:8].upper()}"
    now_str = datetime.now().strftime("%Y-%m-%d %H:%M:%S")

    AuditLogger.log(
        db=db,
        actor="AI_SYSTEM",
        grievance_id=request.grievance_id,
        tool_action="DISPATCH_MOCK_WEBHOOK",
        policy_rule="AUTOMATED_ACTION_TOOL",
        reasoning=f"Dispatched {request.action_type} for Department {request.department_id} in {request.taluka} ({request.locality}). Order ID: {work_order_id}.",
        confidence=0.95
    )

    return {
        "status": "DISPATCHED",
        "work_order_id": work_order_id,
        "grievance_id": request.grievance_id,
        "department_id": request.department_id,
        "timestamp": now_str,
        "message": f"Field inspection order successfully dispatched via department webhook mock."
    }

@app.get("/api/audit-logs", response_model=List[AuditLogOut])
def get_audit_logs(
    grievance_id: Optional[str] = None,
    actor: Optional[str] = None,
    limit: int = Query(100, ge=1, le=500),
    db: Session = Depends(get_db)
):
    """Returns chronological audit trail for transparency and LangSmith/Langfuse validation."""
    query = db.query(AuditLog)
    if grievance_id:
        query = query.filter(AuditLog.grievance_id == grievance_id)
    if actor:
        query = query.filter(AuditLog.actor == actor)
    return query.order_by(desc(AuditLog.log_id)).limit(limit).all()

@app.get("/api/health")
def health_check():
    return {
        "status": "healthy",
        "service": "District Grievance AI",
        "timestamp": datetime.now().isoformat()
    }

# Feature 06 - Autonomous Action Agent Routes
from actions_router import router as actions_router
app.include_router(actions_router)

# MCP Routes (called by TypeScript MCP server)
from mcp_routes import router as mcp_router
app.include_router(mcp_router)

# Mount static frontend build if present
from pathlib import Path
from fastapi.staticfiles import StaticFiles
frontend_dist = Path(__file__).resolve().parent.parent / "frontend" / "dist"
if frontend_dist.exists():
    app.mount("/", StaticFiles(directory=str(frontend_dist), html=True), name="frontend")

if __name__ == "__main__":
    import uvicorn
    uvicorn.run("main:app", host="0.0.0.0", port=8000, reload=True)