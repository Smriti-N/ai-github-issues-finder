import unittest
from python_backend.issue_analyzer import IssueAnalyzer
from python_backend.schemas import GitHubIssue

class TestIssueAnalyzer(unittest.TestCase):
    def setUp(self):
        self.analyzer = IssueAnalyzer()

    def test_analyze_bug(self):
        issue = GitHubIssue(1, "Fix the bug", "url", "user", "2026-01-01", True)
        results = self.analyzer.analyze([issue])
        self.assertEqual(results[0].category, "bug")
        self.assertGreaterEqual(results[0].priority_score, 0.7)
        self.assertTrue(results[0].needs_human_attention)
        self.assertEqual(results[0].processing_status, "COMPLETED")

    def test_analyze_feature(self):
        issue = GitHubIssue(2, "Add new feature", "url", "user", "2026-01-01", True)
        results = self.analyzer.analyze([issue])
        self.assertEqual(results[0].category, "feature")
        self.assertEqual(results[0].priority_score, 0.5)
        self.assertFalse(results[0].needs_human_attention)

    def test_analyze_general(self):
        issue = GitHubIssue(3, "Update docs", "url", "user", "2026-01-01", True)
        results = self.analyzer.analyze([issue])
        self.assertEqual(results[0].category, "general")
        self.assertEqual(results[0].priority_score, 0.3)
        self.assertFalse(results[0].needs_human_attention)

    def test_processing_timestamp(self):
        issue = GitHubIssue(4, "Test time", "url", "user", "2026-01-01", True)
        results = self.analyzer.analyze([issue])
        self.assertIsNotNone(results[0].processing_timestamp)

if __name__ == '__main__':
    unittest.main()
