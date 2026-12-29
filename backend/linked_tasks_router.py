"""FastAPI routes for E3 linked tasks and A -> B -> A transfer loop guard."""

from typing import Optional
from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel
from sqlalchemy.orm import Session

from database import get_db
from linked_tasks import (
    can_close_grievance,
    create_task,
    list_tasks_for_department,
    list_tasks_for_grievance,
    transfer_task,
    update_task_status,
)

router = APIRouter(prefix="/api", tags=["Linked Tasks (E3)"])


class TaskCreateIn(BaseModel):
    title: str
    owner_dept: str
    deadline: Optional[str] = None
    depends_on_id: Optional[int] = None
    required: bool = True


class TaskStatusIn(BaseModel):
    status: str


class TaskTransferIn(BaseModel):
    to_dept: str
    reason: str = ""
    changed: bool = False


@router.get("/tasks/department/{dept_id}")
def api_list_dept_tasks(dept_id: str, db: Session = Depends(get_db)):
    return {"department_id": dept_id, "tasks": list_tasks_for_department(db, dept_id)}


@router.get("/grievances/{grievance_id}/tasks")
def api_list_tasks(grievance_id: str, db: Session = Depends(get_db)):
    tasks = list_tasks_for_grievance(db, grievance_id)
    ok, blocking = can_close_grievance(db, grievance_id)
    return {"grievance_id": grievance_id, "tasks": tasks, "can_close": ok, "blocking_task_ids": blocking}


@router.post("/grievances/{grievance_id}/tasks")
def api_create_task(grievance_id: str, body: TaskCreateIn, db: Session = Depends(get_db)):
    return create_task(
        db,
        grievance_id=grievance_id,
        title=body.title,
        owner_dept=body.owner_dept,
        deadline=body.deadline,
        depends_on_id=body.depends_on_id,
        required=body.required,
    )


@router.patch("/tasks/{task_id}/status")
def api_update_task_status(task_id: int, body: TaskStatusIn, db: Session = Depends(get_db)):
    try:
        return update_task_status(db, task_id, body.status)
    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e))


@router.post("/tasks/{task_id}/transfer")
def api_transfer_task(task_id: int, body: TaskTransferIn, db: Session = Depends(get_db)):
    try:
        return transfer_task(db, task_id, to_dept=body.to_dept, reason=body.reason, changed=body.changed)
    except ValueError as e:
        raise HTTPException(status_code=404, detail=str(e))
