# AI GitHub Issues Finder — WeMakeDevs Night Shift 2026

An automated developer triage system and Morning Report dashboard that discovers worthwhile contribution opportunities, filters and prioritizes GitHub issues overnight, runs rule-based analysis or agentic evaluation via Omega, and presents actionable insights in a React dashboard.

---

## 1. Overview & Core Message

Finding high-impact contribution opportunities in large open-source repositories often requires sifting through noise—already assigned issues, closed tasks, pull requests, and low-priority bugs. **AI GitHub Issues Finder** solves this by automating overnight triage, filtering out ineligible or stale issues, prioritizing worthwhile contribution opportunities, and presenting a rich Morning Report dashboard with robust filtering, category tagging, and actionable links.

---

## 2. Repository Structure & Architecture

![AI GitHub Issues Finder System Architecture](docs/architecture.png)

The repository contains the following core directories and modules:

- **`backend/`**: Express API server (Node.js) running on port **5000**.
  - Manages triage run data (`backend/data/runs.json`).
  - Provides REST endpoints for run ingestion (`POST /api/runs`), listing runs (`GET /api/runs`), retrieving the latest triage run (`GET /api/runs/latest`), and health checks (`GET /api/health`).
- **`frontend/`**: React + Vite single-page application running on port **5173**.
  - Features the Last Night Morning Report dashboard with KPI summary cards (Total Triaged, Eligible, Skipped), status filter tabs (ALL, ELIGIBLE, SKIPPED), search filtering, and detailed issue recommendation cards with badges (emerald for `ELIGIBLE`, amber for `SKIPPED`).
- **`python_backend/`**: Python-based GitHub client and issue analysis pipeline.
  - `github_client.py`: Interacts with the GitHub REST API to fetch issues.
  - `issue_filter.py`: Filters issues based on criteria (open state, non-PR, unassigned, etc.).
  - `issue_analyzer.py`: Rule-based analysis and categorization of issues.
  - `schemas.py`: Dataclasses for issues and analysis results.
  - `main.py`: Entry point for executing the Python pipeline and outputting `analysis_output.json`.
- **`omega/`**: Agentic workflow runner using `@future-agi/omega`.
  - `omega.agent.json`: Agent instruction set using Google Gemini (`gemini-3.5-flash-lite`).
  - `run.mjs`: Batch processor that reads issue inputs (e.g., `docs/sample-issue.json`), executes agent analysis with retry/exponential backoff, checkpointing (`omega/output/checkpoint.json`), and results generation (`omega/output/results.json`), and automatically reports runs to the backend.
- **`scripts/`**: Utility scripts.
  - `send-omega-run.js`: Helper script to push a sample Omega run payload to the Express backend.
- **`docs/`**: Documentation and sample data (`sample-issue.json`).
- **`.gitignore`**: Specifies ignored build artifacts, node modules, and caches.

---

## 3. Key Features

- **GitHub API & Pagination / Rate-Limit Collection**: Python GitHub client designed to fetch issues from target repositories.
- **Eligibility Filtering**: Automatically filters out closed issues, pull requests, assigned issues, and already-processed tasks.
- **Rule-Based & Agentic Classification**: Categorizes issues by priority and domain, generating actionable contribution recommendations.
- **Morning Report Dashboard**: React dashboard featuring stat cards, search filters, status tabs (ALL / ELIGIBLE / SKIPPED), and direct links to GitHub issues.

---

## 4. Setup & Local Execution

### Prerequisites
- Node.js & npm
- Python 3.x

### Step 1: Install Dependencies
```bash
cd backend && npm install
cd ../frontend && npm install
cd ../python_backend && pip install -r requirements.txt
```

### Step 2: Run the Express Backend
```bash
cd backend
npm start
```
*(Runs on `http://localhost:5000`)*

### Step 3: Run the React Frontend
```bash
cd frontend
npm run dev
```
*(Runs on `http://localhost:5173`, connecting to backend via `VITE_API_BASE_URL`)*

### Step 4: Run Sample Pipeline / Ingestion Script
```bash
node scripts/send-omega-run.js
```
*(Note: `send-omega-run.js` sends hardcoded SAMPLE data only)*

---

## 5. Omega workflow

- **Setup**: Node 22.18+, `npm install -g @future-agi/omega`, `omega login` (never commit keys), copy `.env.example`.
- **Run**: `python scripts/fetch_issues.py` (fetches 30 public react/react issues into `docs/real-issues.json`), start the backend (`cd backend; npm start`), then `node omega/run.mjs docs/real-issues.json`; add `--watch` to repeat every 15 minutes.
- **Reliability**: `omega/output/checkpoint.json` skips finished issues after a restart; 3 retries with backoff; 2-minute timeout; 15-second pause between calls; logs in `runs/nightshift-run.log`; Morning Report in `omega/output/morning-report.md` and `.json`.
- **Run evidence**: watch run started about 06:48 UTC on 22 Dec 2026; last logged cycle 12:36:43 UTC (5h 48m logged); stopped about 12:48 UTC.
- **Limits**: analysis only, no code changes; the fetch script does not check for linked PRs.

---

## 6. Code Quality & Verification

- **Frontend Build**: Verified via Vite build checks.
- **Backend Health & Endpoints**: Express REST API endpoints tested via sample ingestion scripts.
- **Python Unit Tests**: Located in `python_backend/tests/` (`test_issue_analyzer.py`, `test_issue_filter.py`).
- **SonarQube Cloud**: Main branch Quality Gate compliance monitored.

---

## 7. Honest Notes & Known Gaps

- **Analyzer Implementation**: The Python analyzer relies primarily on rule-based classification heuristics rather than deep LLM semantic reasoning unless run through the Omega agent batch script (`omega/run.mjs`).
- **Sample Data**: Sample JSON files (`docs/sample-issue.json`) are used in scripts and initial dashboard mocks until live GitHub credentials (`GITHUB_TOKEN`) are configured.
