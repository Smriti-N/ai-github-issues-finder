import React, { useState, useEffect, useCallback, useRef } from "react";

const API_BASE_URL =
  import.meta.env.VITE_API_BASE_URL || "http://localhost:5000";

// 3D Tilt Card Component for enhanced interactive depth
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
          background: `radial-gradient(400px circle at ${glowStyle.x}px ${glowStyle.y}px, rgba(56, 189, 248, 0.18), transparent 60%)`,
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
  const [isRefreshing, setIsRefreshing] = useState(false);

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
    <div className="app-container">
      {/* Glow ambient background elements */}
      <div className="glow-bg glow-cyan"></div>
      <div className="glow-bg glow-indigo"></div>

      {/* Header */}
      <header className="app-header">
        <div className="header-brand">
          <div className="brand-logo">
            <svg
              width="24"
              height="24"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <path d="M15 22v-4a4 4 0 0 0-1-3.5c3 0 6-2 6-5.5.08-1.25-.27-2.48-1-3.5.28-1.15.28-2.35 0-3.5 0 0-1 0-3 1.5-2.64-.5-5.36-.5-8 0C6 2 5 2 5 2c-.3 1.15-.3 2.35 0 3.5A5.403 5.403 0 0 0 4 9c0 3.5 3 5.5 6 5.5-.39.49-.68 1.05-.85 1.65-.17.6-.22 1.23-.15 1.85v4" />
              <path d="M9 18c-4.51 2-5-2-7-2" />
            </svg>
          </div>
          <div>
            <h1>AI GitHub Issues Finder</h1>
            <p className="header-subtitle">Automated Developer Triage Dashboard</p>
          </div>
        </div>

        <button
          className={`refresh-btn ${isRefreshing ? "spin" : ""}`}
          onClick={fetchLatestRun}
          disabled={isRefreshing}
          title="Refresh Data"
        >
          <svg
            width="18"
            height="18"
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
          {isRefreshing ? "Refreshing..." : "Refresh"}
        </button>
      </header>

      {/* Main Content */}
      <main className="dashboard-content">
        {loading ? (
          <div className="state-card loading-card">
            <div className="spinner"></div>
            <p>Loading latest triage run data...</p>
          </div>
        ) : error ? (
          <div className="state-card error-card">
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
          <div className="state-card empty-card">
            <div className="empty-icon">📂</div>
            <h3>No Triage Runs Available</h3>
            <p>No runs have been ingested yet into the backend.</p>
            <p className="empty-hint">
              Run <code>node scripts/send-omega-run.js</code> to ingest sample data.
            </p>
          </div>
        ) : (
          <>
            {/* Run Metadata Bar */}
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

            {/* Summary Stat Cards */}
            <section className="summary-section">
              <h2 className="section-title glitter-title">Overview Statistics</h2>
              <div className="stats-grid">
                <TiltCard className="stat-card glass-card">
                  <div className="stat-header">
                    <span className="stat-title">Total Triaged</span>
                    <span className="stat-icon violet-icon">📊</span>
                  </div>
                  <div className="stat-number violet-glow tabular-nums">
                    {summary.totalTriaged}
                  </div>
                  <div className="stat-footer">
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
                    <span>Processed issues count</span>
                  </div>
                </TiltCard>

                <TiltCard className="stat-card glass-card">
                  <div className="stat-header">
                    <span className="stat-title">Eligible</span>
                    <span className="stat-icon emerald-icon">✅</span>
                  </div>
                  <div className="stat-number emerald-glow tabular-nums">
                    {summary.eligibleCount}
                  </div>
                  <div className="stat-footer">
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
                    <span>Ready for action/fix</span>
                  </div>
                </TiltCard>

                <TiltCard className="stat-card glass-card">
                  <div className="stat-header">
                    <span className="stat-title">Skipped</span>
                    <span className="stat-icon amber-icon">⏩</span>
                  </div>
                  <div className="stat-number amber-glow tabular-nums">
                    {summary.skippedCount}
                  </div>
                  <div className="stat-footer">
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
                    <span>Skipped or pending review</span>
                  </div>
                </TiltCard>
              </div>
            </section>

            {/* Last Night Morning Report Section */}
            <section className="report-section">
              <TiltCard className="report-card glass-card">
                <div className="report-card-header">
                  <div className="report-title-group">
                    <span className="report-badge">Analysis Summary</span>
                    <h2>Last Night Morning Report</h2>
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
                  <div className="report-box box-work">
                    <div className="box-header">
                      <span className="box-icon">🚀</span>
                      <h4>Work Done</h4>
                    </div>
                    <p>
                      Automated pipeline completed triage for{" "}
                      <strong>{summary.totalTriaged} issue(s)</strong> from source{" "}
                      <code>{latestRun.source || "omega_run"}</code>. Identified{" "}
                      <strong>{summary.eligibleCount} eligible task(s)</strong> ready for development.
                    </p>
                  </div>

                  {/* Needs Your Attention */}
                  <div className="report-box box-attention">
                    <div className="box-header">
                      <span className="box-icon">⚡</span>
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
                  </div>

                  {/* What Went Wrong */}
                  <div className="report-box box-wrong">
                    <div className="box-header">
                      <span className="box-icon">⚠️</span>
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
                      <p>All triaged issues were successfully accepted without skipping.</p>
                    )}
                  </div>

                  {/* Fixes / Recommended Actions */}
                  <div className="report-box box-fixes">
                    <div className="box-header">
                      <span className="box-icon">💡</span>
                      <h4>Fixes & Next Actions</h4>
                    </div>
                    <ul>
                      {eligibleIssues.length > 0 && (
                        <li>
                          Prioritize implementing backoff / retry logic for eligible issues.
                        </li>
                      )}
                      {skippedIssues.length > 0 && (
                        <li>
                          Decompose complex architectural refactoring tasks into modular sub-tasks before re-ingesting.
                        </li>
                      )}
                      <li>Verify API rate limit threshold configs across ingestion workers.</li>
                    </ul>
                  </div>
                </div>
              </TiltCard>
            </section>

            {/* Issues Section */}
            <section className="issues-section">
              <div className="issues-header">
                <h2>Triaged GitHub Issues</h2>
                {/* Filter Tabs */}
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

              {/* Issues List */}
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
                            <h3 className="issue-title">{issue.title}</h3>
                          </div>
                          <span
                            className={`status-pill ${
                              isEligible ? "pill-eligible" : "pill-skipped"
                            }`}
                          >
                            {status}
                          </span>
                        </div>

                        {/* Additional fields if present */}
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
            </section>
          </>
        )}
      </main>
    </div>
  );
}
