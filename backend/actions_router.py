from typing import Optional, List
from fastapi import APIRouter, Depends, HTTPException, Query
from pydantic import BaseModel
from sqlalchemy.orm import Session
from sqlalchemy import desc

from database import get_db
from action_models import ActionWebhookLog, ActionNotificationLog
from models import LiveGrievance
from agents.action_agent import ActionAgent
from auth import AuthPrincipal, require_roles

router = APIRouter(prefix="/api/actions", tags=["Feature 06 - Agentic Actions"])
action_agent = ActionAgent()


class ExecuteActionRequest(BaseModel):
    language: str = "en"
    force_webhook: bool = False


class WebhookLogOut(BaseModel):
    webhook_log_id: int
    grievance_id: str
    department_id: Optional[str] = None
    mock_webhook_id: Optional[str] = None
    target_url: str
    action_type: str
    payload_json: str
    http_status: int
    response_body: Optional[str] = None
    execution_mode: str
    created_at: str

    class Config:
        from_attributes = True


class NotificationLogOut(BaseModel):
    notification_id: int
    grievance_id: str
    channel: str
    recipient_role: str
    recipient_address: Optional[str] = None
    language: str
    subject: Optional[str] = None
    message_body: str
    delivery_status: str
    created_at: str

    class Config:
        from_attributes = True


@router.post("/execute/{grievance_id}")
def execute_actions(
    grievance_id: str,
    body: ExecuteActionRequest = ExecuteActionRequest(),
    db: Session = Depends(get_db),
    current_user: AuthPrincipal = Depends(require_roles("officer", "admin", "developer")),
):
    """Triggers autonomous assignment, webhook dispatch, and WhatsApp/Email alerts for a ticket."""
    try:
        return action_agent.execute_for_grievance(
            db=db,
            grievance_id=grievance_id,
            language=body.language,
            force_webhook=body.force_webhook,
        )
    except ValueError as e:
        raise HTTPException(status_code=404, detail=str(e))


@router.post("/escalate-sla")
def escalate_sla(
    db: Session = Depends(get_db),
    current_user: AuthPrincipal = Depends(require_roles("officer", "admin", "developer")),
):
    """Dispatches supervisor escalation webhooks and emails for all SLA-at-risk open tickets."""
    return action_agent.escalate_sla_breaches(db=db)


@router.get("/webhooks", response_model=List[WebhookLogOut])
def list_webhooks(
    grievance_id: Optional[str] = None,
    limit: int = Query(50, ge=1, le=200),
    db: Session = Depends(get_db),
    current_user: AuthPrincipal = Depends(require_roles("officer", "admin", "developer")),
):
    action_agent.ensure_tables()
    q = db.query(ActionWebhookLog)
    if grievance_id:
        q = q.filter(ActionWebhookLog.grievance_id == grievance_id)
    rows = q.order_by(desc(ActionWebhookLog.webhook_log_id)).limit(limit).all()
    if current_user.role == "developer":
        protected_ids = {
            t.grievance_id
            for t in db.query(LiveGrievance).filter(
                (LiveGrievance.sensitive == True) | (LiveGrievance.identity_hiding == True)
            ).all()
        }
        for r in rows:
            if r.grievance_id in protected_ids:
                r.payload_json = '{"masked_for_developer": true}'
    return rows


@router.get("/notifications", response_model=List[NotificationLogOut])
def list_notifications(
    grievance_id: Optional[str] = None,
    channel: Optional[str] = None,
    limit: int = Query(50, ge=1, le=200),
    db: Session = Depends(get_db),
    current_user: AuthPrincipal = Depends(require_roles("officer", "admin", "developer")),
):
    action_agent.ensure_tables()
    q = db.query(ActionNotificationLog)
    if grievance_id:
        q = q.filter(ActionNotificationLog.grievance_id == grievance_id)
    if channel:
        q = q.filter(ActionNotificationLog.channel == channel.upper())
    rows = q.order_by(desc(ActionNotificationLog.notification_id)).limit(limit).all()
    if current_user.role == "developer":
        protected_ids = {
            t.grievance_id
            for t in db.query(LiveGrievance).filter(
                (LiveGrievance.sensitive == True) | (LiveGrievance.identity_hiding == True)
            ).all()
        }
        for r in rows:
            if r.grievance_id in protected_ids:
                r.recipient_address = "[CONFIDENTIAL_MASKED]"
    return rows
