from typing import List, Dict, Any
from .schemas import GitHubIssue, SkipReason

class IssueFilter:
    def filter(self, raw_issues: List[Dict[str, Any]]) -> List[GitHubIssue]:
        eligible_issues = []
        for issue in raw_issues:
            skip_reason = None

            if issue.get('is_pull_request', False):
                skip_reason = SkipReason.LINKED_PR
            elif issue.get("state") == "closed":
                skip_reason = SkipReason.CLOSED
            elif issue.get("assignee") is not None:
                skip_reason = SkipReason.ASSIGNED

            is_eligible = (skip_reason is None)
            
            eligible_issues.append(GitHubIssue(
                id=issue["number"],
                title=issue["title"],
                url=issue.get("html_url", ""),
                author=issue.get("user", {}).get("login", "unknown"),
                created_at=issue.get("created_at", ""),
                is_eligible=is_eligible,
                skip_reason=skip_reason
            ))
        return eligible_issues
