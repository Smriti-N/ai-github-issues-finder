const express = require("express");
const cors = require("cors");
require("dotenv").config();

const app = express();
const PORT = process.env.PORT || 5000;

app.use(cors());
app.use(express.json());

/**
 * In-memory storage adapter for Runs.
 * Structured so a database (e.g., MongoDB/Mongoose) can be plugged in later.
 */
class RunsRepository {
  constructor() {
    this.runs = [];
  }

  async getAll() {
    return [...this.runs].sort(
      (a, b) => new Date(b.generated_at) - new Date(a.generated_at)
    );
  }

  async getLatest() {
    const sorted = await this.getAll();
    return sorted[0] || null;
  }

  async create(runData) {
    this.runs.push(runData);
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
