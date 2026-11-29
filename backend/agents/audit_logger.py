from datetime import datetime
from typing import Optional
from sqlalchemy.orm import Session
from models import AuditLog

class AuditLogger:
    """
    Audit Logger:
    Every step writes an AI_SYSTEM, HUMAN_OFFICER, or CITIZEN entry into the audit_logs table.
    """

    @staticmethod
    def log(
        db: Session,
        actor: str,
        grievance_id: Optional[str],
        tool_action: str,
        policy_rule: str,
        reasoning: str,
        confidence: Optional[float] = None,
        model: str = "gemini-3.1-flash-lite"
    ) -> AuditLog:
        now_str = datetime.now().strftime("%Y-%m-%d %H:%M:%S")
        entry = AuditLog(
            grievance_id=grievance_id,
            actor=actor,
            model=model,
            confidence=confidence,
            tool_action=tool_action,
            policy_rule=policy_rule,
            reasoning=reasoning,
            timestamp=now_str
        )
        db.add(entry)
        db.commit()
        db.refresh(entry)
        return entry
