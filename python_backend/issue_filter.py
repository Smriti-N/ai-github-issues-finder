from typing import Any, Dict, List, Optional, Set, Tuple
from .schemas import GitHubIssue, SkipReason


class IssueFilter:
    """Deterministic eligibility filter for GitHub issues before AI analysis."""

    @staticmethod
    def _build_issue_key(issue: Dict[str, Any]) -> str:
        repo = str(
            issue.get("repository")
            or issue.get("repo")
            or issue.get("repo_full_name")
            or ""
        ).strip().lower()
        number = issue.get("number")
        if number is None:
            number = issue.get("issue_number")
        if repo and number is not None:
            return f"{repo}#{number}"
        return str(number) if number is not None else ""

    @staticmethod
    def _is_pull_request(issue: Dict[str, Any]) -> bool:
        if issue.get("is_pull_request") is True or issue.get("pull_request") is not None:
            return True
        url = str(issue.get("html_url") or issue.get("url") or "")
        return "/pull/" in url

    @staticmethod
    def _has_linked_pr(
        issue: Dict[str, Any],
        issue_key: str,
        linked_pr_keys: Set[str],
    ) -> bool:
        if issue_key and issue_key in linked_pr_keys:
            return True
        if issue.get("has_linked_pr") is True or bool(issue.get("linked_prs")):
            return True

        for event in issue.get("timeline_events") or []:
            if not isinstance(event, dict):
                continue
            event_type = str(event.get("event") or "").lower()
            source_issue = (event.get("source") or {}).get("issue") or {}
            if event_type == "cross-referenced" and source_issue.get("pull_request"):
                return True

        return False

    def filter(
        self,
        raw_issues: List[Dict[str, Any]],
        processed_issue_keys: Optional[Set[str]] = None,
        linked_pr_issue_keys: Optional[Set[str]] = None,
    ) -> Tuple[List[GitHubIssue], List[GitHubIssue]]:
        """Partition raw GitHub issues into (eligible_issues, skipped_issues)."""
        processed_keys = {k.strip().lower() for k in (processed_issue_keys or set())}
        linked_keys = {k.strip().lower() for k in (linked_pr_issue_keys or set())}

        eligible_issues: List[GitHubIssue] = []
        skipped_issues: List[GitHubIssue] = []

        for issue in raw_issues:
            issue_number = issue.get("number")
            if issue_number is None:
                issue_number = issue.get("issue_number", 0)

            issue_key = self._build_issue_key(issue)
            state = str(issue.get("state") or "open").strip().lower()
            assignees = issue.get("assignees") or []

            skip_reason: Optional[SkipReason] = None

            if state != "open" or issue.get("closed_at"):
                skip_reason = SkipReason.CLOSED
            elif self._is_pull_request(issue):
                skip_reason = SkipReason.PULL_REQUEST
            elif issue.get("assignee") is not None or len(assignees) > 0:
                skip_reason = SkipReason.ASSIGNED
            elif self._has_linked_pr(issue, issue_key, linked_keys):
                skip_reason = SkipReason.LINKED_PR
            elif issue_key and issue_key in processed_keys:
                skip_reason = SkipReason.ALREADY_PROCESSED

            is_eligible = skip_reason is None
            record = GitHubIssue(
                id=issue_number,
                title=issue.get("title", ""),
                url=issue.get("html_url") or issue.get("url") or "",
                author=(issue.get("user") or {}).get("login", "unknown"),
                created_at=issue.get("created_at", ""),
                is_eligible=is_eligible,
                skip_reason=skip_reason,
                processing_status="PENDING" if is_eligible else "SKIPPED",
            )

            if is_eligible:
                eligible_issues.append(record)
            else:
                skipped_issues.append(record)

        return eligible_issues, skipped_issues