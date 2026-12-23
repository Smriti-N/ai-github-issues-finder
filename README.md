# AI GitHub Issues Finder

**Automated triage for your project health and live repository exploration.**

The **AI GitHub Issues Finder** is a powerful diagnostic dashboard that bridges the gap between automated issue triage and real-time repository exploration. It provides developers and project managers with immediate clarity on repository status, critical issues, and AI-driven recommendations.

![Tech Stack](https://img.shields.io/badge/Stack-React_Vite_Node.js_Express_Python_3-blue)
![Status](https://img.shields.io/badge/Tests-10_Passing-brightgreen)

---

## 🚀 Live External Repository Issue Fetching (New Feature)

We have evolved the dashboard from a static viewer of persisted Omega runs to a dynamic, real-time exploration tool.

### How it works
*   **Live Exploration:** Users can enter any public GitHub repository (`owner/repo`) in the **Repo Issues** sidebar drawer.
*   **Keyword Filtering:** Narrow results with optional `requirement` keywords (e.g., `bug`, `ui`, `docs`) to find what matters most.
*   **Real-time Dashboard Update:** When you trigger a fetch, the Express backend (`GET /api/github/issues`) proxies the GitHub REST API v3. The dashboard instantly updates the **Overview Statistics** and **Triage Panels** to reflect the external repository’s issues, providing immediate insights into any codebase.
*   **Clean Reset Flow:** Easily toggle back to your baseline. Clicking **Use Default** or the top-right **Refresh** button clears the sidebar state and restores the persisted default Omega run (`run_omega_default_001`).

<!-- Replace with screenshot of Live External Repo Fetching in action -->
![Live External Repo Issues Fetching](docs/live-repo-issues-demo.png)

---

## 🏗️ System Architecture & Repository Structure

![System Architecture & Repository Structure](docs/architecture-and-structure.png)

### Repository Tree
```text
.
├── backend/              # Node.js Express API & data storage
├── frontend/             # React/Vite dashboard
├── python_backend/       # Python analysis & triage engine
├── omega/                # Omega workflow integration
├── scripts/              # Utility ingestion scripts
├── tests/                # Python integration & unit tests
└── README.md             # Project documentation
```

### Mermaid Architecture
```mermaid
graph TD
    FE[React/Vite Frontend - 5173] -->|API Calls| BE[Express Backend - 5000]
    BE <-->|Read/Write| JSON[(backend/data/runs.json)]
    BE -->|Proxy Request| GH[GitHub REST API v3]
    PY[Python Analysis Engine] -->|Triage/Filter| JSON
    PY -->|Data Source| GH
```

---

## 🔌 API Endpoints Reference

| Endpoint | Method | Query Parameters | Description |
| :--- | :--- | :--- | :--- |
| `/api/health` | GET | - | Health status check |
| `/api/runs/latest` | GET | - | Retrieves the most recent persisted triage run |
| `/api/github/issues` | GET | `repo`, `requirement` (opt) | Live fetch/filter for any public GitHub repo |

---

## ⚡ Quick Start (Local Setup)

1.  **Backend**: `node backend/server.js` (Runs on port `5000`)
2.  **Frontend**: `npm run dev` in `/frontend` (Runs on port `5173`)
3.  **Tests**: Run the Python test suite:
    ```powershell
    $env:PYTHONPATH="."; python -m pytest
    ```

---

## ✅ Verification & Quality

*   **Test Coverage**: Full suite (10 tests) passing via `pytest`.
*   **Production Readiness**: Verified `npm run build` completed successfully in the `frontend` environment.
*   **Functionality**: End-to-end checks confirmed for external repository fetching, `Use Default` state reset, and Dashboard Refresh flow.
