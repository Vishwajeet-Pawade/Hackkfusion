"""
E3: Linked tasks under one grievance (owner, deadline, status, depends_on)
with READY/BLOCKED computation, close-gate check, and A -> B -> A transfer loop detection.
"""

from datetime import datetime
from typing import Any, Dict, List, Optional, Tuple

from sqlalchemy import text
from sqlalchemy.orm import Session

from agents.audit_logger import AuditLogger


def ensure_task_tables(db: Session) -> None:
    db.execute(
        text(
            """
            CREATE TABLE IF NOT EXISTS grievance_tasks (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                grievance_id TEXT NOT NULL,
                title TEXT NOT NULL,
                owner_dept TEXT NOT NULL,
                deadline TEXT,
                status TEXT NOT NULL DEFAULT 'OPEN',
                depends_on_id INTEGER,
                required INTEGER NOT NULL DEFAULT 1,
                created_at TEXT NOT NULL
            )
            """
        )
    )
    db.execute(
        text(
            """
            CREATE TABLE IF NOT EXISTS grievance_task_transfers (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                task_id INTEGER NOT NULL,
                from_dept TEXT NOT NULL,
                to_dept TEXT NOT NULL,
                reason TEXT,
                changed INTEGER NOT NULL DEFAULT 0,
                loop_stopped INTEGER NOT NULL DEFAULT 0,
                created_at TEXT NOT NULL
            )
            """
        )
    )
    db.commit()


def create_task(
    db: Session,
    grievance_id: str,
    title: str,
    owner_dept: str,
    deadline: Optional[str] = None,
    depends_on_id: Optional[int] = None,
    required: bool = True,
) -> Dict[str, Any]:
    ensure_task_tables(db)
    now_str = datetime.now().strftime("%Y-%m-%d %H:%M:%S")
    res = db.execute(
        text(
            """
            INSERT INTO grievance_tasks (grievance_id, title, owner_dept, deadline, status, depends_on_id, required, created_at)
            VALUES (:g, :t, :o, :d, 'OPEN', :dep, :req, :c)
            """
        ),
        {
            "g": grievance_id,
            "t": title.strip(),
            "o": owner_dept.strip(),
            "d": deadline,
            "dep": depends_on_id,
            "req": 1 if required else 0,
            "c": now_str,
        },
    )
    db.commit()
    task_id = res.lastrowid
    return get_task(db, task_id)


def get_task(db: Session, task_id: int) -> Optional[Dict[str, Any]]:
    ensure_task_tables(db)
    row = db.execute(
        text(
            """
            SELECT id, grievance_id, title, owner_dept, deadline, status, depends_on_id, required, created_at
            FROM grievance_tasks WHERE id = :id
            """
        ),
        {"id": task_id},
    ).fetchone()
    if not row:
        return None
    return {
        "id": row[0],
        "grievance_id": row[1],
        "title": row[2],
        "owner_dept": row[3],
        "deadline": row[4],
        "status": row[5],
        "depends_on_id": row[6],
        "required": bool(row[7]),
        "created_at": row[8],
    }


def list_tasks_for_grievance(db: Session, grievance_id: str) -> List[Dict[str, Any]]:
    ensure_task_tables(db)
    rows = db.execute(
        text(
            """
            SELECT id, grievance_id, title, owner_dept, deadline, status, depends_on_id, required, created_at
            FROM grievance_tasks WHERE grievance_id = :g ORDER BY id ASC
            """
        ),
        {"g": grievance_id},
    ).fetchall()
    by_id = {r[0]: r[5] for r in rows}
    out: List[Dict[str, Any]] = []
    for r in rows:
        dep_id = r[6]
        status = r[5]
        if status == "DONE":
            readiness = "DONE"
        elif dep_id is not None and by_id.get(dep_id) != "DONE":
            readiness = "BLOCKED"
        else:
            readiness = "READY"
        out.append(
            {
                "id": r[0],
                "grievance_id": r[1],
                "title": r[2],
                "owner_dept": r[3],
                "deadline": r[4],
                "status": status,
                "depends_on_id": dep_id,
                "required": bool(r[7]),
                "readiness": readiness,
                "created_at": r[8],
            }
        )
    return out


def list_tasks_for_department(db: Session, owner_dept: str) -> List[Dict[str, Any]]:
    """List all linked tasks owned by a specific department, with READY/BLOCKED/DONE status."""
    ensure_task_tables(db)
    rows = db.execute(
        text(
            """
            SELECT id, grievance_id, title, owner_dept, deadline, status, depends_on_id, required, created_at
            FROM grievance_tasks WHERE owner_dept = :o ORDER BY id DESC
            """
        ),
        {"o": owner_dept.strip()},
    ).fetchall()
    out: List[Dict[str, Any]] = []
    for r in rows:
        dep_id = r[6]
        status = r[5]
        if status == "DONE":
            readiness = "DONE"
        elif dep_id is not None:
            dep = get_task(db, dep_id)
            readiness = "BLOCKED" if (dep and dep["status"] != "DONE") else "READY"
        else:
            readiness = "READY"
        out.append(
            {
                "id": r[0],
                "grievance_id": r[1],
                "title": r[2],
                "owner_dept": r[3],
                "deadline": r[4],
                "status": status,
                "depends_on_id": dep_id,
                "required": bool(r[7]),
                "readiness": readiness,
                "created_at": r[8],
            }
        )
    return out


def update_task_status(db: Session, task_id: int, new_status: str) -> Dict[str, Any]:
    ensure_task_tables(db)
    task = get_task(db, task_id)
    if not task:
        raise ValueError(f"Task {task_id} not found.")
    norm = new_status.strip().upper()
    if norm == "DONE" and task["depends_on_id"] is not None:
        dep = get_task(db, task["depends_on_id"])
        if dep and dep["status"] != "DONE":
            raise ValueError(f"Task {task_id} is BLOCKED until task {dep['id']} ({dep['title']}) is DONE.")
    db.execute(
        text("UPDATE grievance_tasks SET status = :s WHERE id = :id"),
        {"s": norm, "id": task_id},
    )
    db.commit()
    updated = get_task(db, task_id)
    if norm == "DONE":
        # Notify the next dependent department officer that their part is now READY
        next_rows = db.execute(
            text(
                """
                SELECT id, owner_dept, title, deadline
                FROM grievance_tasks
                WHERE depends_on_id = :dep AND status != 'DONE'
                """
            ),
            {"dep": task_id},
        ).fetchall()
        for nr in next_rows:
            next_id, next_dept, next_title, next_deadline = nr[0], nr[1], nr[2], nr[3]
            AuditLogger.log(
                db=db,
                actor="AI_SYSTEM",
                grievance_id=task["grievance_id"],
                tool_action="MIX_TASK_NEXT_OFFICER_READY",
                policy_rule="E3_SEQUENTIAL_HANDOFF_NOTIFICATION",
                reasoning=(
                    f"Task #{task_id} ({task['owner_dept']}) marked DONE. "
                    f"Next task #{next_id} for {next_dept} ('{next_title}') is now READY "
                    f"(due {next_deadline or 'TBD'}). Officer {next_dept} notified."
                ),
                confidence=None,
                model="linked-task-handoff-v1",
            )
            if updated is not None:
                updated["next_notified_dept"] = next_dept
    return updated


def can_close_grievance(db: Session, grievance_id: str) -> Tuple[bool, List[int]]:
    tasks = list_tasks_for_grievance(db, grievance_id)
    incomplete = [t["id"] for t in tasks if t["required"] and t["status"] != "DONE"]
    return (len(incomplete) == 0, incomplete)


def get_transfer_history(db: Session, task_id: int) -> List[Dict[str, Any]]:
    ensure_task_tables(db)
    rows = db.execute(
        text(
            """
            SELECT id, task_id, from_dept, to_dept, reason, changed, loop_stopped, created_at
            FROM grievance_task_transfers WHERE task_id = :t ORDER BY id ASC
            """
        ),
        {"t": task_id},
    ).fetchall()
    return [
        {
            "id": r[0],
            "task_id": r[1],
            "from_dept": r[2],
            "to_dept": r[3],
            "reason": r[4],
            "changed": bool(r[5]),
            "loop_stopped": bool(r[6]),
            "created_at": r[7],
        }
        for r in rows
    ]


def transfer_task(
    db: Session,
    task_id: int,
    to_dept: str,
    reason: str = "",
    changed: bool = False,
    senior_owner: str = "SENIOR_SUPERVISOR",
) -> Dict[str, Any]:
    ensure_task_tables(db)
    task = get_task(db, task_id)
    if not task:
        raise ValueError(f"Task {task_id} not found.")
    from_dept = task["owner_dept"]
    target = to_dept.strip()
    now_str = datetime.now().strftime("%Y-%m-%d %H:%M:%S")

    # Check A -> B -> A loop when task is unchanged
    history = get_transfer_history(db, task_id)
    visited = {h["from_dept"] for h in history}
    loop_detected = (not changed) and (target in visited)

    if loop_detected:
        assigned = senior_owner
        new_status = "ESCALATED_SENIOR"
        db.execute(
            text("UPDATE grievance_tasks SET owner_dept = :o, status = :s WHERE id = :id"),
            {"o": assigned, "s": new_status, "id": task_id},
        )
        db.execute(
            text(
                """
                INSERT INTO grievance_task_transfers (task_id, from_dept, to_dept, reason, changed, loop_stopped, created_at)
                VALUES (:t, :f, :to, :r, 0, 1, :c)
                """
            ),
            {"t": task_id, "f": from_dept, "to": assigned, "r": reason or "A->B->A loop stopped", "c": now_str},
        )
        AuditLogger.log(
            db=db,
            actor="AI_SYSTEM",
            grievance_id=task["grievance_id"],
            tool_action="TASK_TRANSFER_LOOP_STOPPED",
            policy_rule="E3_NO_PING_PONG_TRANSFER",
            reasoning=(
                f"Unchanged task #{task_id} attempted return {from_dept} -> {target} (already visited). "
                f"Stopped transfer loop and assigned to {assigned}."
            ),
            confidence=None,
            model="task-loop-guard-v1",
        )
        db.commit()
        return {
            "task": get_task(db, task_id),
            "loop_stopped": True,
            "assigned_to": assigned,
            "history": get_transfer_history(db, task_id),
        }

    db.execute(
        text("UPDATE grievance_tasks SET owner_dept = :o WHERE id = :id"),
        {"o": target, "id": task_id},
    )
    db.execute(
        text(
            """
            INSERT INTO grievance_task_transfers (task_id, from_dept, to_dept, reason, changed, loop_stopped, created_at)
            VALUES (:t, :f, :to, :r, :ch, 0, :c)
            """
        ),
        {"t": task_id, "f": from_dept, "to": target, "r": reason, "ch": 1 if changed else 0, "c": now_str},
    )
    db.commit()
    return {
        "task": get_task(db, task_id),
        "loop_stopped": False,
        "assigned_to": target,
        "history": get_transfer_history(db, task_id),
    }


def auto_create_linked_tasks(
    db: Session,
    grievance_id: str,
    text_blob: str,
    primary_dept: str = "D002",
) -> List[Dict[str, Any]]:
    """
    Dynamically detects all departments mentioned in a complaint, assigns each
    a sub-complaint task with its SLA deadline, and chains them from HIGHEST SLA
    (runs first / READY) to LOWEST SLA (BLOCKED until previous dept marks DONE).
    No-op if tasks already exist or only 1 department is involved.
    """
    from datetime import timedelta
    ensure_task_tables(db)
    existing = list_tasks_for_grievance(db, grievance_id)
    if existing:
        return existing
    low = (text_blob or "").lower()

    dept_specs = [
        ("D002", ("water pipe", "pipeline", "water leak", "leaking water", "pipe burst", "water main", "water supply"), "Resolve water supply / pipeline issue", 5),
        ("D004", ("drain", "sewer", "gutter", "sewage", "waterlogging"), "Clear / repair drainage or sewer line", 4),
        ("D003", ("electric pole", "power line", "live wire", "transformer", "electricity", "cable"), "Secure / repair electrical infrastructure", 3),
        ("D005", ("garbage", "waste", "trash", "dumping", "sanitation"), "Clear garbage / sanitation issue", 2),
        ("D006", ("hospital", "clinic", "health", "medical", "mosquito", "rabies"), "Address public health hazard", 3),
        ("D007", ("streetlight", "street light", "lamp post", "dark street"), "Repair / restore streetlight", 2),
        ("D016", ("police", "safety", "harassment", "bribe", "corruption", "threat"), "Investigate safety / enforcement matter", 4),
        ("D001", ("road", "pothole", "resurface", "asphalt", "street surface", "footpath"), "Repair / resurface damaged road", 2),
    ]

    matched = [
        (dept_id, title, sla_days)
        for dept_id, kws, title, sla_days in dept_specs
        if any(kw in low for kw in kws)
    ]
    if len(matched) < 2:
        return []

    # Sort highest SLA first -> lowest SLA last, chaining depends_on_id sequentially
    matched.sort(key=lambda item: item[2], reverse=True)
    now = datetime.now()
    created: List[Dict[str, Any]] = []
    prev_id: Optional[int] = None
    for dept_id, title, sla_days in matched:
        deadline_str = (now + timedelta(days=sla_days)).strftime("%Y-%m-%d %H:%M:%S")
        t = create_task(
            db,
            grievance_id=grievance_id,
            title=title,
            owner_dept=dept_id,
            deadline=deadline_str,
            depends_on_id=prev_id,
        )
        created.append(t)
        prev_id = t["id"]
    return created
