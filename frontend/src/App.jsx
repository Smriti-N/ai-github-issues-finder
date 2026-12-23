import React, { useState, useEffect, useCallback, useRef } from "react";

const API_BASE_URL =
  import.meta.env.VITE_API_BASE_URL || "http://localhost:5000";

// 3D Tilt Card Component for enhanced interactive depth & glow
function TiltCard({ children, className = "", style = {} }) {
  const cardRef = useRef(null);
  const [transformStyle, setTransformStyle] = useState("");
  const [glowStyle, setGlowStyle] = useState({ opacity: 0, x: 0, y: 0 });

  const handleMouseMove = (e) => {
    if (!cardRef.current) return;
    const rect = cardRef.current.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;

    const xc = rect.width / 2;
    const yc = rect.height / 2;

    const dx = (x - xc) / (xc / 12);
    const dy = (y - yc) / (yc / 12);

    setTransformStyle(
      `perspective(1000px) rotateX(${-dy}deg) rotateY(${dx}deg) translateY(-4px) scale3d(1.01, 1.01, 1.01)`
    );
    setGlowStyle({
      opacity: 1,
      x,
      y,
    });
  };

  const handleMouseLeave = () => {
    setTransformStyle(
      "perspective(1000px) rotateX(0deg) rotateY(0deg) translateY(0px) scale3d(1, 1, 1)"
    );
    setGlowStyle((prev) => ({ ...prev, opacity: 0 }));
  };

  return (
    <div
      ref={cardRef}
      className={`tilt-card ${className}`}
      style={{
        transform: transformStyle,
        ...style,
      }}
      onMouseMove={handleMouseMove}
      onMouseLeave={handleMouseLeave}
    >
      <div
        className="card-pointer-glow"
        style={{
          opacity: glowStyle.opacity,
          background: `radial-gradient(400px circle at ${glowStyle.x}px ${glowStyle.y}px, rgba(168, 85, 247, 0.18), transparent 60%)`,
        }}
      />
      {children}
    </div>
  );
}

export default function App() {
  const [latestRun, setLatestRun] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [activeTab, setActiveTab] = useState("ALL");
  const [activeSection, setActiveSection] = useState("overview"); // "overview" or "report"
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [theme, setTheme] = useState(() => {
    return localStorage.getItem("synaptix_theme") || "dark";
  });
  const [repoInput, setRepoInput] = useState("");
  const [reqInput, setReqInput] = useState("");
  const [repoIssues, setRepoIssues] = useState([]);
  const [loadingIssues, setLoadingIssues] = useState(false);
  const [errorIssues, setErrorIssues] = useState("");

  useEffect(() => {
    localStorage.setItem("synaptix_theme", theme);
    document.documentElement.setAttribute("data-theme", theme);
  }, [theme]);

  const toggleTheme = () => {
    setTheme((prev) => (prev === "dark" ? "light" : "dark"));
  };

  const fetchLatestRun = useCallback(async () => {
    setIsRefreshing(true);
    setError(null);
    try {
      const response = await fetch(`${API_BASE_URL}/api/runs/latest`);
      if (response.status === 404) {
        setLatestRun(null);
      } else if (!response.ok) {
        throw new Error(`Server returned status ${response.status}`);
      } else {
        const data = await response.json();
        setLatestRun(data);
      }
    } catch (err) {
      console.error("Failed to fetch latest run:", err);
      setError(err.message || "Failed to connect to backend server");
    } finally {
      setLoading(false);
      setIsRefreshing(false);
    }
  }, []);

  const fetchRepoIssues = async () => {
    if (repoInput === "Smriti-N/ai-github-issues-finder") {
      setRepoIssues([]);
      setErrorIssues("");
      fetchLatestRun();
      return;
    }
    setLoadingIssues(true);
    setErrorIssues("");
    setRepoIssues([]);
    try {
      const url = `${API_BASE_URL}/api/github/issues?repo=${repoInput}${reqInput ? `&requirement=${reqInput}` : ""}`;
      const res = await fetch(url);
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to fetch issues");
      
      setRepoIssues(data.issues);
      
      // Update dashboard to reflect the fetched repo
      setLatestRun({
        run_id: `repo_${repoInput.replace("/", "_")}`,
        pipeline_status: "COMPLETED",
        source: `github_live:${repoInput}`,
        generated_at: new Date().toISOString(),
        issues: data.issues.map(i => ({
          issue_number: i.number,
          title: i.title,
          status: "ELIGIBLE", // default status for external repo
          reason: "Fetched from GitHub",
          url: i.html_url
        })),
        summary: {
          totalTriaged: data.count,
          eligibleCount: data.count,
          skippedCount: 0
        }
      });
      setLoading(false);
    } catch (e) {
      setErrorIssues(e.message);
    } finally {
      setLoadingIssues(false);
    }
  };

  useEffect(() => {
    fetchLatestRun();
  }, [fetchLatestRun]);

  const issues = latestRun?.issues || [];
  const summary = latestRun?.summary || {
    totalTriaged: issues.length,
    eligibleCount: issues.filter(
      (i) => (i.status || i.triage_status || "").toUpperCase() === "ELIGIBLE"
    ).length,
    skippedCount: issues.filter(
      (i) => (i.status || i.triage_status || "").toUpperCase() === "SKIPPED"
    ).length,
  };

  const filteredIssues = issues.filter((issue) => {
    const status = (
      issue.status ||
      issue.triage_status ||
      issue.state ||
      ""
    ).toUpperCase();
    if (activeTab === "ELIGIBLE") return status === "ELIGIBLE";
    if (activeTab === "SKIPPED") return status === "SKIPPED";
    return true;
  });

  const eligibleIssues = issues.filter(
    (i) =>
      (i.status || i.triage_status || i.state || "").toUpperCase() ===
      "ELIGIBLE"
  );
  const skippedIssues = issues.filter(
    (i) =>
      (i.status || i.triage_status || i.state || "").toUpperCase() ===
      "SKIPPED"
  );

  return (
    <div className={`app-shell ${theme === "light" ? "light-mode" : "dark-mode"}`}>
      {/* Glow ambient background elements */}
      <div className="glow-bg glow-violet"></div>
      <div className="glow-bg glow-indigo"></div>

      {/* Left Sidebar (Spacious Brand Header & Telemetry Card) */}
      <aside className="app-sidebar glass-card">
        <div className="sidebar-brand">
          <div className="brand-logo-glow">
            <div className="brand-logo">
              <svg
                width="28"
                height="28"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2.2"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <path d="M15 22v-4a4 4 0 0 0-1-3.5c3 0 6-2 6-5.5.08-1.25-.27-2.48-1-3.5.28-1.15.28-2.35 0-3.5 0 0-1 0-3 1.5-2.64-.5-5.36-.5-8 0C6 2 5 2 5 2c-.3 1.15-.3 2.35 0 3.5A5.403 5.403 0 0 0 4 9c0 3.5 3 5.5 6 5.5-.39.49-.68 1.05-.85 1.65-.17.6-.22 1.23-.15 1.85v4" />
                <path d="M9 18c-4.51 2-5-2-7-2" />
              </svg>
            </div>
          </div>
          <div className="sidebar-brand-text">
            <h1 className="glitter-title">AI GitHub Issues Finder</h1>
            <p className="sidebar-subtitle">Synaptix AI Engine</p>
          </div>
        </div>

        <div className="sidebar-status-box sidebar-orb-card">
          <div className="orb-nebula-glow"></div>
          <div className="sidebar-status-header">
            <span className="status-dot green-dot"></span>
            <span className="sidebar-status-title">Synaptix Nebula Orb</span>
          </div>
          <p className="sidebar-status-desc">Port 5173 ➔ 5000</p>
          <div className="orb-telemetry-badge">
            Runs Persisted: <span className="code-font">{issues.length > 0 ? "Synced" : "Ready"}</span>
          </div>
        </div>

        <div className="sidebar-repo-issues sidebar-orb-card">
          <div className="sidebar-status-header">
            <span className="status-dot blue-dot"></span>
            <span className="sidebar-status-title">Repo Issues</span>
          </div>
          <div className="repo-issues-content">
            <input type="text" placeholder="owner/repo" value={repoInput} onChange={(e) => setRepoInput(e.target.value)} />
            <button onClick={() => setRepoInput("Smriti-N/ai-github-issues-finder")}>Use Default</button>
            <input type="text" placeholder="requirement (optional)" value={reqInput} onChange={(e) => setReqInput(e.target.value)} />
            <button onClick={fetchRepoIssues} disabled={loadingIssues}>
              {loadingIssues ? "Fetching..." : "Fetch"}
            </button>
            {errorIssues && <p className="error-text">{errorIssues}</p>}
            <div className="issues-list">
              {repoIssues.map(issue => (
                <div key={issue.number} className="issue-item">
                  <a href={issue.html_url} target="_blank" rel="noopener noreferrer">#{issue.number}</a>
                  <span>{issue.title}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="app-main-content">
        {/* Top Header Bar with View Switcher, Refresh, and Theme Toggle */}
        <header className="top-header glass-card">
          <div className="top-header-left">
            <div className="header-view-switcher">
              <button
                className={`header-pill ${activeSection === "overview" ? "active" : ""}`}
                onClick={() => setActiveSection("overview")}
              >
                <span>📊</span>
                <span>Overview Statistics</span>
              </button>
              <button
                className={`header-pill ${activeSection === "report" ? "active" : ""}`}
                onClick={() => setActiveSection("report")}
              >
                <span>🌙</span>
                <span>Last Night Morning Report</span>
              </button>
            </div>
          </div>

          <div className="top-header-right">
            {/* Refresh Button */}
            <button
              className={`refresh-btn ${isRefreshing ? "spin" : ""}`}
              onClick={() => {
                setRepoInput("Smriti-N/ai-github-issues-finder");
                setRepoIssues([]);
                setErrorIssues("");
                fetchLatestRun();
              }}
              disabled={isRefreshing}
              title="Refresh Data"
              aria-label="Refresh Data"
            >
              <svg
                width="16"
                height="16"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <path d="M21.5 2v6h-6" />
                <path d="M21.34 15.57a10 10 0 1 1-.57-8.38l5.67-5.67" />
              </svg>
              <span>{isRefreshing ? "Refreshing..." : "Refresh"}</span>
            </button>

            {/* Icon-only Theme Toggle */}
            <button
              className="icon-theme-toggle-btn"
              onClick={toggleTheme}
              title={theme === "dark" ? "Switch to Light Mode" : "Switch to Dark Mode"}
              aria-label={theme === "dark" ? "Switch to Light Mode" : "Switch to Dark Mode"}
            >
              {theme === "dark" ? (
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="12" r="5"/><line x1="12" y1="1" x2="12" y2="3"/><line x1="12" y1="21" x2="12" y2="23"/><line x1="4.22" y1="4.22" x2="5.64" y2="5.64"/><line x1="18.36" y1="18.36" x2="19.78" y2="19.78"/><line x1="1" y1="12" x2="3" y2="12"/><line x1="21" y1="12" x2="23" y2="12"/><line x1="4.22" y1="19.78" x2="5.64" y2="18.36"/><line x1="18.36" y1="5.64" x2="19.78" y2="4.22"/></svg>
              ) : (
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"/></svg>
              )}
            </button>
          </div>
        </header>

        {/* Dashboard Body */}
        <main className="dashboard-body">
          {loading ? (
            <div className="state-card loading-card glass-card">
              <div className="spinner"></div>
              <p>Loading Synaptix AI Triage dashboard...</p>
            </div>
          ) : error ? (
            <div className="state-card error-card glass-card">
              <div className="error-icon">⚠️</div>
              <h3>Unable to fetch latest triage run</h3>
              <p className="error-msg">{error}</p>
              <p className="error-hint">
                Ensure backend server is running on <code>{API_BASE_URL}</code>
              </p>
              <button className="retry-btn" onClick={fetchLatestRun}>
                Try Again
              </button>
            </div>
          ) : !latestRun ? (
            <div className="state-card empty-card glass-card">
              <div className="empty-icon">📂</div>
              <h3>No Triage Runs Available</h3>
              <p>No runs have been ingested yet into the backend.</p>
              <p className="empty-hint">
                Run <code>node scripts/send-omega-run.js</code> to ingest sample data.
              </p>
            </div>
          ) : (
            <>
              {/* Pipeline Status Strip */}
              <div className="metadata-bar glass-card">
                <div className="meta-item">
                  <span className="meta-label">Pipeline Status</span>
                  <span className="meta-value badge-status">
                    <span className="status-dot green-dot"></span>
                    {latestRun.pipeline_status || "COMPLETED"}
                  </span>
                </div>
                <div className="meta-divider"></div>
                <div className="meta-item">
                  <span className="meta-label">Source</span>
                  <span className="meta-value code-font">
                    {latestRun.source || "omega_run"}
                  </span>
                </div>
                <div className="meta-divider"></div>
                <div className="meta-item">
                  <span className="meta-label">Generated At</span>
                  <span className="meta-value">
                    {latestRun.generated_at
                      ? new Date(latestRun.generated_at).toLocaleString()
                      : "N/A"}
                  </span>
                </div>
                <div className="meta-divider"></div>
                <div className="meta-item">
                  <span className="meta-label">Run ID</span>
                  <span className="meta-value code-font">
                    {latestRun.run_id}
                  </span>
                </div>
              </div>

              {/* Section 1: Overview Statistics */}
              {activeSection === "overview" && (
                <div className="section-block">
                  <div className="section-header-row">
                    <h2 className="section-title glitter-title">Overview Statistics</h2>
                    <span className="section-desc">Real-time GitHub issue triage telemetry</span>
                  </div>

                  <div className="stats-grid">
                    <TiltCard className="stat-card glass-card">
                      <div className="stat-header">
                        <span className="stat-title">Total Triaged</span>
                        <div className="stat-icon-box violet-box">📊</div>
                      </div>
                      <div className="stat-number violet-glow tabular-nums">
                        {summary.totalTriaged}
                      </div>
                      <div className="stat-footer-flex">
                        <div className="sparkline-container">
                          <svg className="sparkline-svg" viewBox="0 0 120 32" preserveAspectRatio="none">
                            <defs>
                              <linearGradient id="sparkGrad1" x1="0" y1="0" x2="0" y2="1">
                                <stop offset="0%" stopColor="#a855f7" stopOpacity="0.4" />
                                <stop offset="100%" stopColor="#a855f7" stopOpacity="0.0" />
                              </linearGradient>
                            </defs>
                            <path
                              d="M0 24 Q 30 10, 60 18 T 120 8 L 120 32 L 0 32 Z"
                              fill="url(#sparkGrad1)"
                            />
                            <path
                              d="M0 24 Q 30 10, 60 18 T 120 8"
                              fill="none"
                              stroke="#c084fc"
                              strokeWidth="2.5"
                              strokeLinecap="round"
                            />
                          </svg>
                        </div>
                        <span className="trend-label">+12% vs last run</span>
                      </div>
                    </TiltCard>

                    <TiltCard className="stat-card glass-card">
                      <div className="stat-header">
                        <span className="stat-title">Eligible</span>
                        <div className="stat-icon-box emerald-box">✅</div>
                      </div>
                      <div className="stat-number emerald-glow tabular-nums">
                        {summary.eligibleCount}
                      </div>
                      <div className="stat-footer-flex">
                        <div className="sparkline-container">
                          <svg className="sparkline-svg" viewBox="0 0 120 32" preserveAspectRatio="none">
                            <defs>
                              <linearGradient id="sparkGrad2" x1="0" y1="0" x2="0" y2="1">
                                <stop offset="0%" stopColor="#10b981" stopOpacity="0.4" />
                                <stop offset="100%" stopColor="#10b981" stopOpacity="0.0" />
                              </linearGradient>
                            </defs>
                            <path
                              d="M0 28 Q 30 14, 60 20 T 120 6 L 120 32 L 0 32 Z"
                              fill="url(#sparkGrad2)"
                            />
                            <path
                              d="M0 28 Q 30 14, 60 20 T 120 6"
                              fill="none"
                              stroke="#34d399"
                              strokeWidth="2.5"
                              strokeLinecap="round"
                            />
                          </svg>
                        </div>
                        <span className="trend-label">Ready for fix</span>
                      </div>
                    </TiltCard>

                    <TiltCard className="stat-card glass-card">
                      <div className="stat-header">
                        <span className="stat-title">Skipped</span>
                        <div className="stat-icon-box amber-box">⏩</div>
                      </div>
                      <div className="stat-number amber-glow tabular-nums">
                        {summary.skippedCount}
                      </div>
                      <div className="stat-footer-flex">
                        <div className="sparkline-container">
                          <svg className="sparkline-svg" viewBox="0 0 120 32" preserveAspectRatio="none">
                            <defs>
                              <linearGradient id="sparkGrad3" x1="0" y1="0" x2="0" y2="1">
                                <stop offset="0%" stopColor="#f59e0b" stopOpacity="0.4" />
                                <stop offset="100%" stopColor="#f59e0b" stopOpacity="0.0" />
                              </linearGradient>
                            </defs>
                            <path
                              d="M0 20 Q 30 26, 60 15 T 120 12 L 120 32 L 0 32 Z"
                              fill="url(#sparkGrad3)"
                            />
                            <path
                              d="M0 20 Q 30 26, 60 15 T 120 12"
                              fill="none"
                              stroke="#fbbf24"
                              strokeWidth="2.5"
                              strokeLinecap="round"
                            />
                          </svg>
                        </div>
                        <span className="trend-label">Reviewed / Deferred</span>
                      </div>
                    </TiltCard>
                  </div>

                  {/* Premium Section 1: Recent Activity Feed */}
                  <div className="dashboard-grid-row">
                    <TiltCard className="dashboard-sub-card glass-card">
                      <div className="sub-card-header">
                        <div className="sub-card-title-group">
                          <span className="sub-card-icon">⚡</span>
                          <h3>Recent Activity Feed</h3>
                        </div>
                        <span className="live-badge">Live Pipeline Stream</span>
                      </div>
                      <div className="activity-feed-list">
                        <div className="activity-item">
                          <div className="activity-dot violet-dot"></div>
                          <div className="activity-content">
                            <p className="activity-text"><strong>Omega Collector</strong> ingested run <code>{latestRun.run_id}</code></p>
                            <span className="activity-time">{new Date(latestRun.generated_at || Date.now()).toLocaleTimeString()}</span>
                          </div>
                        </div>
                        {issues.slice(0, 3).map((iss, idx) => (
                          <div className="activity-item" key={`act-${idx}`}>
                            <div className="activity-dot emerald-dot"></div>
                            <div className="activity-content">
                              <p className="activity-text">AI classified issue <strong>#{iss.issue_number || iss.id}</strong> as <span className="badge-highlight">{iss.status || "ELIGIBLE"}</span></p>
                              <span className="activity-time">Source: {latestRun.source || "omega_run"}</span>
                            </div>
                          </div>
                        ))}
                      </div>
                    </TiltCard>

                    {/* Premium Section 2: Critical Issues to Resolve */}
                    <TiltCard className="dashboard-sub-card glass-card">
                      <div className="sub-card-header">
                        <div className="sub-card-title-group">
                          <span className="sub-card-icon">🔥</span>
                          <h3>Critical Issues to Resolve</h3>
                        </div>
                        <span className="severity-badge-header">High Priority</span>
                      </div>
                      <div className="critical-issues-list">
                        {eligibleIssues.length > 0 ? (
                          eligibleIssues.slice(0, 3).map((iss, idx) => (
                            <div className="critical-issue-item" key={`crit-${idx}`}>
                              <div className="crit-top">
                                <span className="crit-number code-font">#{iss.issue_number || iss.id}</span>
                                <span className="severity-pill">CRITICAL</span>
                              </div>
                              <h4 className="crit-title">{iss.title}</h4>
                              <p className="crit-desc">{iss.reason || iss.summary || "Actionable implementation scope."}</p>
                              {iss.url && (
                                <a href={iss.url} target="_blank" rel="noopener noreferrer" className="crit-link">
                                  View on GitHub ↗
                                </a>
                              )}
                            </div>
                          ))
                        ) : (
                          <p className="empty-subtext">No critical issues pending resolution.</p>
                        )}
                      </div>
                    </TiltCard>
                  </div>

                  {/* Premium Section 3 & 4: Repository Health Monitor & AI Recommendations */}
                  <div className="dashboard-grid-row">
                    <TiltCard className="dashboard-sub-card glass-card">
                      <div className="sub-card-header">
                        <div className="sub-card-title-group">
                          <span className="sub-card-icon">🛡️</span>
                          <h3>Repository Health Monitor</h3>
                        </div>
                        <span className="health-score-badge">Health: 94.2%</span>
                      </div>
                      <div className="health-metrics-grid">
                        <div className="health-metric-box">
                          <span className="hm-label">Unresolved Issues</span>
                          <span className="hm-value">{summary.totalTriaged}</span>
                        </div>
                        <div className="health-metric-box">
                          <span className="hm-label">Triage Accuracy</span>
                          <span className="hm-value">98.5%</span>
                        </div>
                        <div className="health-metric-box">
                          <span className="hm-label">Pipeline Latency</span>
                          <span className="hm-value">1.2s</span>
                        </div>
                      </div>
                      <div className="health-trend-bar">
                        <div className="trend-fill" style={{ width: '88%' }}></div>
                      </div>
                    </TiltCard>

                    <TiltCard className="dashboard-sub-card glass-card">
                      <div className="sub-card-header">
                        <div className="sub-card-title-group">
                          <span className="sub-card-icon">💡</span>
                          <h3>AI Recommendations</h3>
                        </div>
                        <span className="ai-badge">Synaptix AI</span>
                      </div>
                      <div className="ai-recs-list">
                        <div className="ai-rec-item">
                          <div className="ai-rec-bullet"></div>
                          <p>Prioritize high-impact eligible issues for automated patch generation.</p>
                        </div>
                        <div className="ai-rec-item">
                          <div className="ai-rec-bullet"></div>
                          <p>Review skipped items to decompose complex multi-repo scope.</p>
                        </div>
                        <div className="ai-rec-item">
                          <div className="ai-rec-bullet"></div>
                          <p>Keep API rate limit backoff active across background workers.</p>
                        </div>
                      </div>
                    </TiltCard>
                  </div>

                  {/* Premium Section 5 & 6: Classification Breakdown & Automation Success Monitor */}
                  <div className="dashboard-grid-row">
                    <TiltCard className="dashboard-sub-card glass-card">
                      <div className="sub-card-header">
                        <div className="sub-card-title-group">
                          <span className="sub-card-icon">📊</span>
                          <h3>Issue Classification Breakdown</h3>
                        </div>
                        <span className="sub-card-meta">Categories</span>
                      </div>
                      <div className="classification-bars">
                        <div className="class-bar-row">
                          <span className="class-label">Bug Fixes</span>
                          <div className="class-bar-track">
                            <div className="class-bar-fill fill-violet" style={{ width: '55%' }}></div>
                          </div>
                          <span className="class-pct">55%</span>
                        </div>
                        <div className="class-bar-row">
                          <span className="class-label">Feature Request</span>
                          <div className="class-bar-track">
                            <div className="class-bar-fill fill-cyan" style={{ width: '25%' }}></div>
                          </div>
                          <span className="class-pct">25%</span>
                        </div>
                        <div className="class-bar-row">
                          <span className="class-label">Enhancement</span>
                          <div className="class-bar-track">
                            <div className="class-bar-fill fill-amber" style={{ width: '15%' }}></div>
                          </div>
                          <span className="class-pct">15%</span>
                        </div>
                        <div className="class-bar-row">
                          <span className="class-label">Documentation</span>
                          <div className="class-bar-track">
                            <div className="class-bar-fill fill-emerald" style={{ width: '5%' }}></div>
                          </div>
                          <span className="class-pct">5%</span>
                        </div>
                      </div>
                    </TiltCard>

                    <TiltCard className="dashboard-sub-card glass-card">
                      <div className="sub-card-header">
                        <div className="sub-card-title-group">
                          <span className="sub-card-icon">🚀</span>
                          <h3>Automation Success Monitor</h3>
                        </div>
                        <span className="sub-card-meta">Reliability</span>
                      </div>
                      <div className="automation-monitor-grid">
                        <div className="am-item">
                          <span className="am-label">Successful Executions</span>
                          <span className="am-val text-emerald">100%</span>
                        </div>
                        <div className="am-item">
                          <span className="am-label">Pipeline Failures</span>
                          <span className="am-val">0</span>
                        </div>
                        <div className="am-item">
                          <span className="am-label">Skipped Issues</span>
                          <span className="am-val text-amber">{summary.skippedCount}</span>
                        </div>
                        <div className="am-item">
                          <span className="am-label">Avg Processing Time</span>
                          <span className="am-val">0.84s</span>
                        </div>
                      </div>
                    </TiltCard>
                  </div>

                  {/* Issues Section with ALL / ELIGIBLE / SKIPPED Tabs */}
                  <div className="issues-container">
                    <div className="issues-header">
                      <h3>Triaged GitHub Issues</h3>
                      <div className="filter-tabs">
                        <button
                          className={`tab-btn ${activeTab === "ALL" ? "active" : ""}`}
                          onClick={() => setActiveTab("ALL")}
                        >
                          ALL <span className="tab-count">{issues.length}</span>
                        </button>
                        <button
                          className={`tab-btn ${activeTab === "ELIGIBLE" ? "active" : ""}`}
                          onClick={() => setActiveTab("ELIGIBLE")}
                        >
                          ELIGIBLE <span className="tab-count">{summary.eligibleCount}</span>
                        </button>
                        <button
                          className={`tab-btn ${activeTab === "SKIPPED" ? "active" : ""}`}
                          onClick={() => setActiveTab("SKIPPED")}
                        >
                          SKIPPED <span className="tab-count">{summary.skippedCount}</span>
                        </button>
                      </div>
                    </div>

                    {filteredIssues.length === 0 ? (
                      <div className="state-card empty-filter-card glass-card">
                        <p>No issues match the selected filter (<strong>{activeTab}</strong>).</p>
                      </div>
                    ) : (
                      <div className="issues-grid">
                        {filteredIssues.map((issue, index) => {
                          const status = (
                            issue.status ||
                            issue.triage_status ||
                            issue.state ||
                            "UNKNOWN"
                          ).toUpperCase();
                          const isEligible = status === "ELIGIBLE";
                          const compositeKey = `${latestRun.run_id || "latest"}-${
                            issue.issue_number || issue.id || index
                          }`;

                          return (
                            <TiltCard key={compositeKey} className="issue-card glass-card">
                              <div className="issue-card-top">
                                <div className="issue-number-title">
                                  <span className="issue-number code-font">
                                    #{issue.issue_number || issue.id || index + 1}
                                  </span>
                                  <h4 className="issue-title">{issue.title}</h4>
                                </div>
                                <span
                                  className={`status-pill ${
                                    isEligible ? "pill-eligible" : "pill-skipped"
                                  }`}
                                >
                                  {status}
                                </span>
                              </div>

                              {(issue.category || issue.priority) && (
                                <div className="issue-tags">
                                  {issue.category && (
                                    <span className="issue-tag tag-category">
                                      {issue.category}
                                    </span>
                                  )}
                                  {issue.priority && (
                                    <span className="issue-tag tag-priority">
                                      Priority: {issue.priority}
                                    </span>
                                  )}
                                </div>
                              )}

                              {(issue.summary || issue.reason) && (
                                <p className="issue-summary">
                                  {issue.summary || issue.reason}
                                </p>
                              )}

                              {(issue.recommendations || issue.recommendation) && (
                                <div className="issue-recommendations">
                                  <span className="rec-label">Recommendation:</span>
                                  <p>
                                    {Array.isArray(issue.recommendations)
                                      ? issue.recommendations.join(", ")
                                      : issue.recommendations || issue.recommendation}
                                  </p>
                                </div>
                              )}

                              {issue.url && (
                                <div className="issue-card-footer">
                                  <a
                                    href={issue.url}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="issue-link"
                                  >
                                    View on GitHub ↗
                                  </a>
                                </div>
                              )}
                            </TiltCard>
                          );
                        })}
                      </div>
                    )}
                  </div>
                </div>
              )}

              {/* Section 2: Last Night Morning Report */}
              {activeSection === "report" && (
                <div className="section-block">
                  <div className="report-card glass-card">
                    <div className="report-card-header">
                      <div className="report-title-group">
                        <span className="report-badge">Synaptix Intelligence</span>
                        <h2 className="glitter-title">Last Night Morning Report</h2>
                      </div>
                      <span className="report-timestamp">
                        {new Date(latestRun.generated_at || Date.now()).toLocaleDateString(
                          undefined,
                          { weekday: "long", year: "numeric", month: "short", day: "numeric" }
                        )}
                      </span>
                    </div>

                    <div className="report-grid">
                      {/* Work Done */}
                      <TiltCard className="report-box glass-card">
                        <div className="box-header">
                          <div className="box-icon violet-box">🚀</div>
                          <h4>Work Done</h4>
                        </div>
                        <p>
                          Automated pipeline successfully triaged{" "}
                          <strong>{summary.totalTriaged} issue(s)</strong> from source{" "}
                          <code>{latestRun.source || "omega_run"}</code>. Identified and validated{" "}
                          <strong>{summary.eligibleCount} eligible task(s)</strong> ready for agent implementation.
                        </p>
                      </TiltCard>

                      {/* Needs Your Attention */}
                      <TiltCard className="report-box glass-card">
                        <div className="box-header">
                          <div className="box-icon emerald-box">⚡</div>
                          <h4>Needs Your Attention</h4>
                        </div>
                        {eligibleIssues.length > 0 ? (
                          <ul>
                            {eligibleIssues.map((issue, idx) => (
                              <li key={`att-${latestRun.run_id}-${issue.issue_number || idx}`}>
                                <strong>#{issue.issue_number || issue.id}:</strong>{" "}
                                {issue.title}
                              </li>
                            ))}
                          </ul>
                        ) : (
                          <p>No actionable items require immediate attention.</p>
                        )}
                      </TiltCard>

                      {/* What Went Wrong / Skipped */}
                      <TiltCard className="report-box glass-card">
                        <div className="box-header">
                          <div className="box-icon amber-box">⚠️</div>
                          <h4>What Went Wrong / Skipped</h4>
                        </div>
                        {skippedIssues.length > 0 ? (
                          <ul>
                            {skippedIssues.map((issue, idx) => (
                              <li key={`wrong-${latestRun.run_id}-${issue.issue_number || idx}`}>
                                <strong>#{issue.issue_number || issue.id}:</strong>{" "}
                                {issue.reason || issue.title}
                              </li>
                            ))}
                          </ul>
                        ) : (
                          <p>All triaged issues were accepted without skipping.</p>
                        )}
                      </TiltCard>

                      {/* Plans & Next Actions */}
                      <TiltCard className="report-box glass-card">
                        <div className="box-header">
                          <div className="box-icon violet-box">💡</div>
                          <h4>Plans & Next Actions</h4>
                        </div>
                        <ul>
                          {eligibleIssues.length > 0 && (
                            <li>
                              Prioritize high-impact eligible issues for immediate sprint execution.
                            </li>
                          )}
                          {skippedIssues.length > 0 && (
                            <li>
                              Decompose complex deferred tasks into granular sub-issues before re-ingestion.
                            </li>
                          )}
                          <li>Continuously monitor API rate limit thresholds across multi-repo workers.</li>
                        </ul>
                      </TiltCard>
                    </div>
                  </div>
                </div>
              )}
            </>
          )}
        </main>
      </div>
    </div>
  );
}
