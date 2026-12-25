import asyncio
import threading
import time
from datetime import datetime, timedelta
import pytest
from fastapi.testclient import TestClient

from models import LiveGrievance, AuditLog, SchedulerLock
from agents.sla_predictor import SLAPredictor
from agents.audit_logger import AuditLogger
from main import app, dispatch_work_order
import main
import sla_worker
import database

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
    """Verifies that concurrent scheduler loops cannot be started in the worker."""
    async def run_check():
        sla_worker._is_scheduler_loop_active = True
        try:
            task = asyncio.create_task(sla_worker.periodic_sla_scheduler())
            done, _ = await asyncio.wait([task], timeout=1.0)
            assert task in done, "Duplicate scheduler loop did not exit immediately!"
        finally:
            sla_worker._is_scheduler_loop_active = False

    asyncio.run(run_check())


def test_api_process_does_not_start_scheduler_loop():
    """Verifies the API module no longer owns or starts the periodic scheduler loop."""
    assert not hasattr(main, "periodic_sla_scheduler")
    assert not hasattr(main, "_scheduler_task")


def test_tier_worsening_alert_fires_once_and_second_sweep_sends_nothing(db_session):
    """A tier-worsening alert fires exactly once; a repeat sweep at the same tier sends nothing."""
    predictor = SLAPredictor(db=db_session)
    t0 = datetime(2026, 11, 1, 0, 0, 0)
    test_id = "TEST-ONCE-005"

    # C025 / Mudkhed / D015 has L1 base risk 2/5 = 0.4000 (GREEN on Day 0, SLA 7 days)
    ticket = LiveGrievance(
        grievance_id=test_id,
        complaint_text="Ration shop service delay in Mudkhed",
        category_id="C025",
        category="Food and Civil Supplies",
        department_id="D015",
        broad_location_taluka="Mudkhed",
        submission_date=t0.strftime("%Y-%m-%d %H:%M:%S"),
        status="In Progress",
        sla_days=7,
        priority="MEDIUM",
        data_origin="LIVE_PORTAL",
    )
    db_session.add(ticket)
    db_session.commit()

    dispatched = []
    def mock_dispatcher(wo, db=None):
        if wo.grievance_id == test_id:
            dispatched.append(wo)
        return {"status": "DISPATCHED"}

    # Day 0: GREEN -> no alert
    r0 = sla_worker.run_sla_sweep_with_lock(
        session_factory=database.SessionLocal,
        predictor=predictor,
        webhook_dispatcher=mock_dispatcher,
        lock_name="test_once_lock",
        as_of=t0,
    )
    assert r0["status"] == "COMPLETED"
    assert len(dispatched) == 0

    # Day 5 (u = 5/7): worsens into elevated tier -> fires exactly once
    t_worse = t0 + timedelta(days=5)
    r1 = sla_worker.run_sla_sweep_with_lock(
        session_factory=database.SessionLocal,
        predictor=predictor,
        webhook_dispatcher=mock_dispatcher,
        lock_name="test_once_lock",
        as_of=t_worse,
    )
    assert r1["status"] == "COMPLETED"
    assert len(dispatched) == 1

    # Second sweep at same timestamp -> sends nothing
    r2 = sla_worker.run_sla_sweep_with_lock(
        session_factory=database.SessionLocal,
        predictor=predictor,
        webhook_dispatcher=mock_dispatcher,
        lock_name="test_once_lock",
        as_of=t_worse,
    )
    assert r2["status"] == "COMPLETED"
    assert len(dispatched) == 1


def test_two_workers_never_run_sweep_together():
    """Two concurrent workers contend for the same DB lease lock; exactly one runs."""
    lock_name = "test_concurrent_workers_lock"
    entered = threading.Event()
    release = threading.Event()
    state_lock = threading.Lock()
    active = 0
    max_active = 0
    runs = 0

    class BlockingPredictor:
        def evaluate_and_escalate_live_tickets(self, db, webhook_dispatcher=None, as_of=None):
            nonlocal active, max_active, runs
            with state_lock:
                active += 1
                runs += 1
                max_active = max(max_active, active)
            entered.set()
            release.wait(timeout=3.0)
            with state_lock:
                active -= 1
            return {
                "status": "COMPLETED",
                "timestamp": "2026-12-25 00:00:00",
                "live_tickets_evaluated": 0,
                "alerts_dispatched_count": 0,
                "deduplicated_count": 0,
                "alerts": [],
            }

    pred = BlockingPredictor()

    async def run_two():
        t1 = asyncio.create_task(
            asyncio.to_thread(
                sla_worker.run_sla_sweep_with_lock,
                session_factory=database.SessionLocal,
                predictor=pred,
                lock_name=lock_name,
                owner_id="worker-A",
                lease_seconds=60.0,
            )
        )
        # Wait until worker-A holds the lock and is inside the sweep
        assert await asyncio.to_thread(entered.wait, 3.0)
        res2 = await asyncio.to_thread(
            sla_worker.run_sla_sweep_with_lock,
            session_factory=database.SessionLocal,
            predictor=pred,
            lock_name=lock_name,
            owner_id="worker-B",
            lease_seconds=60.0,
        )
        release.set()
        res1 = await t1
        return res1, res2

    r1, r2 = asyncio.run(run_two())
    assert {r1["status"], r2["status"]} == {"COMPLETED", "SKIPPED_LOCKED"}
    assert runs == 1
    assert max_active == 1


def test_expired_scheduler_lock_is_reclaimed(db_session):
    """A crashed worker's expired lock row is taken over cleanly and deleted after sweep."""
    lock_name = "test_expired_lock"
    sla_worker.ensure_scheduler_lock_table(database.engine)
    db_session.query(SchedulerLock).filter(SchedulerLock.lock_name == lock_name).delete()
    db_session.add(
        SchedulerLock(
            lock_name=lock_name,
            owner_id="crashed-worker",
            acquired_at=time.time() - 600.0,
            expires_at=time.time() - 10.0,
        )
    )
    db_session.commit()

    predictor = SLAPredictor(db=db_session)
    res = sla_worker.run_sla_sweep_with_lock(
        session_factory=database.SessionLocal,
        predictor=predictor,
        lock_name=lock_name,
        owner_id="healthy-worker",
        lease_seconds=60.0,
    )
    assert res["status"] == "COMPLETED"
    db_session.expire_all()
    assert db_session.query(SchedulerLock).filter(SchedulerLock.lock_name == lock_name).first() is None


def test_run_scheduler_endpoint_respects_db_lock(db_session, officer_headers):
    """POST /api/sla/run-scheduler skips with SKIPPED_LOCKED when another worker holds the lock."""
    sla_worker.ensure_scheduler_lock_table(database.engine)
    owner = sla_worker.try_acquire_scheduler_lock(
        db_session,
        lock_name=sla_worker.DEFAULT_LOCK_NAME,
        owner_id="external-worker-test",
        lease_seconds=60.0,
    )
    assert owner == "external-worker-test"
    client = TestClient(app)
    try:
        resp = client.post("/api/sla/run-scheduler", headers=officer_headers)
        assert resp.status_code == 200, resp.text
        body = resp.json()
        assert body["status"] == "SKIPPED_LOCKED"
    finally:
        sla_worker.release_scheduler_lock(db_session, owner, lock_name=sla_worker.DEFAULT_LOCK_NAME)
