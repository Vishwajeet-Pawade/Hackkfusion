from datetime import datetime, timedelta
from typing import Dict, Any, Optional
from sqlalchemy.orm import Session
from .tracer import trace_step

class SLAPredictor:
    """
    SLA Monitor / Predictor:
    - Compares elapsed time against sla_days and historical resolution durations.
    - Flags sla_breach_risk = True if elapsed time >= 75% of sla_days.
    - Computes exact sla_due_date.
    """

    @trace_step(run_type="chain", name="SLAPredictor_Calculate")
    def calculate_sla(
        self,
        submission_date_str: Optional[str],
        sla_days: int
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
        breach_risk = ratio >= 0.75

        return {
            "sla_days": sla_days,
            "sla_due_date": due_date.strftime("%Y-%m-%d %H:%M:%S"),
            "elapsed_ratio": round(ratio, 3),
            "sla_breach_risk": breach_risk,
            "hours_remaining": max(0.0, round((total_seconds - elapsed_seconds) / 3600.0, 1))
        }
