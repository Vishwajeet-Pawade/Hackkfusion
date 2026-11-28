import os
from datetime import datetime, timedelta
from typing import Dict, Any, Optional, List
import numpy as np
from sqlalchemy.orm import Session

from models import GrievanceHistory
from .tracer import trace_step

def _get_env_int(name: str, default: int) -> int:
    val = os.getenv(name)
    if val is None:
        return default
    try:
        return int(val)
    except (ValueError, TypeError):
        return default

def _get_env_float(name: str, default: float) -> float:
    val = os.getenv(name)
    if val is None:
        return default
    try:
        return float(val)
    except (ValueError, TypeError):
        return default

# SLA Prediction Configuration (read from environment with safe defaults)
SLA_MIN_CASES = _get_env_int("SLA_MIN_CASES", 5)
SLA_BREACH_RATE_HIGH = _get_env_float("SLA_BREACH_RATE_HIGH", 0.5)
SLA_BREACH_RATE_MED = _get_env_float("SLA_BREACH_RATE_MED", 0.25)

def parse_resolution_days(sub_str: Optional[str], res_str: Optional[str]) -> Optional[int]:
    """Computes days to resolve from submission_date and resolution_date strings."""
    if not sub_str or not res_str:
        return None
    d_sub, d_res = None, None
    for fmt in ("%Y-%m-%d %H:%M:%S", "%Y-%m-%d", "%Y-%m-%dT%H:%M:%S"):
        try:
            d_sub = datetime.strptime(sub_str.split(".")[0].strip(), fmt)
            break
        except ValueError:
            pass
    for fmt in ("%Y-%m-%d %H:%M:%S", "%Y-%m-%d", "%Y-%m-%dT%H:%M:%S"):
        try:
            d_res = datetime.strptime(res_str.split(".")[0].strip(), fmt)
            break
        except ValueError:
            pass
    if d_sub and d_res:
        diff_days = (d_res - d_sub).days
        if diff_days >= 0:
            return diff_days
    return None

def predict_delay(
    category_id: Optional[str],
    sla_days: int,
    db: Session
) -> Dict[str, Any]:
    """
    Proactive SLA prediction from historical resolution records in grievance_history.
    Returns:
        dict: predicted_days (median), breach_rate, n_cases,
              risk ("LIKELY_BREACH" | "AT_RISK" | "ON_TRACK" | "INSUFFICIENT_DATA"),
              reason (plain English explanation)
    """
    sla_days = max(1, sla_days or 7)
    min_cases = _get_env_int("SLA_MIN_CASES", SLA_MIN_CASES)
    breach_high = _get_env_float("SLA_BREACH_RATE_HIGH", SLA_BREACH_RATE_HIGH)
    breach_med = _get_env_float("SLA_BREACH_RATE_MED", SLA_BREACH_RATE_MED)

    if not category_id:
        return {
            "predicted_days": None,
            "breach_rate": None,
            "n_cases": 0,
            "risk": "INSUFFICIENT_DATA",
            "reason": "No category_id provided for historical SLA delay prediction."
        }

    records = db.query(GrievanceHistory).filter(
        GrievanceHistory.category_id == category_id,
        GrievanceHistory.submission_date.isnot(None),
        GrievanceHistory.resolution_date.isnot(None)
    ).all()

    days_list: List[int] = []
    for r in records:
        days = parse_resolution_days(r.submission_date, r.resolution_date)
        if days is not None and days >= 0:
            days_list.append(days)

    n_cases = len(days_list)
    if n_cases < min_cases:
        return {
            "predicted_days": None,
            "breach_rate": None,
            "n_cases": n_cases,
            "risk": "INSUFFICIENT_DATA",
            "reason": f"Insufficient historical resolution data for category {category_id} ({n_cases} resolved case(s) found, minimum required: {min_cases})."
        }

    median_val = float(np.median(days_list))
    predicted_days = round(median_val, 1)
    breaches = sum(1 for d in days_list if d > sla_days)
    breach_rate = round(breaches / n_cases, 3)

    if median_val > sla_days or breach_rate >= breach_high:
        risk = "LIKELY_BREACH"
    elif breach_rate >= breach_med:
        risk = "AT_RISK"
    else:
        risk = "ON_TRACK"

    pct_str = f"{int(round(breach_rate * 100))}%"
    med_str = f"{int(predicted_days)}" if predicted_days.is_integer() else f"{predicted_days}"
    reason = (
        f"Predicted from {n_cases} resolved past cases of this category: "
        f"median {med_str} days vs SLA {sla_days} days; {pct_str} exceeded the SLA ({risk})."
    )

    return {
        "predicted_days": predicted_days,
        "breach_rate": breach_rate,
        "n_cases": n_cases,
        "risk": risk,
        "reason": reason
    }

class SLAPredictor:
    """
    SLA Monitor / Predictor:
    - Compares elapsed time against sla_days and historical resolution durations.
    - Flags sla_breach_risk = True if elapsed time >= 75% of sla_days OR risk == 'LIKELY_BREACH'.
    - Computes exact sla_due_date and proactive delay prediction.
    """

    def predict_delay(
        self,
        category_id: Optional[str],
        sla_days: int,
        db: Session
    ) -> Dict[str, Any]:
        return predict_delay(category_id=category_id, sla_days=sla_days, db=db)

    @trace_step(run_type="chain", name="SLAPredictor_Calculate")
    def calculate_sla(
        self,
        submission_date_str: Optional[str],
        sla_days: int,
        predicted_risk: Optional[str] = None,
        category_id: Optional[str] = None,
        db: Optional[Session] = None
    ) -> Dict[str, Any]:
        sla_days = max(1, sla_days or 7)

        now = datetime.now()
        sub_date = now
        if submission_date_str:
            for fmt in ("%Y-%m-%d %H:%M:%S", "%Y-%m-%d", "%Y-%m-%dT%H:%M:%S"):
                try:
                    sub_date = datetime.strptime(submission_date_str.split(".")[0], fmt)
                    break
                except ValueError:
                    pass

        due_date = sub_date + timedelta(days=sla_days)
        total_seconds = sla_days * 24 * 3600
        elapsed_seconds = max(0, (now - sub_date).total_seconds())

        ratio = elapsed_seconds / total_seconds if total_seconds > 0 else 0.0
        elapsed_risk = ratio >= 0.75

        # Historical delay prediction integration
        eff_predicted_risk = predicted_risk
        prediction_info = None
        if eff_predicted_risk is None and category_id and db:
            prediction_info = self.predict_delay(category_id, sla_days, db)
            eff_predicted_risk = prediction_info.get("risk")

        breach_risk = elapsed_risk or (eff_predicted_risk == "LIKELY_BREACH")

        result: Dict[str, Any] = {
            "sla_days": sla_days,
            "sla_due_date": due_date.strftime("%Y-%m-%d %H:%M:%S"),
            "elapsed_ratio": round(ratio, 3),
            "sla_breach_risk": breach_risk,
            "hours_remaining": max(0.0, round((total_seconds - elapsed_seconds) / 3600.0, 1)),
            "predicted_risk": eff_predicted_risk
        }
        if prediction_info:
            result["predicted_days"] = prediction_info.get("predicted_days")
            result["breach_rate"] = prediction_info.get("breach_rate")
            result["prediction_reason"] = prediction_info.get("reason")

        return result
