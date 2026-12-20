from dataclasses import dataclass, field
from typing import Optional, List
from enum import Enum
from datetime import datetime


class SkipReason(Enum):
    CLOSED = "CLOSED"
    PULL_REQUEST = "PULL_REQUEST"
    ASSIGNED = "ASSIGNED"
    LINKED_PR = "LINKED_PR"
    ALREADY_PROCESSED = "ALREADY_PROCESSED"


@dataclass
class GitHubIssue:
    id: int
    title: str
    url: str
    author: str
    created_at: str
    is_eligible: bool
    skip_reason: Optional[SkipReason] = None
    processing_status: str = "PENDING"


@dataclass
class FilterResult:
    eligible_issues: List[GitHubIssue] = field(default_factory=list)
    skipped_issues: List[GitHubIssue] = field(default_factory=list)


@dataclass
class AnalysisResult:
    issue_id: int
    priority_score: float = 0.0
    category: str = "uncategorized"
    summary: str = ""
    recommended_action: str = ""
    processing_status: str = "PENDING"
    needs_human_attention: bool = False
    processing_timestamp: str = field(default_factory=lambda: datetime.now().isoformat())