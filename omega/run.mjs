import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';

const args = process.argv.slice(2);
let watchMode = false;
let issuesPath = 'docs/sample-issue.json';

for (let i = 0; i < args.length; i++) {
  if (args[i] === '--watch') {
    watchMode = true;
  } else if (!args[i].startsWith('--')) {
    issuesPath = args[i];
  }
}

async function runBatch() {
  let issues = [];
  if (fs.existsSync(issuesPath)) {
    try {
      issues = JSON.parse(fs.readFileSync(issuesPath, 'utf8'));
    } catch (e) {
      console.error(`Failed to parse issues from ${issuesPath}:`, e);
      if (!watchMode) process.exit(1);
      return;
    }
  } else {
    console.error(`Error: Input file ${issuesPath} is missing.`);
    if (!watchMode) process.exit(1);
    return;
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

  const currentRunLogs = [];

  function logMessage(issueKey, status, attempt, errorMsg) {
    const timestamp = new Date().toISOString();
    const logEntry = {
      timestamp,
      issue: issueKey,
      status,
      attempt,
      error: errorMsg || null
    };
    currentRunLogs.push(logEntry);
    const logLine = JSON.stringify(logEntry);
    console.log(logLine);
    fs.appendFileSync(runLogPath, logLine + '\n', 'utf8');
  }

  const omegaPkgDir = path.join(process.env.APPDATA, 'npm', 'node_modules', '@future-agi', 'omega');
  const omegaPkgPath = path.join(omegaPkgDir, 'package.json');
  if (!fs.existsSync(omegaPkgPath)) {
    console.error("Global @future-agi/omega package.json not found at:", omegaPkgPath);
    if (!watchMode) process.exit(1);
    return;
  }
  const omegaPkg = JSON.parse(fs.readFileSync(omegaPkgPath, 'utf8'));
  const binField = typeof omegaPkg.bin === 'string' ? omegaPkg.bin : (omegaPkg.bin.omega || Object.values(omegaPkg.bin)[0]);
  const entryPoint = path.resolve(omegaPkgDir, binField);

  for (const issue of issues) {
    const repo = issue.repository || 'unknown';
    const issueNumber = issue.number || issue.id || 'unknown';
    const issueKey = `${repo}#${issueNumber}`;

    if (checkpoints[issueKey] === 'COMPLETED' || issue.eligibility === 'SKIPPED') {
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
          maxBuffer: 10 * 1024 * 1024,
          timeout: 120000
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
        if (finalParsed && typeof finalParsed === 'object') {
          if (issue.title && !finalParsed.title) finalParsed.title = issue.title;
          const issueUrl = issue.url || `https://github.com/${repo}/issues/${issueNumber}`;
          if (!finalParsed.url) finalParsed.url = issueUrl;
        }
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
      results[issueKey] = finalParsed;
      writeResults();
      checkpoints[issueKey] = 'COMPLETED';
      writeCheckpoint();
      logMessage(issueKey, 'COMPLETED', successfulAttempt);
    } else {
      checkpoints[issueKey] = 'FAILED';
      writeCheckpoint();
      logMessage(issueKey, 'FAILED', 3, lastError);
    }

    // 15 second pause between calls
    const pauseSab = new SharedArrayBuffer(4);
    const pauseInt32 = new Int32Array(pauseSab);
    Atomics.wait(pauseInt32, 0, 0, 15000);
  }

  console.log("Batch processing completed.");

  // --- Morning Report Generator Step ---
  const generatedAt = new Date().toISOString();
  const runId = 'run_' + Date.now();

  let logEntries = currentRunLogs;

  let totalScanned = issues.length;
  let analyzed = Object.keys(results).length;
  let skipped = 0;
  let failed = 0;
  let resumedFromCheckpoint = 0;
  let skipReasons = {};

  for (const issue of issues) {
    const repo = issue.repository || 'unknown';
    const issueNumber = issue.number || issue.id || 'unknown';
    const issueKey = `${repo}#${issueNumber}`;
    const cpStatus = checkpoints[issueKey];
    if (issue.eligibility === 'SKIPPED') {
      skipped++;
      skipReasons[issueKey] = issue.skipReason || 'Marked skipped by eligibility';
    } else if (cpStatus === 'COMPLETED') {
      const entry = logEntries.find(e => e.issue === issueKey && e.status === 'SKIPPED_COMPLETED');
      if (entry) {
        skipped++;
        skipReasons[issueKey] = 'Already completed in checkpoint';
      }
    } else if (cpStatus === 'FAILED') {
      failed++;
    }
  }

  for (const issue of issues) {
    const repo = issue.repository || 'unknown';
    const issueNumber = issue.number || issue.id || 'unknown';
    const issueKey = `${repo}#${issueNumber}`;
    const cpStatus = checkpoints[issueKey];
    if ((cpStatus === 'PROCESSING' || cpStatus === 'FAILED') && issue.eligibility !== 'SKIPPED') {
      resumedFromCheckpoint++;
    }
  }

  let totalCompleted = Object.values(checkpoints).filter(v => v === 'COMPLETED').length;
  let totalProcessing = Object.values(checkpoints).filter(v => v === 'PROCESSING').length;
  let totalFailed = Object.values(checkpoints).filter(v => v === 'FAILED').length;

  let hasRetries = logEntries.some(e => e.status === 'RETRYING');
  let runHealth = "HEALTHY";
  if (failed > 0 || hasRetries) {
    runHealth = "DEGRADED";
  }
  if (resumedFromCheckpoint > 0 && failed === 0 && !hasRetries) {
    runHealth = "PARTIAL_RECOVERY";
  }

  let headline = `Scanned ${totalScanned}, analyzed ${analyzed}, skipped ${skipped}, failed ${failed}.`;

  // Build topPicks from results
  let topPicks = [];
  for (const [issueKey, data] of Object.entries(results)) {
    if (data && typeof data === 'object') {
      topPicks.push({
        issueKey,
        title: data.title || issueKey,
        url: data.url || `https://github.com/${issueKey.replace('#', '/issues/')}`,
        priority: data.priority || 'medium',
        category: data.category || 'general',
        whyNow: data.summary || data.analysis || 'Actionable recommendation identified.',
        suggestedFirstStep: (data.recommendations && data.recommendations[0]) || 'Review issue details.'
      });
    }
  }

  // Sort topPicks by priority (high > medium > low)
  const priorityRank = { high: 3, medium: 2, low: 1 };
  topPicks.sort((a, b) => (priorityRank[b.priority.toLowerCase()] || 2) - (priorityRank[a.priority.toLowerCase()] || 2));

  // Build whatWentWrong
  let whatWentWrong = [];
  for (const entry of logEntries) {
    if (entry.status === 'RETRYING' || entry.status === 'FAILED') {
      whatWentWrong.push({
        issueKey: entry.issue,
        type: entry.status === 'FAILED' ? 'FAILED' : 'RETRY',
        attempts: entry.attempt || 1,
        error: entry.error || 'Unknown error'
      });
    }
  }

  for (const issue of issues) {
    const repo = issue.repository || 'unknown';
    const issueNumber = issue.number || issue.id || 'unknown';
    const issueKey = `${repo}#${issueNumber}`;
    if (checkpoints[issueKey] === 'PROCESSING') {
      if (!whatWentWrong.some(w => w.issueKey === issueKey)) {
        whatWentWrong.push({
          issueKey,
          type: "STUCK_PROCESSING",
          attempts: 0,
          error: "Issue did not finish processing in checkpoint"
        });
      }
    }
  }

  const morningReport = {
    generatedAt,
    runId,
    runHealth,
    headline,
    workDone: {
      totalScanned,
      analyzed,
      skipped,
      failed,
      resumedFromCheckpoint,
      skipReasons
    },
    topPicks,
    whatWentWrong,
    checkpointStatus: {
      totalCompleted,
      totalProcessing,
      totalFailed
    },
    fixes: "Analysis only — MVP makes no code changes."
  };

  const jsonReportPath = path.join('omega', 'output', 'morning-report.json');
  const tempJsonPath = jsonReportPath + '.' + Date.now() + '.tmp';
  fs.writeFileSync(tempJsonPath, JSON.stringify(morningReport, null, 2), 'utf8');
  fs.renameSync(tempJsonPath, jsonReportPath);

  // POST run results to backend API
  try {
    const runIssues = issues.map(issue => {
      const repo = issue.repository || 'unknown';
      const issueNumber = issue.number || issue.id || 'unknown';
      const issueKey = `${repo}#${issueNumber}`;
      const cpStatus = checkpoints[issueKey];
      const isSkipped = issue.eligibility === 'SKIPPED' || cpStatus === 'SKIPPED';
      let status = isSkipped ? 'SKIPPED' : 'ELIGIBLE';
      let reason = '';
      if (isSkipped) {
        reason = issue.skipReason || skipReasons[issueKey] || 'Marked skipped by eligibility';
      } else {
        const resData = results[issueKey];
        reason = (resData && (resData.summary || resData.analysis)) || 'Eligible and analyzed successfully.';
      }
      const issueUrl = issue.url || `https://github.com/${repo}/issues/${issueNumber}`;
      return {
        issue_number: String(issueNumber),
        title: issue.title || issueKey,
        status,
        reason,
        url: issueUrl
      };
    });

    const pipelineStatus = failed > 0 ? 'FAILED' : 'COMPLETED';
    const payload = {
      run_id: runId,
      pipeline_status: pipelineStatus,
      source: 'omega_run',
      generated_at: generatedAt,
      issues: runIssues
    };

    const response = await fetch('http://localhost:5000/api/runs', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload)
    });

    if (!response.ok) {
      console.log(`[Omega] Failed to POST run results to backend: HTTP ${response.status}`);
    } else {
      console.log(`[Omega] Successfully posted run results to backend.`);
    }
  } catch (err) {
    console.log(`[Omega] Backend not running or failed to POST run results: ${err.message}`);
  }

  // Generate Markdown report
  let mdContent = `# NightShift Morning Report

**Run ID:** \`${runId}\`  
**Generated At:** \`${generatedAt}\`  
**Health Status:** \`${runHealth}\`  

> **Headline:** ${headline}

---

## 📊 Work Done

| Metric | Count |
| :--- | :--- |
| **Total Scanned** | ${totalScanned} |
| **Analyzed** | ${analyzed} |
| **Skipped** | ${skipped} |
| **Failed** | ${failed} |
| **Resumed From Checkpoint** | ${resumedFromCheckpoint} |

### Skip Reasons
${Object.keys(skipReasons).length > 0 ? Object.entries(skipReasons).map(([k, v]) => `- **${k}**: ${v}`).join('\n') : '_None_'}

---

## 🔥 Needs Your Attention — Top Picks

${topPicks.length > 0 ? topPicks.map((p, idx) => `### ${idx + 1}. [${p.title}](${p.url}) (\`${p.issueKey}\`)
- **Priority:** **${p.priority.toUpperCase()}** | **Category:** ${p.category}
- **Why Now:** ${p.whyNow}
- **Suggested First Step:** ${p.suggestedFirstStep}
`).join('\n') : '_No analyzed issues available._'}

---

## ⚠️ What Went Wrong & Recovery

${whatWentWrong.length > 0 ? whatWentWrong.map(w => `- **${w.issueKey}** [\`${w.type}\`] (Attempt ${w.attempts}): \`${w.error}\``).join('\n') : 'All clear — zero errors.'}

---

## 🛡️ Fixes & Scope
> Analysis only — MVP makes no code changes.
`;

  const mdReportPath = path.join('omega', 'output', 'morning-report.md');
  const tempMdPath = mdReportPath + '.' + Date.now() + '.tmp';
  fs.writeFileSync(tempMdPath, mdContent, 'utf8');
  fs.renameSync(tempMdPath, mdReportPath);

  // Log final JSON line to runs/nightshift-run.log
  const finalLogLine = JSON.stringify({
    timestamp: generatedAt,
    status: "MORNING_REPORT_GENERATED",
    jsonReport: jsonReportPath,
    markdownReport: mdReportPath
  });
  console.log(finalLogLine);
  fs.appendFileSync(runLogPath, finalLogLine + '\n', 'utf8');
}

if (watchMode) {
  console.log("Starting NightShift in watch mode (every 15 minutes)...");
  const runCycle = () => {
    try {
      console.log(`[${new Date().toISOString()}] Heartbeat: Starting scheduled run cycle.`);
      runBatch().catch(err => {
        console.error(`[${new Date().toISOString()}] Watch cycle batch error:`, err);
      });
    } catch (err) {
      console.error(`[${new Date().toISOString()}] Error during watch cycle:`, err);
    }
  };
  runCycle();
  setInterval(runCycle, 15 * 60 * 1000);
} else {
  runBatch().catch(err => {
    console.error("Batch run failed:", err);
    process.exitCode = 1;
  });
}
