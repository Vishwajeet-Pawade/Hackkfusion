import asyncio
from datetime import datetime, timedelta
import pytest
from fastapi.testclient import TestClient

from models import LiveGrievance, AuditLog
from agents.sla_predictor import SLAPredictor
from agents.audit_logger import AuditLogger
from main import app, periodic_sla_scheduler, dispatch_work_order
import main

def test_audit_log_honesty_and_separate_fields(db_session):
    """Verifies model is 'sla-empirical-baseline-v1' and risk/sample_size are logged separately."""
    predictor = SLAPredictor(db=db_session)
    now = datetime.now()
    sub_date = (now - timedelta(days=6)).strftime("%Y-%m-%d %H:%M:%S")
    test_id = "TEST-HONESTY-001"
    
    ticket = LiveGrievance(
        grievance_id=test_id,
        complaint_text="Road collapsed with severe crater in Mahur",
        category_id="C001",
        category="Roads & Infrastructure",
        department_id="D001",
        broad_location_taluka="Mahur",
        submission_date=sub_date,
        status="In Progress",
        sla_days=7,
        priority="HIGH",
        data_origin="LIVE_PORTAL"
    )
    db_session.add(ticket)
    db_session.commit()

    predictor.evaluate_and_escalate_live_tickets(db=db_session, webhook_dispatcher=dispatch_work_order, as_of=now)
    
    audit = db_session.query(AuditLog).filter(
        AuditLog.grievance_id == test_id,
        AuditLog.tool_action == "SLA_BREACH_RISK_ALERT"
    ).first()

    assert audit is not None, "Audit log entry was not created!"
    assert audit.model == "sla-empirical-baseline-v1"
    assert audit.actor == "AI_SYSTEM"
    assert audit.risk_score is not None
    assert 0.0 <= audit.risk_score <= 1.0
    assert audit.sample_size is not None
    assert audit.sample_size > 0
    assert "STATISTICAL DELAY RISK" in audit.reasoning

def test_db_persistence_and_restart_immunity(db_session):
    """Verifies that alert state is saved in DB and app restart sends zero duplicate webhooks."""
    now = datetime.now()
    sub_date = (now - timedelta(days=5)).strftime("%Y-%m-%d %H:%M:%S")
    test_id = "TEST-RESTART-002"
    
    ticket = LiveGrievance(
        grievance_id=test_id,
        complaint_text="Water pipeline burst causing flood in Mudkhed",
        category_id="C004",
        category="Water Supply",
        department_id="D002",
        broad_location_taluka="Mudkhed",
        submission_date=sub_date,
        status="In Progress",
        sla_days=7,
        priority="HIGH",
        data_origin="LIVE_PORTAL"
    )
    db_session.add(ticket)
    db_session.commit()

    # Pass 1: Alert fires
    predictor1 = SLAPredictor(db=db_session)
    predictor1.evaluate_and_escalate_live_tickets(db=db_session, webhook_dispatcher=dispatch_work_order, as_of=now)
    db_session.refresh(ticket)
    first_tier = ticket.sla_last_alerted_tier
    assert first_tier in ("YELLOW", "ORANGE", "RED")

    # Pass 2: Simulate restart with brand new predictor and session
    predictor2 = SLAPredictor(db=db_session)
    webhooks = []
    def mock_dispatcher(wo, db=None):
        webhooks.append(wo)
        return {"status": "DISPATCHED"}

    predictor2.evaluate_and_escalate_live_tickets(db=db_session, webhook_dispatcher=mock_dispatcher, as_of=now)
    dup = [w for w in webhooks if w.grievance_id == test_id]
    assert len(dup) == 0, "Duplicate webhook dispatched after simulated restart!"

def test_tier_drop_and_re_escalation(db_session, officer_headers):
    """Verifies tier drop on reassignment resets sla_last_alerted_tier for subsequent alert."""
    from main import get_db
    app.dependency_overrides[get_db] = lambda: db_session
    client = TestClient(app)
    try:
        now = datetime.now()
        sub_date = (now - timedelta(days=5)).strftime("%Y-%m-%d %H:%M:%S")
        test_id = "TEST-REASSIGN-003"
        
        ticket = LiveGrievance(
            grievance_id=test_id,
            complaint_text="Streetlight outage in market lane",
            category_id="C002",
            category="Electricity & Power",
            department_id="D003",
            broad_location_taluka="Nanded",
            submission_date=sub_date,
            status="In Progress",
            sla_days=7,
            priority="HIGH",
            data_origin="LIVE_PORTAL"
        )
        db_session.add(ticket)
        db_session.commit()

        predictor = SLAPredictor(db=db_session)
        predictor.evaluate_and_escalate_live_tickets(db=db_session, webhook_dispatcher=dispatch_work_order, as_of=now)
        db_session.refresh(ticket)
        assert ticket.sla_last_alerted_tier in ("YELLOW", "ORANGE", "RED")

        # Reset submission date to today (u=0) and reassign
        ticket.submission_date = now.strftime("%Y-%m-%d %H:%M:%S")
        db_session.commit()

        # Authenticate as D003 officer matching ticket.department_id before reassigning to D001
        from models import User
        from auth import hash_password, create_auth_session, AuthPrincipal
        off_d3 = User(
            user_id="USR-TEST-D3-SCHED",
            role="officer",
            name="D003 Duty Officer",
            username="test_d3_sched",
            department_id="D003",
            password_hash=hash_password("TempPass#123"),
            is_active=True,
            created_by="PYTEST",
            created_at=now.strftime("%Y-%m-%d %H:%M:%S"),
        )
        db_session.merge(off_d3)
        db_session.commit()
        d3_tok = create_auth_session(db_session, AuthPrincipal(user_id=off_d3.user_id, role="officer", name=off_d3.name, username=off_d3.username, department_id="D003"))
        d3_headers = {"Authorization": f"Bearer {d3_tok}"}

        resp = client.patch(f"/api/grievances/{test_id}/assign", headers=d3_headers, json={
            "department_id": "D001",
            "officer_notes": "Fast squad reassignment"
        })
        assert resp.status_code == 200
        db_session.refresh(ticket)
        assert ticket.sla_last_alerted_tier == ticket.sla_alert_tier

        # Advance time by 6 days -> worsens back to alert tier
        later = now + timedelta(days=6)
        re_alerts = []
        def mock_dispatcher(wo, db=None):
            re_alerts.append(wo)
            return {"status": "DISPATCHED"}

        predictor.evaluate_and_escalate_live_tickets(db=db_session, webhook_dispatcher=mock_dispatcher, as_of=later)
        assert len([a for a in re_alerts if a.grievance_id == test_id]) == 1
    finally:
        app.dependency_overrides.pop(get_db, None)

def test_webhook_failure_protection(db_session):
    """Verifies that if webhook fails, ticket is not marked as alerted."""
    now = datetime.now()
    sub_date = (now - timedelta(days=6)).strftime("%Y-%m-%d %H:%M:%S")
    test_id = "TEST-FAIL-004"
    
    ticket = LiveGrievance(
        grievance_id=test_id,
        complaint_text="Water pipeline contamination",
        category_id="C004",
        category="Water Supply",
        department_id="D002",
        broad_location_taluka="Kandhar",
        submission_date=sub_date,
        status="In Progress",
        sla_days=7,
        priority="HIGH",
        data_origin="LIVE_PORTAL"
    )
    db_session.add(ticket)
    db_session.commit()

    predictor = SLAPredictor(db=db_session)
    def failing_dispatcher(wo, db=None):
        if wo.grievance_id == test_id:
            raise ConnectionError("503 Service Unavailable")
        return {"status": "DISPATCHED"}

    predictor.evaluate_and_escalate_live_tickets(db=db_session, webhook_dispatcher=failing_dispatcher, as_of=now)
    db_session.refresh(ticket)
    assert ticket.sla_last_alerted_tier is None, "Marked as alerted despite webhook failure!"

    recovered = []
    def working_dispatcher(wo, db=None):
        if wo.grievance_id == test_id:
            recovered.append(wo)
        return {"status": "DISPATCHED"}

    predictor.evaluate_and_escalate_live_tickets(db=db_session, webhook_dispatcher=working_dispatcher, as_of=now)
    db_session.refresh(ticket)
    assert len(recovered) == 1
    assert ticket.sla_last_alerted_tier is not None

def test_singleton_scheduler_guard():
    """Verifies that concurrent scheduler loops cannot be started."""
    async def run_check():
        main._is_scheduler_loop_active = True
        task = asyncio.create_task(main.periodic_sla_scheduler())
        done, _ = await asyncio.wait([task], timeout=1.0)
        assert task in done, "Duplicate scheduler loop did not exit immediately!"
        main._is_scheduler_loop_active = False

    asyncio.run(run_check())
