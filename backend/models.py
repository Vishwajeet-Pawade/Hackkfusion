from sqlalchemy import Column, String, Integer, Float, Boolean, Text
from database import Base

class Category(Base):
    __tablename__ = "categories"

    category_id = Column(String, primary_key=True, index=True)
    category = Column(String, nullable=False, index=True)
    subcategory = Column(String, nullable=False)
    responsible_department_id = Column(String, nullable=False, index=True)
    responsible_department = Column(String, nullable=True)
    default_assignee = Column(String, nullable=True)
    sla_days = Column(Integer, nullable=False, default=7)
    sensitive = Column(Boolean, nullable=False, default=False)
    identity_hiding = Column(Boolean, nullable=False, default=False)
    default_priority = Column(String, nullable=False, default="MEDIUM")
    auto_resolution_allowed = Column(Boolean, nullable=False, default=True)
    policy_note = Column(Text, nullable=True)

class Department(Base):
    __tablename__ = "departments"

    department_id = Column(String, primary_key=True, index=True)
    department_name = Column(String, nullable=False, index=True)
    service_scope = Column(Text, nullable=True)
    jurisdiction_type = Column(String, nullable=True)
    jurisdiction_mapping = Column(Text, nullable=True)
    contact_email_demo = Column(String, nullable=True)
    contact_channel = Column(String, nullable=True)
    mock_webhook_id = Column(String, nullable=True)
    is_real_contact = Column(Boolean, nullable=False, default=False)
    notes = Column(Text, nullable=True)

class GrievanceHistory(Base):
    __tablename__ = "grievance_history"

    grievance_id = Column(String, primary_key=True, index=True)
    complaint_text = Column(Text, nullable=False)
    category_id = Column(String, nullable=True, index=True)
    category = Column(String, nullable=True)
    subcategory = Column(String, nullable=True)
    department_id = Column(String, nullable=True, index=True)
    broad_location_taluka = Column(String, nullable=True, index=True)
    broad_location_locality = Column(String, nullable=True)
    submission_date = Column(String, nullable=True)
    resolution_date = Column(String, nullable=True)
    status = Column(String, nullable=False, default="In Progress")
    resolution_text = Column(Text, nullable=True)
    citizen_feedback = Column(String, nullable=True)
    priority = Column(String, nullable=False, default="MEDIUM")
    sla_days = Column(Integer, nullable=False, default=7)
    sensitive = Column(Boolean, nullable=False, default=False)
    identity_hiding = Column(Boolean, nullable=False, default=False)
    resolution_actor = Column(String, nullable=True)
    ai_auto_closed = Column(Boolean, nullable=False, default=False)
    data_origin = Column(String, nullable=True, default="SYNTHETIC_DEMO")

class LiveGrievance(Base):
    __tablename__ = "live_grievances"

    grievance_id = Column(String, primary_key=True, index=True)
    complaint_text = Column(Text, nullable=False)
    category_id = Column(String, nullable=True, index=True)
    category = Column(String, nullable=True)
    subcategory = Column(String, nullable=True)
    department_id = Column(String, nullable=True, index=True)
    broad_location_taluka = Column(String, nullable=True, index=True)
    broad_location_locality = Column(String, nullable=True)
    submission_date = Column(String, nullable=True)
    resolution_date = Column(String, nullable=True)
    status = Column(String, nullable=False, default="In Progress")
    resolution_text = Column(Text, nullable=True)
    citizen_feedback = Column(String, nullable=True)
    priority = Column(String, nullable=False, default="MEDIUM")
    sla_days = Column(Integer, nullable=False, default=7)
    sensitive = Column(Boolean, nullable=False, default=False)
    identity_hiding = Column(Boolean, nullable=False, default=False)
    resolution_actor = Column(String, nullable=True)
    ai_auto_closed = Column(Boolean, nullable=False, default=False)
    data_origin = Column(String, nullable=True, default="LIVE_PORTAL")

    # Live portal fields
    citizen_name = Column(String, nullable=True)
    citizen_contact = Column(String, nullable=True)
    ai_summary = Column(Text, nullable=True)
    sentiment = Column(String, nullable=True)
    ai_confidence = Column(Float, nullable=True)
    policy_gate_status = Column(String, nullable=True) # AUTO_ROUTED, AUTO_RESOLVED, HUMAN_REVIEW_REQUIRED
    policy_gate_reason = Column(Text, nullable=True)
    retrieved_case_ids = Column(Text, nullable=True) # JSON array string
    incident_group_id = Column(String, nullable=True, index=True)
    suggested_incident_id = Column(String, nullable=True)
    sla_due_date = Column(String, nullable=True)
    sla_breach_risk = Column(Boolean, nullable=False, default=False)
    sla_risk_score = Column(Float, nullable=True)
    sla_alert_tier = Column(String, nullable=True, default="GREEN")
    sla_last_alerted_tier = Column(String, nullable=True)
    sla_fallback_level = Column(String, nullable=True)
    sla_sample_size = Column(Integer, nullable=True)
    sla_breach_count = Column(Integer, nullable=True)
    elapsed_ratio = Column(Float, nullable=True)
    sla_premortem_explanation = Column(Text, nullable=True)
    sla_premortem_actor = Column(String, nullable=True)
    sla_premortem_risk = Column(Float, nullable=True)
    sla_premortem_sample_size = Column(Integer, nullable=True)
    sla_premortem_breach_count = Column(Integer, nullable=True)
    sla_premortem_days_elapsed = Column(Float, nullable=True)
    is_overdue = Column(Boolean, nullable=False, default=False)
    dispute_count = Column(Integer, nullable=False, default=0)
    dispute_reason = Column(Text, nullable=True)

class AuditLog(Base):
    __tablename__ = "audit_logs"

    log_id = Column(Integer, primary_key=True, autoincrement=True, index=True)
    grievance_id = Column(String, nullable=True, index=True)
    actor = Column(String, nullable=False) # AI_SYSTEM | HUMAN_OFFICER | CITIZEN
    model = Column(String, nullable=True)
    confidence = Column(Float, nullable=True)
    risk_score = Column(Float, nullable=True) # Distinct empirical delay risk
    sample_size = Column(Integer, nullable=True) # Historical cases sample size
    tool_action = Column(String, nullable=True)
    policy_rule = Column(String, nullable=True)
    reasoning = Column(Text, nullable=True)
    timestamp = Column(String, nullable=False)
