# AI GitHub Issues Finder

**Automated triage for your project health and live repository exploration.**

The **AI GitHub Issues Finder** is a powerful diagnostic dashboard that bridges the gap between automated issue triage and real-time repository exploration. It provides developers and project managers with immediate clarity on repository status, critical issues, and AI-driven recommendations.

![React + Vite](https://img.shields.io/badge/React-Vite-61DAFB?logo=react&logoColor=black)
![Node.js + Express](https://img.shields.io/badge/Node.js-Express-339933?logo=nodedotjs&logoColor=white)
![Python 3](https://img.shields.io/badge/Python-3-3776AB?logo=python&logoColor=white)
![pytest](https://img.shields.io/badge/pytest-10%20passing-brightgreen)

---

## 🚀 Live External Repository Issue Fetching (New Feature)

We have evolved the dashboard from a static viewer of persisted Omega runs to a dynamic, real-time exploration tool.

### How it works
*   **Live Exploration:** Users can enter any public GitHub repository (`owner/repo`) in the **Repo Issues** sidebar drawer.
*   **Keyword Filtering:** Narrow results with optional `requirement` keywords (e.g., `bug`, `ui`, `docs`) to find what matters most.
*   **Real-time Dashboard Update:** When you trigger a fetch, the Express backend (`GET /api/github/issues`) proxies the GitHub REST API v3. The dashboard instantly updates the **Overview Statistics** and **Triage Panels** to reflect the external repository’s issues, providing immediate insights into any codebase.
*   **Clean Reset Flow:** Easily toggle back to your baseline. Clicking **Use Default** or the top-right **Refresh** button clears the sidebar state and restores the persisted default Omega run (`run_omega_default_001`).


<img width="949" height="467" alt="Screenshot 2026-12-23 115559" src="https://github.com/user-attachments/assets/a141aad3-8df9-4b1a-9318-11988c2d13fa" />

---

## 🏗️ System Architecture & Repository Structure

<img width="1672" height="941" alt="AI GitHub Issues Finder Architecture" src="https://github.com/user-attachments/assets/14d73495-dbba-4fa3-be37-a523c02c7db1" />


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
<img width="1672" height="941" alt="AI GitHub Issues Finder Architecture (2)" src="https://github.com/user-attachments/assets/66da39b3-1287-4d7b-912a-8335a40dff8a" />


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
