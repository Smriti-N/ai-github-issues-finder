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
            "is_pull_request": False,
        }
        eligible, skipped = self.filter.filter([mock_issue])
        self.assertEqual(eligible, [])
        self.assertEqual(len(skipped), 1)
        self.assertFalse(skipped[0].is_eligible)
        self.assertEqual(skipped[0].skip_reason, SkipReason.CLOSED)
        self.assertEqual(skipped[0].processing_status, "SKIPPED")

    def test_filter_assigned_issue(self):
        mock_issue = {
            "number": 2,
            "title": "Assigned Issue",
            "html_url": "http://test.com/2",
            "user": {"login": "user1"},
            "created_at": "2026-01-01T00:00:00Z",
            "state": "open",
            "assignee": {"login": "other_user"},
            "is_pull_request": False,
        }
        eligible, skipped = self.filter.filter([mock_issue])
        self.assertEqual(eligible, [])
        self.assertEqual(len(skipped), 1)
        self.assertFalse(skipped[0].is_eligible)
        self.assertEqual(skipped[0].skip_reason, SkipReason.ASSIGNED)
        self.assertEqual(skipped[0].processing_status, "SKIPPED")

    def test_filter_pull_request_item(self):
        mock_issue = {
            "number": 4,
            "title": "PR Issue",
            "html_url": "http://test.com/4",
            "user": {"login": "user1"},
            "created_at": "2026-01-01T00:00:00Z",
            "state": "open",
            "assignee": None,
            "is_pull_request": True,
        }
        eligible, skipped = self.filter.filter([mock_issue])
        self.assertEqual(eligible, [])
        self.assertEqual(len(skipped), 1)
        self.assertFalse(skipped[0].is_eligible)
        self.assertEqual(skipped[0].skip_reason, SkipReason.PULL_REQUEST)
        self.assertEqual(skipped[0].processing_status, "SKIPPED")

    def test_filter_linked_pr_via_timeline_or_key(self):
        issue_with_timeline = {
            "number": 5,
            "title": "Issue Referenced by PR",
            "html_url": "http://test.com/issues/5",
            "repository": "acme/repo",
            "user": {"login": "user1"},
            "created_at": "2026-01-01T00:00:00Z",
            "state": "open",
            "assignee": None,
            "timeline_events": [
                {
                    "event": "cross-referenced",
                    "source": {
                        "issue": {
                            "pull_request": {"url": "https://api.github.com/pulls/99"}
                        }
                    },
                }
            ],
        }
        issue_with_key = {
            "number": 6,
            "title": "Issue in Linked PR Set",
            "html_url": "http://test.com/issues/6",
            "repository": "acme/repo",
            "user": {"login": "user1"},
            "created_at": "2026-01-01T00:00:00Z",
            "state": "open",
            "assignee": None,
        }
        eligible, skipped = self.filter.filter(
            [issue_with_timeline, issue_with_key],
            linked_pr_issue_keys={"acme/repo#6"},
        )
        self.assertEqual(eligible, [])
        self.assertEqual(len(skipped), 2)
        self.assertTrue(all(item.skip_reason == SkipReason.LINKED_PR for item in skipped))
        self.assertTrue(all(item.processing_status == "SKIPPED" for item in skipped))

    def test_filter_already_processed(self):
        issue = {
            "number": 7,
            "title": "Already Analyzed",
            "html_url": "http://test.com/issues/7",
            "repository": "acme/repo",
            "user": {"login": "user1"},
            "created_at": "2026-01-01T00:00:00Z",
            "state": "open",
            "assignee": None,
        }
        eligible, skipped = self.filter.filter(
            [issue],
            processed_issue_keys={"acme/repo#7"},
        )
        self.assertEqual(eligible, [])
        self.assertEqual(len(skipped), 1)
        self.assertEqual(skipped[0].skip_reason, SkipReason.ALREADY_PROCESSED)
        self.assertEqual(skipped[0].processing_status, "SKIPPED")

    def test_filter_eligible_issue(self):
        mock_issue = {
            "number": 3,
            "title": "Good Issue",
            "html_url": "http://test.com/3",
            "repository": "acme/repo",
            "user": {"login": "user1"},
            "created_at": "2026-01-01T00:00:00Z",
            "state": "open",
            "assignee": None,
            "is_pull_request": False,
        }
        eligible, skipped = self.filter.filter([mock_issue])
        self.assertEqual(skipped, [])
        self.assertEqual(len(eligible), 1)
        self.assertTrue(eligible[0].is_eligible)
        self.assertIsNone(eligible[0].skip_reason)
        self.assertEqual(eligible[0].processing_status, "PENDING")


if __name__ == "__main__":
    unittest.main()