from typing import List, Dict, Any, Optional
from datetime import datetime
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from sqlalchemy import func

from database import get_db
from models import Department, LiveGrievance, GrievanceHistory
from auth import AuthPrincipal, require_roles

router = APIRouter(prefix="/api/performance", tags=["Feature B - Officer Performance Tracker"])

def _parse_date(date_str: Optional[str]) -> Optional[datetime]:
    if not date_str:
        return None
    for fmt in ("%Y-%m-%d %H:%M:%S", "%Y-%m-%d", "%Y-%m-%dT%H:%M:%S"):
        try:
            return datetime.strptime(date_str.split(".")[0], fmt)
        except ValueError:
            pass
    return None

def compute_department_metrics(db: Session) -> List[Dict[str, Any]]:
    departments = db.query(Department).all()
    dept_map = {d.department_id: d.department_name for d in departments}

    # Query all tickets (live + historical)
    live_tickets = db.query(LiveGrievance).all()
    history_tickets = db.query(GrievanceHistory).all()
    all_tickets = list(live_tickets) + list(history_tickets)

    stats: Dict[str, Dict[str, Any]] = {}

    for d_id, d_name in dept_map.items():
        stats[d_id] = {
            "department_id": d_id,
            "department_name": d_name,
            "total_assigned": 0,
            "resolved": 0,
            "pending": 0,
            "total_resolution_days": 0.0,
            "resolved_count_for_avg": 0,
            "sla_breached": 0,
        }

    for t in all_tickets:
        d_id = t.department_id
        if not d_id or d_id not in stats:
            # Fallback bucket or create entry
            if d_id and d_id not in stats:
                stats[d_id] = {
                    "department_id": d_id,
                    "department_name": f"Department {d_id}",
                    "total_assigned": 0,
                    "resolved": 0,
                    "pending": 0,
                    "total_resolution_days": 0.0,
                    "resolved_count_for_avg": 0,
                    "sla_breached": 0,
                }
            else:
                continue

        st = stats[d_id]
        st["total_assigned"] += 1

        is_resolved = t.status in ("Resolved", "Closed", "AUTO_RESOLVED")
        if is_resolved:
            st["resolved"] += 1
            sub_dt = _parse_date(t.submission_date)
            res_dt = _parse_date(t.resolution_date)
            if sub_dt and res_dt and res_dt >= sub_dt:
                days = (res_dt - sub_dt).total_seconds() / (24 * 3600)
                st["total_resolution_days"] += max(0.1, days)
                st["resolved_count_for_avg"] += 1
        else:
            st["pending"] += 1

        # Check SLA breach
        if getattr(t, "sla_breach_risk", False):
            st["sla_breached"] += 1
        elif not is_resolved and t.submission_date:
            sub_dt = _parse_date(t.submission_date)
            if sub_dt:
                elapsed = (datetime.now() - sub_dt).total_seconds() / (24 * 3600)
                if elapsed > (t.sla_days or 7):
                    st["sla_breached"] += 1

    # Format result list
    results = []
    for d_id, st in stats.items():
        total = st["total_assigned"]
        resolved = st["resolved"]
        rate = round((resolved / total * 100), 1) if total > 0 else 0.0
        
        if st["resolved_count_for_avg"] > 0:
            avg_days = round(st["total_resolution_days"] / st["resolved_count_for_avg"], 1)
        else:
            avg_days = 0.0

        results.append({
            "department_id": d_id,
            "department_name": st["department_name"],
            "total_assigned": total,
            "resolved": resolved,
            "pending": st["pending"],
            "avg_days": avg_days,
            "sla_breached": st["sla_breached"],
            "resolution_rate": rate,
        })

    return results

@router.get("/officers")
def get_officer_performance(
    db: Session = Depends(get_db),
    current_user: AuthPrincipal = Depends(require_roles("citizen", "officer", "admin", "supervisor", "developer"))
):
    """Returns department and officer resolution metrics and SLA breach statistics."""
    data = compute_department_metrics(db)
    if current_user.role == "officer":
        if not current_user.department_id:
            return []
        data = [d for d in data if d["department_id"] == current_user.department_id]
    # Default sort by total assigned desc
    return sorted(data, key=lambda x: x["total_assigned"], reverse=True)

@router.get("/leaderboard")
def get_performance_leaderboard(
    db: Session = Depends(get_db),
    current_user: AuthPrincipal = Depends(require_roles("citizen", "officer", "admin", "supervisor", "developer"))
):
    """Returns performance leaderboard ranked by fastest average resolution days and resolution rate."""
    data = compute_department_metrics(db)
    if current_user.role == "officer":
        if not current_user.department_id:
            return []
        data = [d for d in data if d["department_id"] == current_user.department_id]
    # Filter departments that have at least 1 ticket assigned for meaningful ranking
    active_depts = [d for d in data if d["total_assigned"] > 0]
    inactive_depts = [d for d in data if d["total_assigned"] == 0]

    # Rank active by resolution_rate desc, then avg_days asc
    active_sorted = sorted(active_depts, key=lambda x: (-x["resolution_rate"], x["avg_days"]))
    
    leaderboard = []
    for rank, d in enumerate(active_sorted, 1):
        leaderboard.append({
            "rank": rank,
            **d
        })

    for rank, d in enumerate(inactive_depts, len(active_sorted) + 1):
        leaderboard.append({
            "rank": rank,
            **d
        })

    return leaderboard


def compute_taluka_category_bottlenecks(db: Session, limit: int = 40) -> Dict[str, Any]:
    """Aggregates grievances by (taluka, category) to surface supervisory bottlenecks."""
    live_tickets = db.query(LiveGrievance).all()
    history_tickets = db.query(GrievanceHistory).all()
    all_tickets = list(live_tickets) + list(history_tickets)

    cells: Dict[tuple, Dict[str, Any]] = {}
    now = datetime.now()

    for t in all_tickets:
        taluka = (getattr(t, "broad_location_taluka", None) or "Unspecified").strip() or "Unspecified"
        cat_id = (getattr(t, "category_id", None) or "UNKNOWN").strip()
        cat_name = (getattr(t, "category", None) or cat_id).strip()
        key = (taluka, cat_id, cat_name)
        if key not in cells:
            cells[key] = {
                "taluka": taluka,
                "category_id": cat_id,
                "category": cat_name,
                "total": 0,
                "open_count": 0,
                "resolved_count": 0,
                "breach_count": 0,
                "total_days": 0.0,
                "resolved_days_n": 0,
            }
        cell = cells[key]
        cell["total"] += 1
        is_resolved = t.status in ("Resolved", "Closed", "AUTO_RESOLVED")
        sub_dt = _parse_date(t.submission_date)
        res_dt = _parse_date(t.resolution_date)
        sla_days = getattr(t, "sla_days", None) or 7

        if is_resolved:
            cell["resolved_count"] += 1
            if sub_dt and res_dt and res_dt >= sub_dt:
                days = (res_dt - sub_dt).total_seconds() / 86400.0
                cell["total_days"] += max(0.1, days)
                cell["resolved_days_n"] += 1
                if days > sla_days:
                    cell["breach_count"] += 1
        else:
            cell["open_count"] += 1
            if getattr(t, "sla_breach_risk", False) or getattr(t, "is_overdue", False):
                cell["breach_count"] += 1
            elif sub_dt and (now - sub_dt).total_seconds() / 86400.0 > sla_days:
                cell["breach_count"] += 1

    rows = []
    for cell in cells.values():
        avg_days = round(cell["total_days"] / cell["resolved_days_n"], 1) if cell["resolved_days_n"] > 0 else 0.0
        breach_rate = round((cell["breach_count"] / cell["total"]) * 100.0, 1) if cell["total"] > 0 else 0.0
        rows.append({
            "taluka": cell["taluka"],
            "category_id": cell["category_id"],
            "category": cell["category"],
            "total": cell["total"],
            "open_count": cell["open_count"],
            "resolved_count": cell["resolved_count"],
            "breach_count": cell["breach_count"],
            "breach_rate": breach_rate,
            "avg_resolution_days": avg_days,
        })

    rows.sort(key=lambda r: (r["breach_count"], r["open_count"], r["breach_rate"], r["total"]), reverse=True)
    return {"rows": rows[:limit], "total_cells": len(rows)}


@router.get("/bottlenecks")
def get_taluka_category_bottlenecks(
    limit: int = 40,
    db: Session = Depends(get_db),
    current_user: AuthPrincipal = Depends(require_roles("officer", "admin", "developer"))
):
    """Supervisor bottleneck table: grievances aggregated by taluka x category."""
    return compute_taluka_category_bottlenecks(db, limit=max(1, min(limit, 100)))
