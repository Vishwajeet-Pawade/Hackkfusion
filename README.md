# HackFusion 4.0 — District Grievance AI Portal

A standalone District Grievance Portal for Nanded District built with **React**, **FastAPI**, **SQLite**, **ChromaDB**, **Gemini 2.5 Flash**, and **LangSmith/Langfuse** tracing.

---

## 🏛️ System Features & Hard Safety Rules

1. **No Hardcoding (Dynamic CSV Ingestion):**
   - Automatically ingests `grievance_category_master.csv`, `department_directory.csv`, and `mock_grievance_history.csv` from `/data` into SQLite tables on startup.
   - Evaluator judges can swap CSVs in `/data` at runtime; categories, departments, talukas, and SLAs are dynamically resolved from DB.

2. **Hard Safety & Policy Gate:**
   - **Rule 1:** Never auto-close if `sensitive == True`, `auto_resolution_allowed == False`, or `confidence < 0.85` -> forces `HUMAN_REVIEW_REQUIRED`.
   - **Rule 2:** Never auto-reject or decide legal liability.
   - **Rule 3:** Never delete or silently merge duplicate tickets -> retains every `grievance_id` and suggests an `incident_group_id` for officer confirmation.
   - **Rule 4:** Mask PII and exact contact details if `identity_hiding == True` (`[ANONYMOUS_CITIZEN]`, `[REDACTED_PHONE]`).
   - **Rule 5:** Audit log trail for every `AI_SYSTEM`, `HUMAN_OFFICER`, and `CITIZEN` action.

3. **Multi-Agent Pipeline:**
   - **Intake Agent:** Accepts audio or text in Marathi, Hindi, or English and generates structured JSON draft for citizen confirmation.
   - **RAG & Duplicate Agent:** Embeds historical complaints into ChromaDB for evidence retrieval; detects open duplicate complaints within 48h in the same taluka (> 0.82 similarity).
   - **Policy Gate Agent:** Dynamically applies Master Policy rules and enforces safety gates.
   - **SLA Monitor:** Predicts breach risks and flags tickets exceeding 75% of their SLA window.
   - **Action Tool:** Dispatches simulated work orders via mock webhook (`/api/work-orders`).

4. **User Interfaces:**
   - **Citizen Portal:** Multilingual voice/text chat, draft confirmation card, ticket tracker, and citizen dispute reopen button.
   - **Officer Dashboard:** AI summary, confidence badge, policy decision reason, PII masking, duplicate cluster confirm button, SLA escalation alerts, and audit log drawer.

---

## 🚀 How to Run

### Option 1: Fast Start (Single Command)
Run the provided batch script:
```bat
start.bat
```
Then open `http://localhost:8000` in your browser.

### Option 2: Run Backend & Frontend Separately
1. **Backend:**
   ```powershell
   cd backend
   .venv\Scripts\uvicorn main:app --host 0.0.0.0 --port 8000 --reload
   ```
2. **Frontend:**
   ```powershell
   cd frontend
   npm run dev
   ```

---

## 🧪 Verification Suite
Run the comprehensive test suite verifying all 8+ REST endpoints, CSV ingestion, PII masking, duplicate clustering, and citizen dispute reopening:
```powershell
backend\.venv\Scripts\python.exe backend\verify_backend.py
```
