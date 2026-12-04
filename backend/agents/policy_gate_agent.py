import re
from typing import Dict, Any, Optional
from sqlalchemy.orm import Session
from models import Category
from .tracer import trace_step

class PolicyGateAgent:
    """
    Policy Gate Agent:
    - Reads grievance_category_master from SQLite dynamically (never hardcode categories).
    - Enforces hard safety rules:
      1. Never auto-close if sensitive == True, auto_resolution_allowed == False, or confidence < 0.85
         -> force HUMAN_REVIEW_REQUIRED.
      2. Never auto-reject or decide legal liability.
      3. Never delete/silently merge duplicates -> keep every grievance_id.
      4. Mask PII/exact address if identity_hiding == True.
    """

    def __init__(self, db: Optional[Session] = None):
        self.db = db

    def mask_pii(
        self,
        text: str,
        citizen_name: Optional[str] = None,
        citizen_contact: Optional[str] = None,
        locality: Optional[str] = None,
    ) -> Dict[str, str]:
        """Masks PII, phone numbers, exact localities/addresses, and citizen identity."""
        masked_text = text or ""
        # Mask 10-digit phone numbers (Latin and Devanagari digits)
        masked_text = re.sub(r'(?<!\d)(?:\+91[- ]?)?[6789]\d{9}(?!\d)', '[REDACTED_PHONE]', masked_text)
        masked_text = re.sub(r'(?<![०-९])[६७८९][०-९]{9}(?![०-९])', '[REDACTED_PHONE]', masked_text)
        # Mask email addresses
        masked_text = re.sub(r'\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Z|a-z]{2,}\b', '[REDACTED_EMAIL]', masked_text)
        # Mask aadhaar-like 12 digit numbers
        masked_text = re.sub(r'\b\d{4}\s\d{4}\s\d{4}\b', '[REDACTED_AADHAAR]', masked_text)

        # Mask citizen name if present in text
        if citizen_name and len(citizen_name.strip()) >= 3:
            clean_name = citizen_name.strip()
            masked_text = re.sub(re.escape(clean_name), '[REDACTED_NAME]', masked_text, flags=re.IGNORECASE)
            first_token = clean_name.split()[0]
            if len(first_token) >= 4:
                masked_text = re.sub(rf'\b{re.escape(first_token)}\b', '[REDACTED_NAME]', masked_text, flags=re.IGNORECASE)

        # Mask exact locality if present in text (ignore generic placeholders)
        generic_locs = {"district area", "main ward area", "nanded", "unknown"}
        if locality and len(locality.strip()) >= 3 and locality.strip().lower() not in generic_locs:
            clean_loc = locality.strip()
            masked_text = re.sub(re.escape(clean_loc), '[REDACTED_LOCALITY]', masked_text, flags=re.IGNORECASE)

        masked_name = "[ANONYMOUS_CITIZEN]" if citizen_name else None
        masked_contact = "[CONFIDENTIAL_PROTECTED]" if citizen_contact else None

        return {
            "masked_text": masked_text,
            "masked_name": masked_name,
            "masked_contact": masked_contact
        }

    @trace_step(run_type="chain", name="PolicyGate_Evaluate")
    def evaluate(
        self,
        category_id: str,
        ai_confidence: float,
        complaint_text: str,
        citizen_name: Optional[str],
        citizen_contact: Optional[str],
        db: Session,
        evidence: Optional[Dict[str, Any]] = None,
        guard_triggered: Optional[bool] = None,
        guard_signals: Optional[list] = None,
        force_identity_hiding: Optional[bool] = None,
        locality: Optional[str] = None,
    ) -> Dict[str, Any]:
        """
        Dynamically fetches category policy flags from SQLite.
        Enforces safety rules strictly.
        """
        category_obj = db.query(Category).filter(Category.category_id == category_id).first()

        # If category is not in DB or unknown, must route to HUMAN_REVIEW_REQUIRED
        if not category_obj:
            eff_sensitive = bool(guard_triggered)
            eff_identity_hiding = bool(force_identity_hiding) or bool(guard_triggered)
            m_text, m_name, m_contact = complaint_text, citizen_name, citizen_contact
            if eff_identity_hiding:
                pii = self.mask_pii(complaint_text, citizen_name, citizen_contact, locality=locality)
                m_text = pii["masked_text"]
                m_name = pii["masked_name"]
                m_contact = pii["masked_contact"]
            reason_msg = "Category unrecognized in district database; routed for manual officer assessment."
            if guard_triggered:
                sig_text = ", ".join(guard_signals) if guard_signals else "triggered"
                reason_msg += f" Sensitivity safety net: {sig_text}"
            return {
                "policy_gate_status": "HUMAN_REVIEW_REQUIRED",
                "policy_gate_reason": reason_msg,
                "sensitive": eff_sensitive,
                "identity_hiding": eff_identity_hiding,
                "auto_resolution_allowed": False,
                "sla_days": 7,
                "department_id": "D001",
                "masked_text": m_text,
                "masked_name": m_name,
                "masked_contact": m_contact
            }

        cat_sensitive = bool(category_obj.sensitive)
        sensitive = cat_sensitive or bool(guard_triggered)
        identity_hiding = bool(category_obj.identity_hiding) or bool(force_identity_hiding) or bool(guard_triggered)
        auto_resolution_allowed = bool(category_obj.auto_resolution_allowed)
        sla_days = category_obj.sla_days or 7
        dept_id = category_obj.responsible_department_id

        # Hard Rule: Tickets that fell back to District Coordination (D020 / C028 / C029) must never be auto-resolved
        fell_back_to_d020 = (dept_id == "D020") or (category_id in ("C028", "C029"))
        if fell_back_to_d020:
            auto_resolution_allowed = False

        # Hard Rule 4: Identity Hiding / PII Masking
        masked_text = complaint_text
        masked_name = citizen_name
        masked_contact = citizen_contact
        if identity_hiding:
            pii = self.mask_pii(complaint_text, citizen_name, citizen_contact, locality=locality)
            masked_text = pii["masked_text"]
            masked_name = pii["masked_name"]
            masked_contact = pii["masked_contact"]

        # Hard Rule 1 & 2: Policy Gate Decision
        # Never auto-close if sensitive == True, auto_resolution_allowed == False, or confidence < 0.85
        reasons = []
        if cat_sensitive:
            reasons.append("Category flagged as SENSITIVE/confidential in District Master")
        if guard_triggered:
            sig_text = ", ".join(guard_signals) if guard_signals else "triggered"
            reasons.append(f"Sensitivity safety net: {sig_text}")
        if fell_back_to_d020:
            reasons.append("Fallback category routed to District Coordination (D020); manual review required and auto-resolution disabled")
        elif not auto_resolution_allowed:
            reasons.append("Auto-resolution NOT allowed for this category policy")
        if ai_confidence < 0.85:
            reasons.append(f"AI confidence ({round(ai_confidence, 2)}) below safe threshold (0.85)")

        # Evidence-based safety gate: WEAK or NO_PRECEDENT forces HUMAN_REVIEW_REQUIRED
        if evidence:
            verdict = evidence.get("verdict")
            if verdict == "NO_PRECEDENT":
                reasons.append(f"Insufficient historical evidence (NO_PRECEDENT, max similarity {evidence.get('best_similarity', 0.0):.2f} < 0.45)")
            elif verdict == "WEAK":
                reasons.append(f"Weak historical evidence support (WEAK verdict, score {evidence.get('score', 0.0):.2f} < 0.50)")

        if reasons:
            policy_status = "HUMAN_REVIEW_REQUIRED"
            reason_str = "Forced Human Review Required: " + "; ".join(reasons)
        else:
            # Safe routine case
            policy_status = "AUTO_ROUTED"
            reason_str = f"Passed policy gate: non-sensitive, high confidence ({round(ai_confidence, 2)}), auto-routing permitted."
            if evidence and evidence.get("verdict") == "STRONG":
                reason_str += f" Backed by strong historical precedent (evidence score {evidence.get('score')})."

        return {
            "policy_gate_status": policy_status,
            "policy_gate_reason": reason_str,
            "sensitive": sensitive,
            "identity_hiding": identity_hiding,
            "auto_resolution_allowed": auto_resolution_allowed,
            "sla_days": sla_days,
            "department_id": dept_id,
            "masked_text": masked_text,
            "masked_name": masked_name,
            "masked_contact": masked_contact
        }
