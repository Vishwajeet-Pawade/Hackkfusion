import os
import json
import uuid
import asyncio
from datetime import datetime
from contextlib import asynccontextmanager
from typing import List, Optional

from fastapi import FastAPI, Depends, HTTPException, Query, BackgroundTasks, status
from fastapi.middleware.cors import CORSMiddleware
from sqlalchemy.orm import Session
from sqlalchemy import desc

from database import engine, Base, get_db, SessionLocal
from models import Category, Department, GrievanceHistory, LiveGrievance, AuditLog
from schemas import (
    CategoryBase, DepartmentBase, GrievanceCreate, GrievanceOut,
    AssignRequest, StatusUpdateRequest, ConfirmGroupRequest,
    WorkOrderRequest, AuditLogOut, IntakeRequest, IntakeResponse,
    SLARiskOut, PreMortemResponse
)
from ingestion import ingest_csv_data
from agents import (
    IntakeAgent, RAGDuplicateAgent, PolicyGateAgent,
    SLAPredictor, AuditLogger
)

# Initialize AI Agents
intake_agent = IntakeAgent()
rag_agent = RAGDuplicateAgent()
policy_agent = PolicyGateAgent()
sla_predictor = SLAPredictor()

def ensure_schema_migrations():
    """Safely adds Phase 2/3 SLA tracking columns to live_grievances and audit_logs if not already present."""
    import sqlite3
    from database import DB_PATH
    try:
        conn = sqlite3.connect(DB_PATH)
        cursor = conn.cursor()
        
        # 1. Migrations for live_grievances
        cursor.execute("PRAGMA table_info(live_grievances);")
        existing_cols = [row[1] for row in cursor.fetchall()]
        new_cols = [
            ("sla_risk_score", "FLOAT"),
            ("sla_alert_tier", "TEXT DEFAULT 'GREEN'"),
            ("sla_last_alerted_tier", "TEXT"),
            ("sla_fallback_level", "TEXT"),
            ("sla_sample_size", "INTEGER"),
            ("sla_breach_count", "INTEGER"),
            ("elapsed_ratio", "FLOAT"),
            ("sla_premortem_explanation", "TEXT"),
            ("sla_premortem_actor", "TEXT"),
            ("sla_premortem_risk", "FLOAT"),
            ("sla_premortem_sample_size", "INTEGER"),
            ("sla_premortem_breach_count", "INTEGER"),
            ("sla_premortem_days_elapsed", "FLOAT"),
            ("is_overdue", "BOOLEAN DEFAULT 0")
        ]
        for col_name, col_type in new_cols:
            if col_name not in existing_cols:
                cursor.execute(f"ALTER TABLE live_grievances ADD COLUMN {col_name} {col_type};")

        # 2. Migrations for audit_logs
        cursor.execute("PRAGMA table_info(audit_logs);")
        existing_audit_cols = [row[1] for row in cursor.fetchall()]
        new_audit_cols = [
            ("risk_score", "FLOAT"),
            ("sample_size", "INTEGER")
        ]
        for col_name, col_type in new_audit_cols:
            if col_name not in existing_audit_cols:
                cursor.execute(f"ALTER TABLE audit_logs ADD COLUMN {col_name} {col_type};")

        conn.commit()
        conn.close()
    except Exception as e:
        print(f"[Migration] Note: {e}")

_scheduler_task: Optional[asyncio.Task] = None
_is_scheduler_loop_active = False

async def periodic_sla_scheduler():
    """
    Background task: re-evaluates all open live tickets every 15 minutes.
    Protected by a singleton active-loop guard so uvicorn reload or duplicate
    invocations can never spawn parallel scheduler loops.
    """
    global _is_scheduler_loop_active
    if _is_scheduler_loop_active:
        print("[SLAScheduler] Singleton guard: Loop already active in another task, ignoring duplicate spawn.")
        return

    _is_scheduler_loop_active = True
    print("[SLAScheduler] 15-minute background SLA scheduler loop started.")
    try:
        while True:
            try:
                await asyncio.sleep(900) # 15 minutes
                with SessionLocal() as db:
                    sla_predictor.evaluate_and_escalate_live_tickets(
                        db=db,
                        webhook_dispatcher=dispatch_work_order
                    )
            except asyncio.CancelledError:
                print("[SLAScheduler] Background SLA scheduler received cancellation signal.")
                break
            except Exception as e:
                print(f"[SLAScheduler] Unexpected error: {e}")
                await asyncio.sleep(60)
    finally:
        _is_scheduler_loop_active = False
        print("[SLAScheduler] Background SLA scheduler loop exited.")

@asynccontextmanager
async def lifespan(app: FastAPI):
    global _scheduler_task
    # Startup: create tables, ingest CSV data dynamically, index RAG
    print("[Startup] Initializing SQLite database tables...")
    Base.metadata.create_all(bind=engine)
    ensure_schema_migrations()
    
    db = SessionLocal()
    try:
        print("[Startup] Dynamically ingesting CSVs from /data...")
        ingest_csv_data(db, force_reload=False)
        print("[Startup] Indexing RAG ChromaDB collection...")
        rag_agent.index_history_if_needed(db, max_records=800)
    finally:
        db.close()

    # Launch 15-minute background SLA scheduler (singleton protected)
    if _scheduler_task is None or _scheduler_task.done():
        print("[Startup] Launching 15-minute background SLA scheduler singleton task...")
        _scheduler_task = asyncio.create_task(periodic_sla_scheduler(), name="sla_periodic_scheduler")
    else:
        print("[Startup] SLA scheduler task already active, skipping duplicate task creation.")

    yield

    print("[Shutdown] Stopping background SLA scheduler...")
    if _scheduler_task and not _scheduler_task.done():
        _scheduler_task.cancel()
        try:
            await _scheduler_task
        except asyncio.CancelledError:
            pass
        _scheduler_task = None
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
    policy_status: Optional[str] = None,
    db: Session = Depends(get_db)
):
    """Retrieves all live grievances submitted through the portal."""
    query = db.query(LiveGrievance)
    if status:
        query = query.filter(LiveGrievance.status.ilike(status))
    if taluka:
        query = query.filter(LiveGrievance.broad_location_taluka.ilike(f"%{taluka}%"))
    if policy_status:
        query = query.filter(LiveGrievance.policy_gate_status == policy_status)
    
    records = query.order_by(desc(LiveGrievance.submission_date)).all()
    
    # Recalculate live SLA breach risks on read with empirical fallback features
    for r in records:
        if r.status not in ["Resolved", "Closed"]:
            sla_info = sla_predictor.calculate_sla(
                submission_date_str=r.submission_date,
                sla_days=r.sla_days,
                category_id=r.category_id,
                taluka=r.broad_location_taluka,
                department_id=r.department_id,
                sensitive=bool(r.sensitive or r.identity_hiding)
            )
            r.sla_breach_risk = sla_info["sla_breach_risk"]
            r.sla_risk_score = sla_info["risk"]
            r.sla_alert_tier = sla_info["alert_tier"]
            r.sla_fallback_level = sla_info["fallback_level_used"]
            r.sla_sample_size = sla_info["sample_size"]
            r.sla_breach_count = sla_info["breach_count"]
            r.elapsed_ratio = sla_info["elapsed_ratio"]
            r.is_overdue = sla_info["is_already_breached"]
            if r.sla_alert_tier in ("GREEN", "YELLOW") and not sla_info["is_already_breached"]:
                r.sla_premortem_explanation = None
                r.sla_premortem_actor = None
                r.sla_premortem_risk = None
                r.sla_premortem_sample_size = None
                r.sla_premortem_breach_count = None
                r.sla_premortem_days_elapsed = None
    db.commit()
    return records

@app.get("/api/grievances/{grievance_id}", response_model=GrievanceOut)
def get_grievance_by_id(grievance_id: str, db: Session = Depends(get_db)):
    """Retrieves a single live grievance by ID."""
    record = db.query(LiveGrievance).filter(LiveGrievance.grievance_id == grievance_id).first()
    if not record:
        # Check history table as fallback
        hist = db.query(GrievanceHistory).filter(GrievanceHistory.grievance_id == grievance_id).first()
        if hist:
            return hist
        raise HTTPException(status_code=404, detail="Grievance not found")
    return record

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
    1. Intake structured normalization
    2. RAG retrieval of top-3 historical cases as evidence
    3. Duplicate check in same taluka within 48h (suggests incident_group_id without deleting/merging)
    4. Policy Gate decision (enforces sensitive, identity_hiding, auto_resolution_allowed, confidence >= 0.85)
    5. SLA Predictor calculates sla_due_date and breach risk
    6. Action Tool dispatches mock webhook if routine auto-routed
    7. Complete audit trail logged with AI_SYSTEM
    """
    now_str = datetime.now().strftime("%Y-%m-%d %H:%M:%S")
    # Generate strictly unique Grievance ID
    existing_ids = [row[0] for row in db.query(LiveGrievance.grievance_id).filter(LiveGrievance.grievance_id.like("GRV-LIVE-%")).all()]
    max_num = 0
    for gid in existing_ids:
        try:
            num = int(gid.split("-")[-1])
            if num > max_num:
                max_num = num
        except (ValueError, IndexError):
            pass
    new_id = f"GRV-LIVE-{max_num + 1:04d}"

    complaint_raw = payload.complaint_text.strip()
    taluka = payload.broad_location_taluka or "Nanded"
    locality = payload.broad_location_locality or "District Area"

    # Step 1: Intake Agent Analysis
    intake_data = intake_agent.process_intake(
        text=complaint_raw,
        audio_base64=payload.audio_base64,
        db=db
    )
    confidence = intake_data.get("ai_confidence", 0.90)
    category_id = payload.category_id or intake_data.get("category_id_suggestion") or "C001"
    
    # Query category info dynamically
    cat_obj = db.query(Category).filter(Category.category_id == category_id).first()
    category_name = cat_obj.category if cat_obj else "General"
    subcategory_name = cat_obj.subcategory if cat_obj else "General Grievance"
    default_dept_id = cat_obj.responsible_department_id if cat_obj else "D001"

    # Step 2: RAG Retrieval (Top-3 historical evidence)
    similar_cases = rag_agent.retrieve_similar_cases(complaint_raw, n_results=3)
    retrieved_case_ids = [c["grievance_id"] for c in similar_cases]

    # Step 3: Duplicate Check (Within 48h in same Taluka)
    suggested_group = rag_agent.check_duplicate_clusters(complaint_raw, taluka, db)

    # Step 4: Policy Gate Enforcement
    policy_res = policy_agent.evaluate(
        category_id=category_id,
        ai_confidence=confidence,
        complaint_text=complaint_raw,
        citizen_name=payload.citizen_name,
        citizen_contact=payload.citizen_contact,
        db=db
    )

    policy_status = policy_res["policy_gate_status"]
    policy_reason = policy_res["policy_gate_reason"]
    sensitive = policy_res["sensitive"]
    identity_hiding = policy_res["identity_hiding"]
    sla_days = policy_res["sla_days"]
    dept_id = policy_res["department_id"] or default_dept_id

    # Step 5: SLA Prediction with full dynamic feature routing
    sla_calc = sla_predictor.calculate_sla(
        submission_date_str=now_str,
        sla_days=sla_days,
        category_id=category_id,
        taluka=taluka,
        department_id=dept_id,
        sensitive=bool(sensitive or identity_hiding)
    )

    # Phase 4: Pre-Mortem Explanation Engine for Orange/Red/Overdue at ticket creation
    pm_explanation = None
    pm_actor = None
    pm_risk = None
    pm_sample_size = None
    pm_breach_count = None
    pm_days_elapsed = None

    if sla_calc["alert_tier"] in ("ORANGE", "RED", "OVERDUE"):
        pm_res = sla_predictor.generate_premortem_explanation(
            risk=sla_calc["risk"],
            sample_size=sla_calc["sample_size"],
            breach_count=sla_calc["breach_count"],
            fallback_level=sla_calc["fallback_level_used"],
            days_elapsed=sla_calc.get("days_elapsed", 0.0),
            sla_days=sla_days,
            tier=sla_calc["alert_tier"],
            category=category_name,
            category_id=category_id,
            taluka=taluka,
            department_id=dept_id,
            grievance_id=new_id,
            db=db
        )
        pm_explanation = pm_res.get("premortem_explanation")
        pm_actor = pm_res.get("premortem_actor")
        pm_risk = round(sla_calc["risk"], 4)
        pm_sample_size = sla_calc["sample_size"]
        pm_breach_count = sla_calc["breach_count"]
        pm_days_elapsed = round(sla_calc.get("days_elapsed", 0.0), 2)

    # Step 6: Initial Status determination
    initial_status = "In Progress"
    resolution_text = None
    ai_auto_closed = False
    resolution_actor = "NOT_RESOLVED"

    if policy_status == "AUTO_RESOLVED":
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

    # Save to LiveGrievance
    live_ticket = LiveGrievance(
        grievance_id=new_id,
        complaint_text=policy_res["masked_text"],
        category_id=category_id,
        category=category_name,
        subcategory=subcategory_name,
        department_id=dept_id,
        broad_location_taluka=taluka,
        broad_location_locality=locality,
        submission_date=now_str,
        resolution_date=now_str if initial_status == "Resolved" else None,
        status=initial_status,
        resolution_text=resolution_text,
        citizen_feedback="Not yet provided",
        priority=payload.priority or cat_obj.default_priority if cat_obj else "MEDIUM",
        sla_days=sla_days,
        sensitive=sensitive,
        identity_hiding=identity_hiding,
        resolution_actor=resolution_actor,
        ai_auto_closed=ai_auto_closed,
        data_origin="LIVE_PORTAL",
        citizen_name=policy_res["masked_name"],
        citizen_contact=policy_res["masked_contact"],
        ai_summary=intake_data.get("description", complaint_raw)[:250],
        sentiment="Neutral" if not sensitive else "High Concern",
        ai_confidence=confidence,
        policy_gate_status=policy_status,
        policy_gate_reason=policy_reason,
        retrieved_case_ids=json.dumps(retrieved_case_ids),
        incident_group_id=suggested_group,
        suggested_incident_id=suggested_group,
        sla_due_date=sla_calc["sla_due_date"],
        sla_breach_risk=sla_calc["sla_breach_risk"],
        sla_risk_score=sla_calc["risk"],
        sla_alert_tier=sla_calc["alert_tier"],
        sla_last_alerted_tier=None,
        sla_fallback_level=sla_calc["fallback_level_used"],
        sla_sample_size=sla_calc["sample_size"],
        sla_breach_count=sla_calc["breach_count"],
        elapsed_ratio=sla_calc["elapsed_ratio"],
        is_overdue=sla_calc["is_already_breached"],
        sla_premortem_explanation=pm_explanation,
        sla_premortem_actor=pm_actor,
        sla_premortem_risk=pm_risk,
        sla_premortem_sample_size=pm_sample_size,
        sla_premortem_breach_count=pm_breach_count,
        sla_premortem_days_elapsed=pm_days_elapsed,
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
        reasoning=f"Retrieved {len(retrieved_case_ids)} historical cases: {retrieved_case_ids} as evidence.",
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

    if suggested_group:
        AuditLogger.log(
            db=db,
            actor="AI_SYSTEM",
            grievance_id=new_id,
            tool_action="DUPLICATE_CLUSTER_SUGGESTION",
            policy_rule="TALUKA_48H_SIMILARITY_CHECK",
            reasoning=f"Suggested duplicate incident group {suggested_group} for human confirmation without deleting records.",
            confidence=0.88
        )

    # If routine auto-routed, trigger mock webhook work order
    if policy_status == "AUTO_ROUTED":
        mock_order = WorkOrderRequest(
            grievance_id=new_id,
            department_id=dept_id,
            category_id=category_id,
            action_type="DISPATCH_WORK_ORDER",
            taluka=taluka,
            locality=locality,
            priority=live_ticket.priority
        )
        dispatch_work_order(mock_order, db=db)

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

    # Fix 3: Recalculate SLA risk under the newly assigned department
    is_sensitive = bool(ticket.sensitive or ticket.identity_hiding)
    sla_calc = sla_predictor.calculate_sla(
        submission_date_str=ticket.submission_date,
        sla_days=ticket.sla_days,
        category_id=ticket.category_id,
        taluka=ticket.broad_location_taluka,
        department_id=ticket.department_id,
        sensitive=is_sensitive
    )
    new_tier = "OVERDUE" if sla_calc["is_already_breached"] else sla_calc["alert_tier"]
    new_sev = sla_predictor.TIER_SEVERITY.get(new_tier, 0)
    last_alerted = ticket.sla_last_alerted_tier or "GREEN"
    last_sev = sla_predictor.TIER_SEVERITY.get(last_alerted, 0)

    # If tier dropped upon reassignment, reset sla_last_alerted_tier so future worsening alerts again
    if new_sev < last_sev:
        ticket.sla_last_alerted_tier = new_tier

    ticket.sla_risk_score = sla_calc["risk"]
    ticket.sla_alert_tier = sla_calc["alert_tier"]
    ticket.sla_breach_risk = sla_calc["sla_breach_risk"]
    ticket.sla_fallback_level = sla_calc["fallback_level_used"]
    ticket.sla_sample_size = sla_calc["sample_size"]
    ticket.sla_breach_count = sla_calc["breach_count"]
    ticket.elapsed_ratio = sla_calc["elapsed_ratio"]
    ticket.is_overdue = sla_calc["is_already_breached"]

    if new_tier in ("GREEN", "YELLOW") and not sla_calc["is_already_breached"]:
        ticket.sla_premortem_explanation = None
        ticket.sla_premortem_actor = None
        ticket.sla_premortem_risk = None
        ticket.sla_premortem_sample_size = None
        ticket.sla_premortem_breach_count = None
        ticket.sla_premortem_days_elapsed = None

    db.commit()
    db.refresh(ticket)

    AuditLogger.log(
        db=db,
        actor="HUMAN_OFFICER",
        grievance_id=grievance_id,
        tool_action="REASSIGN_DEPARTMENT",
        policy_rule="OFFICER_MANUAL_DISPATCH",
        reasoning=f"Reassigned from {old_dept} to {ticket.department_id}. SLA Tier: {ticket.sla_alert_tier}. Note: {payload.officer_notes or 'None'}.",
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

    if payload.status.lower() in ["reopened", "disputed"] or payload.dispute_reason:
        # Reopen on citizen dispute
        ticket.status = "Reopened - Dispute Under Review"
        ticket.dispute_count += 1
        ticket.dispute_reason = payload.dispute_reason or "Citizen disputed resolution quality."
        ticket.policy_gate_status = "HUMAN_REVIEW_REQUIRED"
        ticket.policy_gate_reason = (
            f"Ticket reopened due to citizen dispute (Dispute #{ticket.dispute_count}): "
            f"'{ticket.dispute_reason}'. Requires mandatory human officer re-evaluation."
        )
        ticket.resolution_date = None

        db.commit()
        db.refresh(ticket)

        AuditLogger.log(
            db=db,
            actor="CITIZEN" if "CITIZEN" in actor else "HUMAN_OFFICER",
            grievance_id=grievance_id,
            tool_action="CITIZEN_DISPUTE_REOPEN",
            policy_rule="CITIZEN_RIGHT_TO_DISPUTE",
            reasoning=f"Ticket reopened by citizen. Dispute count: {ticket.dispute_count}. Reason: {ticket.dispute_reason}",
            confidence=1.0
        )
        return ticket

    # Normal officer update
    ticket.status = payload.status
    if payload.status.lower() == "resolved":
        ticket.resolution_date = now_str
        ticket.resolution_text = payload.resolution_text or "Resolved by department duty officer."
        ticket.resolution_actor = actor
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
    Ensures model honesty: logs 'sla-empirical-baseline-v1' and empirical risk confidence for SLA alerts.
    """
    work_order_id = f"WO-{uuid.uuid4().hex[:8].upper()}"
    now_str = datetime.now().strftime("%Y-%m-%d %H:%M:%S")

    model_name = "gemini-2.5-flash"
    conf = 0.95
    sla_risk = None
    sla_sample = None
    if request.payload and isinstance(request.payload, dict):
        if "model" in request.payload:
            model_name = request.payload["model"]
        elif request.payload.get("event") in ("SLA_BREACH_RISK_ALERT", "SLA_OVERDUE_ESCALATION"):
            model_name = "sla-empirical-baseline-v1"
            conf = None # Statistical delay risk is not AI model confidence
        if "risk" in request.payload:
            try:
                sla_risk = float(request.payload["risk"])
            except (ValueError, TypeError):
                pass
        if "based_on_cases" in request.payload:
            try:
                sla_sample = int(request.payload["based_on_cases"])
            except (ValueError, TypeError):
                pass

    AuditLogger.log(
        db=db,
        actor="AI_SYSTEM",
        grievance_id=request.grievance_id,
        tool_action="DISPATCH_MOCK_WEBHOOK",
        policy_rule="AUTOMATED_ACTION_TOOL",
        reasoning=f"Dispatched {request.action_type} for Department {request.department_id} in {request.taluka} ({request.locality}). Order ID: {work_order_id}.",
        confidence=conf,
        risk_score=sla_risk,
        sample_size=sla_sample,
        model=model_name
    )

    return {
        "status": "DISPATCHED",
        "work_order_id": work_order_id,
        "grievance_id": request.grievance_id,
        "department_id": request.department_id,
        "timestamp": now_str,
        "message": f"Field inspection order successfully dispatched via department webhook mock."
    }

# -------------------------------------------------------------
# Phase 2: Predictive SLA Risk & Scheduler Endpoints
# -------------------------------------------------------------

@app.get("/api/sla/risk/{grievance_id}", response_model=SLARiskOut)
def get_sla_risk_by_id(grievance_id: str, db: Session = Depends(get_db)):
    """
    Returns real-time predictive SLA delay risk, dynamic alert tier (Green/Yellow/Orange/Red),
    sample size, fallback hierarchy level used, similar case IDs, and overdue status.
    Never auto-closes or alters grievance status.
    """
    ticket = db.query(LiveGrievance).filter(LiveGrievance.grievance_id == grievance_id).first()
    if not ticket:
        ticket = db.query(GrievanceHistory).filter(GrievanceHistory.grievance_id == grievance_id).first()
        if not ticket:
            raise HTTPException(status_code=404, detail="Grievance not found")

    is_sensitive = bool(getattr(ticket, "sensitive", False) or getattr(ticket, "identity_hiding", False))

    sla_calc = sla_predictor.calculate_sla(
        submission_date_str=ticket.submission_date,
        sla_days=ticket.sla_days,
        category_id=ticket.category_id,
        taluka=ticket.broad_location_taluka,
        department_id=ticket.department_id,
        sensitive=is_sensitive
    )

    suggested_action = sla_predictor.get_suggested_action(
        tier=sla_calc["alert_tier"],
        is_overdue=sla_calc["is_already_breached"],
        days_overdue=sla_calc["days_overdue"],
        category=ticket.category or "Civic Service",
        dept_id=ticket.department_id or "D001"
    )

    target_tier = "OVERDUE" if sla_calc["is_already_breached"] else sla_calc["alert_tier"]

    # Verify if stored pre-mortem matches current computed facts, or regenerate if stale
    if isinstance(ticket, LiveGrievance):
        if target_tier in ("ORANGE", "RED", "OVERDUE"):
            facts_match = sla_predictor.premortem_matches_facts(
                stored_tier=getattr(ticket, "sla_alert_tier", None),
                stored_risk=getattr(ticket, "sla_premortem_risk", None),
                stored_sample_size=getattr(ticket, "sla_premortem_sample_size", None),
                stored_breach_count=getattr(ticket, "sla_premortem_breach_count", None),
                stored_days_elapsed=getattr(ticket, "sla_premortem_days_elapsed", None),
                current_tier=target_tier,
                current_risk=sla_calc["risk"],
                current_sample_size=sla_calc["sample_size"],
                current_breach_count=sla_calc["breach_count"],
                current_days_elapsed=sla_calc.get("days_elapsed", 0.0)
            )
            if not ticket.sla_premortem_explanation or not facts_match:
                pm_res = sla_predictor.generate_premortem_explanation(
                    risk=sla_calc["risk"],
                    sample_size=sla_calc["sample_size"],
                    breach_count=sla_calc["breach_count"],
                    fallback_level=sla_calc["fallback_level_used"],
                    days_elapsed=sla_calc.get("days_elapsed", 0.0),
                    sla_days=sla_calc["sla_days"],
                    tier=target_tier,
                    category=getattr(ticket, "category", None),
                    category_id=getattr(ticket, "category_id", None),
                    taluka=getattr(ticket, "broad_location_taluka", None),
                    department_id=getattr(ticket, "department_id", None),
                    grievance_id=ticket.grievance_id,
                    db=db
                )
                ticket.sla_premortem_explanation = pm_res.get("premortem_explanation")
                ticket.sla_premortem_actor = pm_res.get("premortem_actor")
                ticket.sla_premortem_risk = round(sla_calc["risk"], 4)
                ticket.sla_premortem_sample_size = sla_calc["sample_size"]
                ticket.sla_premortem_breach_count = sla_calc["breach_count"]
                ticket.sla_premortem_days_elapsed = round(sla_calc.get("days_elapsed", 0.0), 2)
                ticket.sla_risk_score = sla_calc["risk"]
                ticket.sla_alert_tier = sla_calc["alert_tier"]
                ticket.sla_breach_risk = sla_calc["sla_breach_risk"]
                ticket.elapsed_ratio = sla_calc["elapsed_ratio"]
                db.commit()
        elif target_tier in ("GREEN", "YELLOW") and not sla_calc["is_already_breached"]:
            if ticket.sla_premortem_explanation:
                ticket.sla_premortem_explanation = None
                ticket.sla_premortem_actor = None
                ticket.sla_premortem_risk = None
                ticket.sla_premortem_sample_size = None
                ticket.sla_premortem_breach_count = None
                ticket.sla_premortem_days_elapsed = None
                db.commit()

    return {
        "grievance_id": ticket.grievance_id,
        "category_id": ticket.category_id,
        "taluka": ticket.broad_location_taluka,
        "department_id": ticket.department_id,
        "sla_days": sla_calc["sla_days"],
        "sla_due_date": sla_calc["sla_due_date"],
        "elapsed_ratio": sla_calc["elapsed_ratio"],
        "hours_remaining": sla_calc["hours_remaining"],
        "base_risk": sla_calc["base_risk"],
        "raw_risk": sla_calc.get("raw_risk", sla_calc["base_risk"]),
        "risk": sla_calc["risk"],
        "alert_tier": sla_calc["alert_tier"],
        "status_label": sla_calc["status_label"],
        "is_already_breached": sla_calc["is_already_breached"],
        "days_overdue": sla_calc["days_overdue"],
        "sample_size": sla_calc["sample_size"],
        "breach_count": sla_calc["breach_count"],
        "fallback_level_used": sla_calc["fallback_level_used"],
        "neutral_prior": sla_calc["neutral_prior"],
        "suggested_action": suggested_action,
        "similar_case_ids": sla_calc.get("case_ids", [])[:5],
        "premortem_explanation": getattr(ticket, "sla_premortem_explanation", None),
        "premortem_actor": getattr(ticket, "sla_premortem_actor", None),
        "label": "ESTIMATE" if not sla_calc["is_already_breached"] else "OVERDUE"
    }

@app.post("/api/sla/premortem/{grievance_id}", response_model=PreMortemResponse)
def get_or_generate_premortem(grievance_id: str, db: Session = Depends(get_db)):
    """
    Phase 4: Pre-Mortem Explanation Generation Endpoint
    ---------------------------------------------------
    - For Orange, Red, or Overdue grievances, generates (or retrieves cached) 2-sentence explanation.
    - Strictly obeys 2 sentences: (1) why delayed based on empirical facts, (2) 1 recommended action.
    - LLM never calculates risk; always labeled ESTIMATE.
    - Green/Yellow returns premortem_generated=False.
    """
    ticket = db.query(LiveGrievance).filter(LiveGrievance.grievance_id == grievance_id).first()
    if not ticket:
        ticket = db.query(GrievanceHistory).filter(GrievanceHistory.grievance_id == grievance_id).first()
        if not ticket:
            raise HTTPException(status_code=404, detail="Grievance not found")

    is_sensitive = bool(getattr(ticket, "sensitive", False) or getattr(ticket, "identity_hiding", False))

    sla_calc = sla_predictor.calculate_sla(
        submission_date_str=ticket.submission_date,
        sla_days=ticket.sla_days,
        category_id=ticket.category_id,
        taluka=ticket.broad_location_taluka,
        department_id=ticket.department_id,
        sensitive=is_sensitive
    )

    tier = "OVERDUE" if sla_calc["is_already_breached"] else sla_calc["alert_tier"]

    # Cache check - return persisted pre-mortem if already generated and facts match
    if (
        isinstance(ticket, LiveGrievance)
        and ticket.sla_premortem_explanation
        and sla_predictor.premortem_matches_facts(
            stored_tier=getattr(ticket, "sla_alert_tier", None),
            stored_risk=getattr(ticket, "sla_premortem_risk", None),
            stored_sample_size=getattr(ticket, "sla_premortem_sample_size", None),
            stored_breach_count=getattr(ticket, "sla_premortem_breach_count", None),
            stored_days_elapsed=getattr(ticket, "sla_premortem_days_elapsed", None),
            current_tier=tier,
            current_risk=sla_calc["risk"],
            current_sample_size=sla_calc["sample_size"],
            current_breach_count=sla_calc["breach_count"],
            current_days_elapsed=sla_calc.get("days_elapsed", 0.0)
        )
    ):
        return {
            "grievance_id": ticket.grievance_id,
            "tier": tier,
            "premortem_explanation": ticket.sla_premortem_explanation,
            "premortem_actor": ticket.sla_premortem_actor,
            "premortem_generated": True,
            "label": "ESTIMATE",
            "computed_facts": {
                "tier": tier,
                "risk": round(sla_calc["risk"], 4),
                "sample_size": sla_calc["sample_size"],
                "breach_count": sla_calc["breach_count"],
                "fallback_level": sla_calc["fallback_level_used"],
                "days_elapsed": round(sla_calc.get("days_elapsed", 0.0), 2),
                "sla_days": sla_calc["sla_days"],
                "category": getattr(ticket, "category", None) or "Civic Service",
                "taluka": getattr(ticket, "broad_location_taluka", None),
                "department_id": getattr(ticket, "department_id", None)
            }
        }

    # Generate pre-mortem explanation (only when not cached or when facts / tier worsened)
    res = sla_predictor.generate_premortem_explanation(
        risk=sla_calc["risk"],
        sample_size=sla_calc["sample_size"],
        breach_count=sla_calc["breach_count"],
        fallback_level=sla_calc["fallback_level_used"],
        days_elapsed=sla_calc.get("days_elapsed", 0.0),
        sla_days=sla_calc["sla_days"],
        tier=tier,
        category=getattr(ticket, "category", None),
        category_id=getattr(ticket, "category_id", None),
        taluka=getattr(ticket, "broad_location_taluka", None),
        department_id=getattr(ticket, "department_id", None),
        grievance_id=ticket.grievance_id,
        db=db
    )

    # If it is a live ticket and pre-mortem was generated, persist to database with generation facts
    if isinstance(ticket, LiveGrievance) and res.get("premortem_generated"):
        ticket.sla_premortem_explanation = res.get("premortem_explanation")
        ticket.sla_premortem_actor = res.get("premortem_actor")
        ticket.sla_premortem_risk = round(sla_calc["risk"], 4)
        ticket.sla_premortem_sample_size = sla_calc["sample_size"]
        ticket.sla_premortem_breach_count = sla_calc["breach_count"]
        ticket.sla_premortem_days_elapsed = round(sla_calc.get("days_elapsed", 0.0), 2)
        ticket.sla_risk_score = sla_calc["risk"]
        ticket.sla_alert_tier = sla_calc["alert_tier"]
        ticket.sla_breach_risk = sla_calc["sla_breach_risk"]
        ticket.elapsed_ratio = sla_calc["elapsed_ratio"]
        db.commit()

    return {
        "grievance_id": ticket.grievance_id,
        "tier": tier,
        "premortem_explanation": res.get("premortem_explanation"),
        "premortem_actor": res.get("premortem_actor"),
        "premortem_generated": res.get("premortem_generated", False),
        "label": "ESTIMATE",
        "computed_facts": res.get("computed_facts")
    }

@app.post("/api/sla/run-scheduler")
def run_sla_scheduler(db: Session = Depends(get_db)):
    """
    Direct Python scheduler invocation:
    Processes ONLY live open grievances in live_grievances.
    De-duplicates alerts (only fires when tier gets worse).
    Fires mock webhooks via /api/work-orders and logs AI_SYSTEM audit events.
    """
    result = sla_predictor.evaluate_and_escalate_live_tickets(
        db=db,
        webhook_dispatcher=dispatch_work_order
    )
    return result

@app.get("/api/sla/backtest")
def get_sla_backtest(
    train_ratio: float = Query(0.75, ge=0.5, le=0.9),
    enable_smoothing: bool = Query(False),
    force_recompute: bool = Query(False)
):
    """
    Phase 3 Proof Page Endpoint:
    Returns the time-split backtest validation results:
    - 75% Train (oldest 372 cases) / 25% Test (newest 124 cases)
    - Zero data leakage (train percentiles & lookup tables only)
    - Day-0 evaluation at ticket creation (u = 0)
    - Precision, recall, F1, warning lead time, alerts/week, confusion matrix
    - Comparative benchmarks against Naive '1-day-left' and 'Always-Breach' baselines
    """
    return sla_predictor.run_backtest(
        train_ratio=train_ratio,
        enable_smoothing=enable_smoothing,
        save_results=True
    )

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

# Mount static frontend build if present
from pathlib import Path
from fastapi.staticfiles import StaticFiles
frontend_dist = Path(__file__).resolve().parent.parent / "frontend" / "dist"
if frontend_dist.exists():
    app.mount("/", StaticFiles(directory=str(frontend_dist), html=True), name="frontend")

if __name__ == "__main__":
    import uvicorn
    uvicorn.run("main:app", host="0.0.0.0", port=8000, reload=True)
