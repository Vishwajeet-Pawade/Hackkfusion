"""Tests for E3: linked tasks (READY/BLOCKED, close gate) and A -> B -> A transfer loop stop."""

import pytest
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker

from linked_tasks import (
    can_close_grievance,
    create_task,
    list_tasks_for_grievance,
    transfer_task,
    update_task_status,
)
from models import Base


def _make_db():
    engine = create_engine("sqlite:///:memory:")
    Base.metadata.create_all(bind=engine)
    return sessionmaker(bind=engine)()


def test_road_task_blocked_until_pipe_fixed_and_close_gate():
    db = _make_db()
    pipe = create_task(db, "GRV-E3-001", "Fix water pipe", "D002")
    road = create_task(db, "GRV-E3-001", "Repair road", "D001", depends_on_id=pipe["id"])

    tasks = {t["id"]: t for t in list_tasks_for_grievance(db, "GRV-E3-001")}
    assert tasks[pipe["id"]]["readiness"] == "READY"
    assert tasks[road["id"]]["readiness"] == "BLOCKED"

    # Cannot finish road while pipe is open
    with pytest.raises(ValueError):
        update_task_status(db, road["id"], "DONE")

    # Cannot close grievance yet
    ok, blocking = can_close_grievance(db, "GRV-E3-001")
    assert ok is False
    assert set(blocking) == {pipe["id"], road["id"]}

    # Complete pipe -> road becomes READY
    update_task_status(db, pipe["id"], "DONE")
    tasks = {t["id"]: t for t in list_tasks_for_grievance(db, "GRV-E3-001")}
    assert tasks[road["id"]]["readiness"] == "READY"

    update_task_status(db, road["id"], "DONE")
    ok, blocking = can_close_grievance(db, "GRV-E3-001")
    assert ok is True
    assert blocking == []


def test_transfer_loop_a_b_a_stops_and_assigns_senior():
    db = _make_db()
    t = create_task(db, "GRV-E3-002", "Drain inspection", "D001")

    r1 = transfer_task(db, t["id"], to_dept="D002", reason="Pipe dept", changed=False)
    assert r1["loop_stopped"] is False
    assert r1["assigned_to"] == "D002"

    r2 = transfer_task(db, t["id"], to_dept="D001", reason="Road dept", changed=False)
    assert r2["loop_stopped"] is True
    assert r2["assigned_to"] == "SENIOR_SUPERVISOR"
    assert r2["task"]["status"] == "ESCALATED_SENIOR"
    assert len(r2["history"]) == 2


def test_auto_create_linked_tasks_for_pipe_and_road():
    from linked_tasks import auto_create_linked_tasks
    db = _make_db()
    text = "An underground water pipeline has burst near Station Road, damaging the main road surface."
    created = auto_create_linked_tasks(db, "GRV-E3-AUTO", text, primary_dept="D002")
    assert len(created) == 2
    tasks = list_tasks_for_grievance(db, "GRV-E3-AUTO")
    assert tasks[0]["owner_dept"] == "D002"
    assert tasks[0]["readiness"] == "READY"
    assert tasks[1]["owner_dept"] == "D001"
    assert tasks[1]["readiness"] == "BLOCKED"
    assert tasks[1]["depends_on_id"] == tasks[0]["id"]
    # Re-running does not create duplicates
    auto_create_linked_tasks(db, "GRV-E3-AUTO", text, primary_dept="D002")
    assert len(list_tasks_for_grievance(db, "GRV-E3-AUTO")) == 2


def test_department_officer_sees_linked_tasks_from_other_dept():
    from linked_tasks import auto_create_linked_tasks, list_tasks_for_department
    db = _make_db()
    text = "Burst water pipeline damaged the main road surface."
    auto_create_linked_tasks(db, "GRV-E3-DEPT", text, primary_dept="D002")
    road_tasks = list_tasks_for_department(db, "D001")
    assert len(road_tasks) == 1
    assert road_tasks[0]["grievance_id"] == "GRV-E3-DEPT"
    assert road_tasks[0]["readiness"] == "BLOCKED"
    water_tasks = list_tasks_for_department(db, "D002")
    assert len(water_tasks) == 1
    assert water_tasks[0]["readiness"] == "READY"
