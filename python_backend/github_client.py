import requests
import time
from typing import List, Dict, Any
from .utils import setup_logger

logger = setup_logger()

class GitHubClient:
    def __init__(self, token: str, repo_owner: str, repo_name: str):
        self.token = token
        self.repo_owner = repo_owner
        self.repo_name = repo_name
        self.base_url = f"https://api.github.com/repos/{repo_owner}/{repo_name}"
        self.headers = {
            "Authorization": f"token {token}",
            "Accept": "application/vnd.github.v3+json"
        }

    def _handle_rate_limit(self, response: requests.Response):
        """Wait if we hit a rate limit."""
        if response.status_code in [403, 429]:
            reset_time = int(response.headers.get("X-RateLimit-Reset", time.time() + 60))
            sleep_time = max(reset_time - time.time(), 5)
            logger.warning(f"Rate limit hit. Sleeping for {int(sleep_time)} seconds.")
            time.sleep(sleep_time)
            return True
        return False

    def get_issues(self) -> List[Dict[str, Any]]:
        all_issues = []
        url = f"{self.base_url}/issues"
        params = {"state": "open", "per_page": 100, "page": 1}

        while url:
            try:
                response = requests.get(url, headers=self.headers, params=params)
                
                if self._handle_rate_limit(response):
                    continue
                
                response.raise_for_status()
                
                data = response.json()
                for item in data:
                    # Normalize: ensure pull_request field is explicit
                    item['is_pull_request'] = 'pull_request' in item
                    all_issues.append(item)
                
                # Pagination
                if 'next' in response.links:
                    url = response.links['next']['url']
                    params = None # Parameters are in the URL now
                else:
                    url = None

            except requests.exceptions.HTTPError as e:
                logger.error(f"HTTP Error: {e.response.status_code} - {e.response.text}")
                if e.response.status_code == 401:
                    logger.error("Authentication failed. Check your GITHUB_TOKEN.")
                raise
            except requests.exceptions.RequestException as e:
                logger.error(f"Network error occurred: {e}")
                raise
        
        logger.info(f"Successfully fetched {len(all_issues)} issues.")
        return all_issues
