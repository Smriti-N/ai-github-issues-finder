import json
import os
from dataclasses import asdict
from python_backend.github_client import GitHubClient
from python_backend.issue_filter import IssueFilter
from python_backend.issue_analyzer import IssueAnalyzer
from python_backend.utils import setup_logger

def run_analysis():
    logger = setup_logger()
    logger.info("Starting analysis workflow")
    
    # Use real environment variable for the GitHub Token
    token = os.getenv("GITHUB_TOKEN")
    if not token:
        logger.error("GITHUB_TOKEN not set!")
        return

    # In practice, these would also come from env or arguments
    owner = os.getenv("REPO_OWNER", "example-owner")
    repo = os.getenv("REPO_NAME", "example-repo")
    
    client = GitHubClient(token, owner, repo)
    
    try:
        raw_issues = client.get_issues()
        eligible_issues, skipped_issues = IssueFilter().filter(raw_issues)
        logger.info(f"Filtered issues: {len(eligible_issues)} eligible, {len(skipped_issues)} skipped")
        analysis_results = IssueAnalyzer().analyze(eligible_issues)
        
        # Convert dataclasses to dictionaries for clean JSON output
        output = [asdict(res) for res in analysis_results]
        
        with open("analysis_output.json", "w", encoding="utf-8") as f:
            json.dump(output, f, indent=4, ensure_ascii=False)
            
        logger.info(f"Analysis complete. {len(output)} issues saved to analysis_output.json")
        
    except Exception as e:
        logger.error(f"Workflow failed: {e}")

if __name__ == "__main__":
    run_analysis()
