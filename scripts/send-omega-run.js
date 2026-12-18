const http = require("http");

const payload = JSON.stringify({
  run_id: "run_omega_" + Date.now(),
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
});

const options = {
  hostname: "localhost",
  port: 5000,
  path: "/api/runs",
  method: "POST",
  headers: {
    "Content-Type": "application/json",
    "Content-Length": Buffer.byteLength(payload)
  }
};

const req = http.request(options, (res) => {
  let data = "";
  res.on("data", (chunk) => {
    data += chunk;
  });
  res.on("end", () => {
    console.log(`Status Code: ${res.statusCode}`);
    const sanitizedData = typeof data === "string" ? data.replace(/[\r\n]/g, "") : String(data).replace(/[\r\n]/g, "");
    console.log("Response:", sanitizedData);
  });
});

req.on("error", (error) => {
  console.error("Error sending run:", error.message);
});

req.write(payload);
req.end();
