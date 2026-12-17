import unittest
from python_backend.issue_filter import IssueFilter
from python_backend.schemas import SkipReason

class TestIssueFilter(unittest.TestCase):
    def setUp(self):
        self.filter = IssueFilter()

    def test_filter_closed_issue(self):
        mock_issue = {
            "number": 1,
            "title": "Closed Issue",
            "html_url": "http://test.com/1",
            "user": {"login": "user1"},
            "created_at": "2026-01-01T00:00:00Z",
            "state": "closed",
            "assignee": None,
            "is_pull_request": False
        }
        issues = self.filter.filter([mock_issue])
        self.assertFalse(issues[0].is_eligible)
        self.assertEqual(issues[0].skip_reason, SkipReason.CLOSED)

    def test_filter_assigned_issue(self):
        mock_issue = {
            "number": 2,
            "title": "Assigned Issue",
            "html_url": "http://test.com/2",
            "user": {"login": "user1"},
            "created_at": "2026-01-01T00:00:00Z",
            "state": "open",
            "assignee": {"login": "other_user"},
            "is_pull_request": False
        }
        issues = self.filter.filter([mock_issue])
        self.assertFalse(issues[0].is_eligible)
        self.assertEqual(issues[0].skip_reason, SkipReason.ASSIGNED)

    def test_filter_linked_pr(self):
        mock_issue = {
            "number": 4,
            "title": "PR Issue",
            "html_url": "http://test.com/4",
            "user": {"login": "user1"},
            "created_at": "2026-01-01T00:00:00Z",
            "state": "open",
            "assignee": None,
            "is_pull_request": True
        }
        issues = self.filter.filter([mock_issue])
        self.assertFalse(issues[0].is_eligible)
        self.assertEqual(issues[0].skip_reason, SkipReason.LINKED_PR)

    def test_filter_eligible_issue(self):
        mock_issue = {
            "number": 3,
            "title": "Good Issue",
            "html_url": "http://test.com/3",
            "user": {"login": "user1"},
            "created_at": "2026-01-01T00:00:00Z",
            "state": "open",
            "assignee": None,
            "is_pull_request": False
        }
        issues = self.filter.filter([mock_issue])
        self.assertTrue(issues[0].is_eligible)
        self.assertIsNone(issues[0].skip_reason)

if __name__ == '__main__':
    unittest.main()
