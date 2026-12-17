import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';

const issueRaw = fs.readFileSync('docs/sample-issue.json', 'utf8');
const issueData = JSON.parse(issueRaw);
const prompt = `Analyze this GitHub issue:\n${JSON.stringify(issueData, null, 2)}`;

fs.mkdirSync('omega/output', { recursive: true });

const omegaPkgDir = path.join(process.env.APPDATA, 'npm', 'node_modules', '@future-agi', 'omega');
const omegaPkgPath = path.join(omegaPkgDir, 'package.json');
if (!fs.existsSync(omegaPkgPath)) {
  console.error("Global @future-agi/omega package.json not found at:", omegaPkgPath);
  process.exit(1);
}
const omegaPkg = JSON.parse(fs.readFileSync(omegaPkgPath, 'utf8'));
const binField = typeof omegaPkg.bin === 'string' ? omegaPkg.bin : (omegaPkg.bin.omega || Object.values(omegaPkg.bin)[0]);
const entryPoint = path.resolve(omegaPkgDir, binField);

let stdout = '';
try {
  stdout = execFileSync(process.execPath, [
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
} catch (err) {
  console.error("omega run failed:", err);
  process.exit(1);
}

fs.writeFileSync('omega/output/run.log', stdout, 'utf8');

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

let parsed;
try {
  parsed = JSON.parse(cleaned);
} catch (e) {
  console.error("Agent output is not valid JSON:\n", agentOutput);
  process.exit(1);
}

fs.writeFileSync('omega/output/result.json', JSON.stringify(parsed, null, 2), 'utf8');
console.log("Successfully wrote omega/output/result.json");
