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

### Option 1: One-Command Fresh Start (Install + Build + Empty DB + Seed + Run)
From `hackfusion/`:
```powershell
.\fresh_start.ps1 --fresh-db
```
*(Or cross-platform: `python fresh_start.py --fresh-db`. Pass `--skip-install` after dependencies are already installed, or `--no-run` to initialize without starting Uvicorn.)*

Then open `http://localhost:8000` in your browser.

### Option 2: Step-by-Step Setup (Install → Build → Seed → Run)
1. **Install dependencies:**
   ```powershell
   cd backend
   pip install -r requirements.txt
   cd ..\frontend
   npm install
   ```
2. **Configure environment:** Copy `backend/.env.example` to `backend/.env` and set `GEMINI_API_KEY`, `FRONTEND_ORIGIN=http://localhost:5173`, `ADMIN_USERNAME` / `ADMIN_PASSWORD_HASH`, `DEV_USERNAME` / `DEV_PASSWORD_HASH`, `DEMO_CITIZEN_PASSWORD`, and `DEMO_OFFICER_PASSWORD`.
3. **Build the frontend bundle:**
   ```powershell
   cd frontend
   npm run build
   ```
4. **Initialize & Seed the database:**
   ```powershell
   cd ..\backend
   python fresh_start.py --skip-install --skip-build --no-run --fresh-db
   ```
   *(To reset live tickets cleanly between judge demos while preserving user accounts, run `python backend\reset_demo.py`.)*
5. **Run the server:**
   ```powershell
   cd backend
   uvicorn main:app --host 0.0.0.0 --port 8000
   ```
   For frontend hot-reload during development, run `npm run dev` in `frontend/`.

---

## 🧪 Verification Suite
Run the comprehensive test suite verifying all 8+ REST endpoints, CSV ingestion, PII masking, duplicate clustering, and citizen dispute reopening:
```powershell
backend\.venv\Scripts\python.exe backend\verify_backend.py
```

---

## 11. Demo Accounts

| Role | Username | Department | Where the password comes from |
|---|---|---|---|
| Citizen | `9823001122` | - | `DEMO_CITIZEN_PASSWORD` in `backend/.env` |
| Officer | `demo_officer_d001` | `D001` Roads | `DEMO_OFFICER_PASSWORD` in `backend/.env` |
| Officer | `demo_officer_d016` | `D016` Public Safety | `DEMO_OFFICER_PASSWORD` in `backend/.env` |
| Officer | `demo_officer_d020` | `D020` District Coordination | `DEMO_OFFICER_PASSWORD` in `backend/.env` |
| Admin | From `ADMIN_USERNAME` in `backend/.env` | All Departments | Password hash generated with the `getpass` command below (`ADMIN_PASSWORD_HASH`); choose **Other** on the login screen |
| Developer | From `DEV_USERNAME` in `backend/.env` | System Console | Password hash generated with the `getpass` command below (`DEV_PASSWORD_HASH`); choose **Other** on the login screen |

Generate password hashes for `ADMIN_PASSWORD_HASH` and `DEV_PASSWORD_HASH` (run from `hackfusion/`):
```powershell
backend\.venv\Scripts\python.exe -c "import getpass, sys; sys.path.insert(0, 'backend'); from auth import hash_password; print(hash_password(getpass.getpass('Password: ')))"
```

### Step-by-Step Setup
1. Set `DEMO_CITIZEN_PASSWORD` and `DEMO_OFFICER_PASSWORD` (plus `ADMIN_USERNAME` / `ADMIN_PASSWORD_HASH` and `DEV_USERNAME` / `DEV_PASSWORD_HASH`) in `backend/.env`.
2. Run the idempotent seeder once:
   ```powershell
   backend\.venv\Scripts\python.exe backend\seed_demo.py
   ```
3. Start the backend server:
   ```powershell
   cd backend
   .venv\Scripts\uvicorn main:app --host 0.0.0.0 --port 8000
   ```
4. Open the portal and sign in using **Citizen**, **Officer**, or **Other** (for Admin/Developer).

---

## 12. Citizen Information Requests (Same-Ticket Follow-Up)
- **AI & Officer Requests:** When location or site-photo evidence is missing, AI auto-creates up to 2 non-duplicate `OPEN` requests (`LOCATION_TEXT`, `GPS`, `PHOTO`, or `DETAILS`), or an assigned department officer / admin can trigger **Request more information** from the ticket detail view (`POST /api/grievances/{id}/info-requests`).
- **Protected Cases:** `GPS` and `PHOTO` requests are strictly blocked (`403`) on `sensitive` or `identity_hiding` grievances; only `DETAILS` or broad-area `LOCATION_TEXT` is permitted.
- **Citizen Response:** Open requests appear in the Citizen Tracker in the citizen's detected language. Citizens can answer on the same ticket (GPS tag with remove, photo ≤ 6 MB with remove, or text) to re-run credibility checks, or click **I can't provide this** (`DECLINED`) without rejecting/closing the ticket or altering priority/SLA.
- **Notifications, Audit & Privacy:** Every request notifies via localized simulated WhatsApp/Email, writes `AuditLog` entries, displays an **Awaiting citizen** badge on the Officer queue, and never exposes answer photos/GPS in the community feed, receipts, MCP output, traces, or protected hotspot pins.
