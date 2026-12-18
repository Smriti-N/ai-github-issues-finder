const fs = require("fs");
const path = require("path");
const express = require("express");
const cors = require("cors");
require("dotenv").config();

const app = express();
app.disable('x-powered-by');
const PORT = process.env.PORT || 5000;

const allowedOrigins = ["http://localhost:5173", "http://127.0.0.1:5173"];
app.use(cors({
  origin: function (origin, callback) {
    if (!origin || allowedOrigins.indexOf(origin) !== -1) {
      callback(null, true);
    } else {
      callback(new Error('Not allowed by CORS'));
    }
  },
  credentials: true
}));
app.use(express.json());

const DATA_DIR = path.join(__dirname, "data");
const RUNS_FILE = path.join(DATA_DIR, "runs.json");

const INITIAL_RUN = {
  run_id: "run_omega_default_001",
  pipeline_status: "COMPLETED",
  source: "omega_run",
  generated_at: new Date().toISOString(),
  issues: [
    {
      issue_number: 301,
      title: "Add GitHub rate-limit backoff in Omega collector",
      status: "ELIGIBLE",
      reason: "Clear implementation scope with minimal external dependency changes.",
      url: "https://github.com/example/repo/issues/301"
    },
    {
      issue_number: 302,
      title: "Refactor legacy CLI flag parser",
      status: "SKIPPED",
      reason: "Requires major architectural changes across legacy entrypoints.",
      url: "https://github.com/example/repo/issues/302"
    }
  ]
};

/**
 * File-system persistent storage adapter for Runs with idempotent fallback seed.
 */
class RunsRepository {
  constructor() {
    this.ensureStorage();
  }

  ensureStorage() {
    if (!fs.existsSync(DATA_DIR)) {
      fs.mkdirSync(DATA_DIR, { recursive: true });
    }
    if (!fs.existsSync(RUNS_FILE)) {
      const initialRuns = [INITIAL_RUN];
      fs.writeFileSync(RUNS_FILE, JSON.stringify(initialRuns, null, 2), "utf8");
    }
  }

  loadRuns() {
    try {
      this.ensureStorage();
      const raw = fs.readFileSync(RUNS_FILE, "utf8");
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) {
        return parsed;
      }
    } catch (e) {
      console.error("Error reading runs file:", e);
    }
    return [INITIAL_RUN];
  }

  saveRuns(runs) {
    try {
      this.ensureStorage();
      fs.writeFileSync(RUNS_FILE, JSON.stringify(runs, null, 2), "utf8");
    } catch (e) {
      console.error("Error writing runs file:", e);
    }
  }

  async getAll() {
    const runs = this.loadRuns();
    return [...runs].sort(
      (a, b) => new Date(b.generated_at) - new Date(a.generated_at)
    );
  }

  async getLatest() {
    const sorted = await this.getAll();
    return sorted[0] || null;
  }

  async create(runData) {
    const runs = this.loadRuns();
    // Avoid duplicate run_id if already present
    const existingIndex = runs.findIndex(r => r.run_id === runData.run_id);
    if (existingIndex >= 0) {
      runs[existingIndex] = runData;
    } else {
      runs.push(runData);
    }
    this.saveRuns(runs);
    return runData;
  }
}

const runsRepository = new RunsRepository();

/**
 * Helper to compute summary statistics for a run's issues
 */
function computeSummary(issues = []) {
  const totalTriaged = issues.length;
  let eligibleCount = 0;
  let skippedCount = 0;

  for (const issue of issues) {
    const status = (
      issue.status ||
      issue.triage_status ||
      issue.state ||
      issue.recommendation ||
      ""
    )
      .toString()
      .toUpperCase();

    if (status === "ELIGIBLE") {
      eligibleCount++;
    } else if (status === "SKIPPED") {
      skippedCount++;
    }
  }

  return {
    totalTriaged,
    eligibleCount,
    skippedCount,
  };
}

// GET /api/health
app.get("/api/health", (req, res) => {
  res.json({
    status: "ok",
    service: "ai-github-issues-finder-backend",
  });
});

// POST /api/runs
app.post("/api/runs", async (req, res) => {
  try {
    const { run_id, pipeline_status, source, generated_at, issues } = req.body;

    if (
      !run_id ||
      !pipeline_status ||
      !source ||
      !generated_at ||
      !Array.isArray(issues)
    ) {
      return res.status(400).json({
        error:
          "Missing required fields: run_id, pipeline_status, source, generated_at, and issues (array) are required.",
      });
    }

    const newRun = {
      run_id,
      pipeline_status,
      source,
      generated_at,
      issues,
    };

    const savedRun = await runsRepository.create(newRun);
    return res.status(201).json(savedRun);
  } catch (error) {
    return res.status(500).json({ error: "Internal server error" });
  }
});

// GET /api/runs/latest
app.get("/api/runs/latest", async (req, res) => {
  try {
    const latestRun = await runsRepository.getLatest();
    if (!latestRun) {
      return res.status(404).json({ message: "No runs found" });
    }

    const summary = computeSummary(latestRun.issues);
    return res.json({
      ...latestRun,
      summary,
    });
  } catch (error) {
    return res.status(500).json({ error: "Internal server error" });
  }
});

// GET /api/runs
app.get("/api/runs", async (req, res) => {
  try {
    const allRuns = await runsRepository.getAll();
    return res.json(allRuns);
  } catch (error) {
    return res.status(500).json({ error: "Internal server error" });
  }
});

if (require.main === module) {
  app.listen(PORT, () => {
    console.log(`Backend server running on port ${PORT}`);
  });
}

module.exports = app;
