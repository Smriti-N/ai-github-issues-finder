# AI GitHub Issues Finder — Dashboard

An automated developer triage dashboard that ingests triage runs, computes stats, and visualizes issues with rich filtering and morning reports.

## Architecture & Ports

- **Backend (`backend/`):** Express API server running on port **5000**.
  - `GET /api/health` - Health check endpoint
  - `POST /api/runs` - Ingest new triage run data
  - `GET /api/runs/latest` - Fetch the latest triage run with summary stats
  - `GET /api/runs` - List all ingested runs

- **Frontend (`frontend/`):** React + Vite single-page application running on port **5173**.
  - Configured with `VITE_API_BASE_URL` defaulting to `http://localhost:5000`.
  - Features Last Night Morning Report stat cards (Total Triaged, Eligible, Skipped), Last Night Morning Report section/card, ALL / ELIGIBLE / SKIPPED filter tabs, composite keys, loading/empty/error states, and a dark slate/cyan/indigo theme with emerald ELIGIBLE and amber SKIPPED badges.

## Scripts & Ingestion

- **`scripts/send-omega-run.js`:** Sends a sample Omega pipeline run payload via `POST /api/runs` to the backend server.
  ```bash
  node scripts/send-omega-run.js
  ```

## Getting Started

1. Install dependencies in backend and frontend:
   ```bash
   cd backend && npm install
   cd ../frontend && npm install
   ```

2. Run syntax checks:
   ```bash
   node -c backend/server.js
   node -c scripts/send-omega-run.js
   ```

---

AI agents that find unclaimed Github issues overnight, prioritize them and suggest how to start with it.
