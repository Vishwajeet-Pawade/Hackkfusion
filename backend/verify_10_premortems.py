import sys
from pathlib import Path
from datetime import datetime, timedelta
from dotenv import load_dotenv

# Ensure backend root is in sys.path and load environment variables
backend_dir = Path(__file__).resolve().parent
if str(backend_dir) not in sys.path:
    sys.path.insert(0, str(backend_dir))

load_dotenv(backend_dir / ".env")

from agents.sla_predictor import SLAPredictor
from database import SessionLocal
from models import GrievanceHistory

def run_10_orange_red_premortems():
    predictor = SLAPredictor()
    db = SessionLocal()

    # Find 10 test set cases evaluated at Day-0 that are Orange or Red
    backtest = predictor.run_backtest(train_ratio=0.75, save_results=False)
    
    # Get 10 Orange or Red test cases from backtest
    orange_red_test_cases = [
        p for p in backtest.get("all_test_predictions", [])
        if p["predicted_tier"] in ("ORANGE", "RED")
    ][:10]

    print("\n" + "="*85)
    print("LIVE VERIFICATION: 10 REAL ORANGE/RED TICKETS THROUGH GEMINI API & STRICT VALIDATOR")
    print("="*85)

    accepted_count = 0
    rejected_count = 0
    records = []

    for idx, p in enumerate(orange_red_test_cases, 1):
        tier = p["predicted_tier"]
        cat_id = p["category_id"]
        cat_name = predictor.category_name_map.get(cat_id, "Civic Service")

        res = predictor.generate_premortem_explanation(
            risk=p["predicted_risk"],
            sample_size=p["sample_size"],
            breach_count=p["breach_count"],
            fallback_level=p["fallback_level_used"],
            days_elapsed=0.0,
            sla_days=p["sla_days"],
            tier=tier,
            category=cat_name,
            category_id=cat_id,
            taluka=p["taluka"],
            department_id=p["department_id"],
            grievance_id=p["grievance_id"],
            db=db
        )

        actor = res.get("premortem_actor", "Unknown")
        is_accepted = res.get("validation_passed", False) and (actor != "Template Fallback")
        rejection_reason = res.get("rejection_reason")
        raw_text = res.get("raw_llm_response")

        if is_accepted:
            accepted_count += 1
            verdict = "ACCEPTED"
        else:
            rejected_count += 1
            verdict = "REJECTED -> TEMPLATE FALLBACK"

        record = {
            "idx": idx,
            "id": p["grievance_id"],
            "category": cat_name,
            "category_id": cat_id,
            "taluka": p["taluka"],
            "dept": p["department_id"],
            "tier": tier,
            "risk": p["predicted_risk"],
            "sample_size": p["sample_size"],
            "breach_count": p["breach_count"],
            "sla_days": p["sla_days"],
            "fallback_level": p["fallback_level_used"],
            "verdict": verdict,
            "actor": actor,
            "raw_text": raw_text,
            "rejection_reason": rejection_reason,
            "final_explanation": res.get("premortem_explanation")
        }
        records.append(record)

        print(f"\n--- Ticket #{idx}: {p['grievance_id']} ({cat_name} | {tier} | Risk: {p['predicted_risk']*100:.1f}%) ---", flush=True)
        print(f"  Fallback Level:   {p['fallback_level_used']} (breaches={p['breach_count']}, N={p['sample_size']}, sla={p['sla_days']}d)", flush=True)
        print(f"  Verdict:          {verdict}", flush=True)
        print(f"  Final Actor:      {actor}", flush=True)
        if is_accepted:
            print(f"  Accepted Text:    \"{res.get('premortem_explanation')}\"", flush=True)
        else:
            print(f"  Rejection Reason: {rejection_reason}", flush=True)
            print(f"  Raw Gemini Text:  \"{raw_text}\"", flush=True)
            print(f"  Template Used:    \"{res.get('premortem_explanation')}\"", flush=True)

    print("\n" + "="*85)
    print("SUMMARY RESULTS:")
    print(f"  Total Evaluated:                   {len(orange_red_test_cases)}")
    print(f"  Accepted by Strict Validator:      {accepted_count} / {len(orange_red_test_cases)} ({accepted_count*10}%)")
    print(f"  Sent to Template Fallback:         {rejected_count} / {len(orange_red_test_cases)} ({rejected_count*10}%)")
    print("="*85)

    db.close()
    return records

if __name__ == "__main__":
    run_10_orange_red_premortems()
