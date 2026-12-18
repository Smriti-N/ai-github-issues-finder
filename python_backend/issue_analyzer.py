from typing import List
from datetime import datetime
from .schemas import GitHubIssue, AnalysisResult

class IssueAnalyzer:
    def analyze(self, issues: List[GitHubIssue]) -> List[AnalysisResult]:
        results = []
        for issue in issues:
            if not issue.is_eligible:
                continue
            
            # Simple keyword-based analysis
            title_lower = issue.title.lower()
            if "bug" in title_lower or "error" in title_lower:
                category = "bug"
                priority = 0.8
            elif "feature" in title_lower:
                category = "feature"
                priority = 0.5
            else:
                category = "general"
                priority = 0.3

            results.append(AnalysisResult(
                issue_id=issue.id,
                priority_score=priority,
                category=category,
                summary=f"Automated summary for: {issue.title}",
                recommended_action="Investigate labels and related discussions.",
                processing_status="COMPLETED",
                needs_human_attention=priority > 0.7,
                processing_timestamp=datetime.now().isoformat()
            ))
        return results
