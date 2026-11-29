import os
import re
import json
import uuid
import smtplib
from email.message import EmailMessage
from datetime import datetime
from typing import Dict, Any, List, Optional

import httpx
from sqlalchemy.orm import Session

from database import Base, engine
from models import Category, Department, LiveGrievance
from action_models import ActionWebhookLog, ActionNotificationLog
from .audit_logger import AuditLogger
from .tracer import trace_step


class ActionAgent:
    """
    Feature 06 — Real-world Action (Tool Use) / Autonomous Backend Execution:
    - Updates SQLite state directly (status, department_id, resolution_actor / assignee).
    - Resolves designated default_assignee & mock_webhook_id dynamically from CSV-ingested DB.
    - Dispatches webhooks (live EXTERNAL_WEBHOOK_URL if configured in .env, else internal mock).
    - Delivers real-time simulated Email & WhatsApp status updates (multilingual + PII-masked).
    - Uses Gemini 2.5 Flash function-calling when GEMINI_API_KEY is available, with deterministic
      safety-enforced fallback.
    """

    def __init__(self):
        self.api_key = os.getenv("GEMINI_API_KEY", "").strip()
        self.model_name = os.getenv("GEMINI_MODEL", "gemini-2.5-flash")
        self.external_webhook_url = os.getenv("EXTERNAL_WEBHOOK_URL", "").strip()

        # Optional Twilio WhatsApp Sandbox config (falls back to SIMULATED_DELIVERED if unset)
        self.twilio_sid = os.getenv("TWILIO_ACCOUNT_SID", "").strip()
        self.twilio_token = os.getenv("TWILIO_AUTH_TOKEN", "").strip()
        self.twilio_whatsapp_from = os.getenv("TWILIO_WHATSAPP_FROM", "whatsapp:+14155238886").strip()

        # Optional SMTP Email config (falls back to SIMULATED_DELIVERED if unset)
        self.smtp_host = os.getenv("SMTP_HOST", "smtp.gmail.com").strip()
        self.smtp_port = int(os.getenv("SMTP_PORT", "587") or 587)
        self.smtp_user = os.getenv("SMTP_USER", "").strip()
        self.smtp_pass = os.getenv("SMTP_PASS", "").strip()
        self.demo_dept_email_override = os.getenv("DEMO_DEPT_EMAIL_OVERRIDE", "").strip()

        self.client = None
        if self.api_key and not self.api_key.startswith("your_"):
            try:
                from google import genai
                self.client = genai.Client(api_key=self.api_key)
            except Exception as e:
                print(f"[ActionAgent] GenAI client init note: {e}")
                self.client = None

    @staticmethod
    def ensure_tables():
        Base.metadata.create_all(bind=engine)

    def _safe_recipient_contact(self, ticket: LiveGrievance) -> str:
        if ticket.identity_hiding:
            return "[CONFIDENTIAL_MASKED]"
        return ticket.citizen_contact or "Citizen-Portal-Registered"

    def _safe_citizen_name(self, ticket: LiveGrievance) -> str:
        if ticket.identity_hiding:
            return "Citizen (Identity Protected)"
        return ticket.citizen_name or "Citizen"

    def _format_whatsapp_message(
        self,
        ticket: LiveGrievance,
        event_type: str,
        assignee: str,
        language: str = "en",
    ) -> str:
        name = self._safe_citizen_name(ticket)
        gid = ticket.grievance_id
        status = ticket.status
        due = ticket.sla_due_date or f"within {ticket.sla_days} days"

        if language == "mr":
            return (
                f"नमस्कार {name}, तुमची तक्रार ({gid}) नोंदवली/अपडेट झाली आहे.\n"
                f"स्थिती: {status} | विभाग: {ticket.department_id}\n"
                f"जबाबदार अधिकारी: {assignee}\n"
                f"अपेक्षित SLA मुदत: {due}"
            )
        if language == "hi":
            return (
                f"नमस्ते {name}, आपकी शिकायत ({gid}) अपडेट की गई है।\n"
                f"स्थिति: {status} | विभाग: {ticket.department_id}\n"
                f"अधिकारी: {assignee}\n"
                f"अपेक्षित SLA समय: {due}"
            )
        return (
            f"Hello {name}, update on your grievance {gid} ({event_type}):\n"
            f"Status: {status} | Dept: {ticket.department_id}\n"
            f"Assigned To: {assignee}\n"
            f"Target SLA: {due}"
        )

    def assign_department_and_assignee(
        self,
        db: Session,
        ticket: LiveGrievance,
        category_obj: Optional[Category],
        dept_obj: Optional[Department],
    ) -> Dict[str, Any]:
        """Tool 1: Updates SQLite state and assigns designated department assignee."""
        policy_status = ticket.policy_gate_status or "HUMAN_REVIEW_REQUIRED"
        dept_id = (
            (category_obj.responsible_department_id if category_obj else None)
            or ticket.department_id
            or "D001"
        )
        assignee = (
            (category_obj.default_assignee if category_obj and category_obj.default_assignee else None)
            or (f"{dept_obj.department_name} - Duty Officer" if dept_obj else "District Duty Officer")
        )

        # Hard safety rule: never auto-close or auto-route sensitive / human-review cases
        if policy_status == "HUMAN_REVIEW_REQUIRED" or ticket.sensitive:
            ticket.department_id = dept_id
            if ticket.status not in ("Resolved", "Closed", "Reopened - Dispute Under Review"):
                ticket.status = "Pending Review"
            ticket.resolution_actor = f"HUMAN_REVIEW_QUEUE ({assignee})"
            ticket.ai_auto_closed = False
            mode = "HELD_FOR_HUMAN_REVIEW"
        elif policy_status == "AUTO_RESOLVED":
            ticket.department_id = dept_id
            ticket.status = "Resolved"
            ticket.resolution_actor = assignee
            ticket.ai_auto_closed = True
            mode = "AUTO_RESOLVED"
        else:
            ticket.department_id = dept_id
            if ticket.status in ("Open", "Pending Review", "In Progress"):
                ticket.status = "Assigned"
            ticket.resolution_actor = assignee
            mode = "AUTO_ASSIGNED"

        db.commit()
        db.refresh(ticket)

        AuditLogger.log(
            db=db,
            actor="AI_SYSTEM",
            grievance_id=ticket.grievance_id,
            tool_action="TOOL_ASSIGN_DEPARTMENT",
            policy_rule="DYNAMIC_ASSIGNEE_EXECUTION",
            reasoning=f"Mode={mode}. Assigned dept={dept_id}, assignee='{assignee}', status='{ticket.status}'.",
            confidence=ticket.ai_confidence,
            model=self.model_name,
        )
        return {"mode": mode, "department_id": dept_id, "assignee": assignee, "status": ticket.status}

    def dispatch_department_webhook(
        self,
        db: Session,
        ticket: LiveGrievance,
        dept_obj: Optional[Department],
        action_type: str = "WORK_ORDER_DISPATCH",
        assignee: str = "Duty Officer",
    ) -> ActionWebhookLog:
        """Tool 2: Dispatches real HTTP webhook (if EXTERNAL_WEBHOOK_URL set) or internal mock."""
        now_str = datetime.now().strftime("%Y-%m-%d %H:%M:%S")
        mock_webhook_id = (dept_obj.mock_webhook_id if dept_obj and dept_obj.mock_webhook_id else f"MOCK-WEBHOOK-{ticket.department_id or 'D001'}")
        work_order_id = f"WO-{uuid.uuid4().hex[:8].upper()}"

        payload = {
            "work_order_id": work_order_id,
            "mock_webhook_id": mock_webhook_id,
            "action_type": action_type,
            "grievance_id": ticket.grievance_id,
            "department_id": ticket.department_id,
            "department_name": dept_obj.department_name if dept_obj else "District Department",
            "assigned_officer": assignee,
            "category_id": ticket.category_id,
            "priority": ticket.priority,
            "taluka": ticket.broad_location_taluka,
            "locality": "[REDACTED_LOCALITY]" if ticket.identity_hiding else ticket.broad_location_locality,
            "summary": ticket.ai_summary or ticket.complaint_text[:200],
            "policy_gate_status": ticket.policy_gate_status,
            "sla_due_date": ticket.sla_due_date,
            "sla_breach_risk": bool(ticket.sla_breach_risk),
            "incident_group_id": ticket.incident_group_id,
            "timestamp": now_str,
        }

        target_url = self.external_webhook_url or f"mock://district-workflows/{mock_webhook_id}"
        http_status = 200
        exec_mode = "SIMULATED_MOCK"
        resp_body = json.dumps({"accepted": True, "work_order_id": work_order_id, "webhook": mock_webhook_id})

        if self.external_webhook_url:
            try:
                r = httpx.post(self.external_webhook_url, json=payload, timeout=5.0)
                http_status = r.status_code
                resp_body = r.text[:500]
                exec_mode = "LIVE_HTTP"
            except Exception as e:
                http_status = 502
                resp_body = f"External webhook fallback note: {e}"
                exec_mode = "SIMULATED_MOCK"

        log_row = ActionWebhookLog(
            grievance_id=ticket.grievance_id,
            department_id=ticket.department_id,
            mock_webhook_id=mock_webhook_id,
            target_url=target_url,
            action_type=action_type,
            payload_json=json.dumps(payload, ensure_ascii=False),
            http_status=http_status,
            response_body=resp_body,
            execution_mode=exec_mode,
            created_at=now_str,
        )
        db.add(log_row)
        db.commit()
        db.refresh(log_row)

        AuditLogger.log(
            db=db,
            actor="AI_SYSTEM",
            grievance_id=ticket.grievance_id,
            tool_action="TOOL_DISPATCH_WEBHOOK",
            policy_rule="EXTERNAL_WORKFLOW_TRIGGER",
            reasoning=f"Dispatched {action_type} ({exec_mode}, HTTP {http_status}) to {mock_webhook_id}. WorkOrder={work_order_id}.",
            confidence=ticket.ai_confidence,
            model=self.model_name,
        )
        return log_row

    def _normalize_whatsapp_number(self, raw_phone: Optional[str]) -> Optional[str]:
        """Normalizes a phone string into Twilio whatsapp:+E164 format, or None if invalid/masked."""
        if not raw_phone or "[" in raw_phone:
            return None
        digits = re.sub(r"\D", "", raw_phone)
        if len(digits) == 10:
            return f"whatsapp:+91{digits}"
        if len(digits) >= 11:
            return f"whatsapp:+{digits}"
        return None

    def _deliver_whatsapp(self, raw_phone: Optional[str], body: str) -> str:
        """Sends live WhatsApp via Twilio if configured & number is valid, else falls back to SIMULATED_DELIVERED."""
        if not (self.twilio_sid and self.twilio_token):
            return "SIMULATED_DELIVERED"
        to_wa = self._normalize_whatsapp_number(raw_phone)
        if not to_wa:
            return "SIMULATED_DELIVERED"
        try:
            url = f"https://api.twilio.com/2010-04-01/Accounts/{self.twilio_sid}/Messages.json"
            r = httpx.post(
                url,
                auth=(self.twilio_sid, self.twilio_token),
                data={"From": self.twilio_whatsapp_from, "To": to_wa, "Body": body},
                timeout=8.0,
            )
            if 200 <= r.status_code < 300:
                return "LIVE_TWILIO_DELIVERED"
            print(f"[ActionAgent] Twilio fallback (HTTP {r.status_code}): {r.text[:200]}")
        except Exception as e:
            print(f"[ActionAgent] Twilio WhatsApp fallback: {e}")
        return "SIMULATED_DELIVERED"

    def _deliver_email(self, target_email: str, subject: str, body: str) -> tuple[str, str]:
        """
        Sends live email via SMTP if SMTP_USER & SMTP_PASS are set (using DEMO_DEPT_EMAIL_OVERRIDE
        if provided so synthetic *.invalid CSV addresses don't bounce). Falls back to SIMULATED_DELIVERED.
        """
        actual_recipient = self.demo_dept_email_override or target_email
        if not (self.smtp_user and self.smtp_pass):
            return actual_recipient, "SIMULATED_DELIVERED"
        if not actual_recipient or actual_recipient.endswith(".invalid"):
            return actual_recipient, "SIMULATED_DELIVERED"
        try:
            msg = EmailMessage()
            msg["Subject"] = subject
            msg["From"] = self.smtp_user
            msg["To"] = actual_recipient
            msg.set_content(body)
            with smtplib.SMTP(self.smtp_host, self.smtp_port, timeout=8) as server:
                server.starttls()
                server.login(self.smtp_user, self.smtp_pass)
                server.send_message(msg)
            return actual_recipient, "LIVE_SMTP_DELIVERED"
        except Exception as e:
            print(f"[ActionAgent] SMTP Email fallback: {e}")
            return actual_recipient, "SIMULATED_DELIVERED"

    def send_status_notifications(
        self,
        db: Session,
        ticket: LiveGrievance,
        dept_obj: Optional[Department],
        assignee: str,
        event_type: str = "STATUS_UPDATE",
        language: str = "en",
    ) -> List[ActionNotificationLog]:
        """Tool 3: Delivers WhatsApp (citizen) and Email (department/supervisor) via live APIs if configured, else simulated."""
        now_str = datetime.now().strftime("%Y-%m-%d %H:%M:%S")
        created: List[ActionNotificationLog] = []

        # 1. WhatsApp to Citizen (respects PII hiding & citizen's language)
        wa_body = self._format_whatsapp_message(ticket, event_type, assignee, language=language)
        raw_phone_for_send = None if ticket.identity_hiding else ticket.citizen_contact
        wa_status = self._deliver_whatsapp(raw_phone_for_send, wa_body)
        wa_row = ActionNotificationLog(
            grievance_id=ticket.grievance_id,
            channel="WHATSAPP",
            recipient_role="CITIZEN",
            recipient_address=self._safe_recipient_contact(ticket),
            language=language,
            subject=f"Grievance {ticket.grievance_id} Update",
            message_body=wa_body,
            delivery_status=wa_status,
            created_at=now_str,
        )
        db.add(wa_row)
        created.append(wa_row)

        # 2. Email to Department Contact
        dept_email = (dept_obj.contact_email_demo if dept_obj and dept_obj.contact_email_demo else "demo-dept@example.invalid")
        email_subject = f"[{ticket.priority}] Grievance {ticket.grievance_id} — {ticket.category or 'District Issue'} ({ticket.broad_location_taluka})"
        email_body = (
            f"Department: {dept_obj.department_name if dept_obj else ticket.department_id}\n"
            f"Designated Assignee: {assignee}\n"
            f"Policy Gate Status: {ticket.policy_gate_status}\n"
            f"Taluka: {ticket.broad_location_taluka}\n"
            f"SLA Due Date: {ticket.sla_due_date}\n"
            f"Identity Protected: {bool(ticket.identity_hiding)}\n\n"
            f"Normalized Summary:\n{ticket.ai_summary or ticket.complaint_text}"
        )
        logged_email_recipient, email_status = self._deliver_email(dept_email, email_subject, email_body)
        email_row = ActionNotificationLog(
            grievance_id=ticket.grievance_id,
            channel="EMAIL",
            recipient_role="SUPERVISOR" if event_type == "SLA_ESCALATION" else "DEPARTMENT_OFFICER",
            recipient_address=logged_email_recipient,
            language="en",
            subject=email_subject,
            message_body=email_body,
            delivery_status=email_status,
            created_at=now_str,
        )
        db.add(email_row)
        created.append(email_row)

        db.commit()
        for row in created:
            db.refresh(row)

        AuditLogger.log(
            db=db,
            actor="AI_SYSTEM",
            grievance_id=ticket.grievance_id,
            tool_action="TOOL_SEND_NOTIFICATIONS",
            policy_rule="MULTICHANNEL_STATUS_UPDATE",
            reasoning=f"WhatsApp ({language}, {wa_status}) & Email ({logged_email_recipient}, {email_status}) for {event_type}.",
            confidence=ticket.ai_confidence,
            model=self.model_name,
        )
        return created

    def _select_tools_with_gemini(self, ticket: LiveGrievance) -> Dict[str, Any]:
        """Uses Gemini 2.5 Flash function-calling to decide which action tools to run."""
        if not self.client:
            return {"used_llm": False, "selected_tools": ["assign", "webhook", "notify"]}

        def plan_backend_actions(
            assign_department: bool,
            dispatch_webhook: bool,
            send_whatsapp_and_email: bool,
            escalate_sla: bool,
            rationale: str,
        ) -> Dict[str, Any]:
            """Select which autonomous backend tools to execute for a district grievance."""
            return {
                "assign_department": assign_department,
                "dispatch_webhook": dispatch_webhook,
                "send_whatsapp_and_email": send_whatsapp_and_email,
                "escalate_sla": escalate_sla,
                "rationale": rationale,
            }

        try:
            prompt = (
                f"You are the Autonomous Action Executor for District Grievance AI.\n"
                f"Ticket {ticket.grievance_id}: policy_gate_status={ticket.policy_gate_status}, "
                f"sensitive={ticket.sensitive}, priority={ticket.priority}, "
                f"sla_breach_risk={ticket.sla_breach_risk}.\n"
                f"Call `plan_backend_actions` to choose which tools to run. "
                f"Always send status notifications; dispatch webhook if AUTO_ROUTED or SLA risk; "
                f"never auto-close sensitive cases."
            )
            response = self.client.models.generate_content(
                model=self.model_name,
                contents=prompt,
                config={"tools": [plan_backend_actions]},
            )
            if response.function_calls:
                args = dict(response.function_calls[0].args)
                return {"used_llm": True, "plan": args}
        except Exception as e:
            print(f"[ActionAgent] Gemini tool-calling fallback: {e}")

        return {"used_llm": False, "selected_tools": ["assign", "webhook", "notify"]}

    @trace_step(run_type="tool", name="ActionAgent_Execute")
    def execute_for_grievance(
        self,
        db: Session,
        grievance_id: str,
        language: str = "en",
        force_webhook: bool = False,
    ) -> Dict[str, Any]:
        """Runs the complete Feature 06 tool execution pipeline for a grievance."""
        self.ensure_tables()
        ticket = db.query(LiveGrievance).filter(LiveGrievance.grievance_id == grievance_id).first()
        if not ticket:
            raise ValueError(f"Live grievance {grievance_id} not found")

        cat_obj = db.query(Category).filter(Category.category_id == ticket.category_id).first()
        dept_id = (cat_obj.responsible_department_id if cat_obj else None) or ticket.department_id
        dept_obj = db.query(Department).filter(Department.department_id == dept_id).first()

        # Ask Gemini tool-caller (with deterministic safety fallback)
        llm_decision = self._select_tools_with_gemini(ticket)

        # 1. Autonomous DB & Assignee update (always obeys Policy Gate)
        assign_res = self.assign_department_and_assignee(db, ticket, cat_obj, dept_obj)

        # 2. Webhook dispatch (for AUTO_ROUTED, SLA escalation, or explicit force_webhook)
        webhook_row = None
        if (
            force_webhook
            or ticket.policy_gate_status == "AUTO_ROUTED"
            or ticket.sla_breach_risk
        ):
            action_type = "SLA_ESCALATION_DISPATCH" if ticket.sla_breach_risk else "WORK_ORDER_DISPATCH"
            webhook_row = self.dispatch_department_webhook(
                db, ticket, dept_obj, action_type=action_type, assignee=assign_res["assignee"]
            )

        # 3. Simulated WhatsApp & Email Notifications
        event_type = "SLA_ESCALATION" if ticket.sla_breach_risk else assign_res["mode"]
        notif_rows = self.send_status_notifications(
            db, ticket, dept_obj, assignee=assign_res["assignee"], event_type=event_type, language=language
        )

        return {
            "grievance_id": ticket.grievance_id,
            "llm_tool_calling_used": llm_decision.get("used_llm", False),
            "assignment": assign_res,
            "webhook_dispatched": bool(webhook_row),
            "webhook_log_id": webhook_row.webhook_log_id if webhook_row else None,
            "notifications_sent": len(notif_rows),
            "notification_ids": [n.notification_id for n in notif_rows],
        }

    @trace_step(run_type="tool", name="ActionAgent_EscalateSLA")
    def escalate_sla_breaches(self, db: Session) -> Dict[str, Any]:
        """Scans open live tickets with sla_breach_risk == True and triggers escalations."""
        self.ensure_tables()
        at_risk = (
            db.query(LiveGrievance)
            .filter(
                LiveGrievance.sla_breach_risk == True,
                LiveGrievance.status.notin_(["Resolved", "Closed"]),
            )
            .all()
        )
        escalated_ids: List[str] = []
        for ticket in at_risk:
            dept_obj = db.query(Department).filter(Department.department_id == ticket.department_id).first()
            cat_obj = db.query(Category).filter(Category.category_id == ticket.category_id).first()
            assignee = (cat_obj.default_assignee if cat_obj and cat_obj.default_assignee else "Department Supervisor")
            self.dispatch_department_webhook(
                db, ticket, dept_obj, action_type="SLA_ESCALATION_DISPATCH", assignee=assignee
            )
            self.send_status_notifications(
                db, ticket, dept_obj, assignee=assignee, event_type="SLA_ESCALATION", language="en"
            )
            escalated_ids.append(ticket.grievance_id)

        return {"escalated_count": len(escalated_ids), "escalated_grievance_ids": escalated_ids}
