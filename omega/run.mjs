import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';

const args = process.argv.slice(2);
const issuesPath = args[0] || 'docs/sample-issues.json';

let issues = [];
if (fs.existsSync(issuesPath)) {
  try {
    issues = JSON.parse(fs.readFileSync(issuesPath, 'utf8'));
  } catch (e) {
    console.error(`Failed to parse issues from ${issuesPath}:`, e);
    process.exit(1);
  }
} else {
  // Default mock array of 2-3 issues if no file provided
  issues = [
    {
      id: "ISS_1042",
      repository: "NightShift/nightshift-core",
      number: 42,
      title: "Fix memory leak in background worker job queue processor",
      summary: "Long-running worker accumulates database connections.",
      recommendations: ["Ensure disposal"]
    },
    {
      id: "ISS_1043",
      repository: "NightShift/nightshift-core",
      number: 43,
      title: "Add rate limiting middleware for public API endpoints",
      summary: "Prevent DDoS and abuse on public routes.",
      recommendations: ["Use token bucket algorithm"]
    }
  ];
}

if (!Array.isArray(issues)) {
  issues = [issues];
}

fs.mkdirSync(path.join('omega', 'output'), { recursive: true });
fs.mkdirSync('runs', { recursive: true });

const checkpointPath = path.join('omega', 'output', 'checkpoint.json');
const resultsPath = path.join('omega', 'output', 'results.json');
const runLogPath = path.join('runs', 'nightshift-run.log');

let checkpoints = {};
if (fs.existsSync(checkpointPath)) {
  try {
    checkpoints = JSON.parse(fs.readFileSync(checkpointPath, 'utf8'));
  } catch {}
}

let results = {};
if (fs.existsSync(resultsPath)) {
  try {
    results = JSON.parse(fs.readFileSync(resultsPath, 'utf8'));
  } catch {}
}

function writeCheckpoint() {
  const tempPath = checkpointPath + '.' + Date.now() + '.tmp';
  fs.writeFileSync(tempPath, JSON.stringify(checkpoints, null, 2), 'utf8');
  fs.renameSync(tempPath, checkpointPath);
}

function writeResults() {
  const tempPath = resultsPath + '.' + Date.now() + '.tmp';
  fs.writeFileSync(tempPath, JSON.stringify(results, null, 2), 'utf8');
  fs.renameSync(tempPath, resultsPath);
}

function logMessage(issueKey, status, attempt, errorMsg) {
  const timestamp = new Date().toISOString();
  const logLine = JSON.stringify({
    timestamp,
    issue: issueKey,
    status,
    attempt,
    error: errorMsg || null
  });
  console.log(logLine);
  fs.appendFileSync(runLogPath, logLine + '\n', 'utf8');
}

const omegaPkgDir = path.join(process.env.APPDATA, 'npm', 'node_modules', '@future-agi', 'omega');
const omegaPkgPath = path.join(omegaPkgDir, 'package.json');
if (!fs.existsSync(omegaPkgPath)) {
  console.error("Global @future-agi/omega package.json not found at:", omegaPkgPath);
  process.exit(1);
}
const omegaPkg = JSON.parse(fs.readFileSync(omegaPkgPath, 'utf8'));
const binField = typeof omegaPkg.bin === 'string' ? omegaPkg.bin : (omegaPkg.bin.omega || Object.values(omegaPkg.bin)[0]);
const entryPoint = path.resolve(omegaPkgDir, binField);

for (const issue of issues) {
  const repo = issue.repository || 'unknown';
  const issueNumber = issue.number || issue.id || 'unknown';
  const issueKey = `${repo}#${issueNumber}`;

  if (checkpoints[issueKey] === 'COMPLETED') {
    logMessage(issueKey, 'SKIPPED_COMPLETED', 0);
    continue;
  }

  checkpoints[issueKey] = 'PROCESSING';
  writeCheckpoint();
  logMessage(issueKey, 'PROCESSING', 1);

  const prompt = `Analyze this GitHub issue:\n${JSON.stringify(issue, null, 2)}`;
  let success = false;
  let finalParsed = null;
  let lastError = null;
  let successfulAttempt = 1;

  for (let attempt = 1; attempt <= 3; attempt++) {
    try {
      const stdout = execFileSync(process.execPath, [
        entryPoint,
        'run',
        '--spec', 'omega/omega.agent.json',
        '--backend', 'google',
        '--model', 'gemini-3.5-flash-lite',
        '--input', prompt,
        '--events'
      ], {
        encoding: 'utf8',
        maxBuffer: 10 * 1024 * 1024
      });

      let agentOutput = '';
      const lines = stdout.split('\n');
      for (const line of lines) {
        if (!line.trim()) continue;
        try {
          const event = JSON.parse(line);
          if (event.type === 'run.finished') {
            agentOutput = event.output;
          }
        } catch {}
      }

      if (!agentOutput) {
        agentOutput = stdout.trim();
      }

      let cleaned = agentOutput.trim();
      if (cleaned.startsWith('```json')) {
        cleaned = cleaned.replace(/^```json\s*/, '').replace(/\s*```$/, '');
      } else if (cleaned.startsWith('```')) {
        cleaned = cleaned.replace(/^```\s*/, '').replace(/\s*```$/, '');
      }

      finalParsed = JSON.parse(cleaned);
      success = true;
      successfulAttempt = attempt;
      break;
    } catch (err) {
      lastError = err.message || String(err);
      logMessage(issueKey, 'RETRYING', attempt, lastError);
      if (attempt < 3) {
        const backoffMs = Math.pow(2, attempt) * 1000;
        const sab = new SharedArrayBuffer(4);
        const int32 = new Int32Array(sab);
        Atomics.wait(int32, 0, 0, backoffMs);
      }
    }
  }

  if (success) {
    checkpoints[issueKey] = 'COMPLETED';
    writeCheckpoint();
    results[issueKey] = finalParsed;
    writeResults();
    logMessage(issueKey, 'COMPLETED', successfulAttempt);
  } else {
    checkpoints[issueKey] = 'FAILED';
    writeCheckpoint();
    logMessage(issueKey, 'FAILED', 3, lastError);
  }
}

console.log("Batch processing completed.");
