import json
import os
import time
import urllib.request
import urllib.error

def fetch_react_issues():
    formatted = []
    page = 1
    while len(formatted) < 30 and page <= 5:
        url = f"https://api.github.com/repos/react/react/issues?state=open&per_page=100&page={page}"
        headers = {
            "Accept": "application/vnd.github.v3+json",
            "User-Agent": "ai-github-issues-finder"
        }
        
        req = urllib.request.Request(url, headers=headers)
        
        try:
            with urllib.request.urlopen(req) as response:
                if response.status == 200:
                    data = json.loads(response.read().decode('utf-8'))
                else:
                    print(f"Unexpected status code: {response.status}")
                    break
        except urllib.error.HTTPError as e:
            if e.code in [403, 429]:
                print("Rate limit hit or forbidden response. Waiting 60 seconds...")
                time.sleep(60)
                continue
            else:
                print(f"HTTP Error: {e.code} - {e.reason}")
                break
        except Exception as e:
            print(f"Error fetching issues: {e}")
            break

        if not data:
            break

        for item in data:
            if 'pull_request' in item:
                continue
                
            formatted.append({
                "id": item.get("id"),
                "repository": "react/react",
                "number": item.get("number"),
                "title": item.get("title"),
                "url": item.get("html_url"),
                "labels": [l["name"] for l in item.get("labels", [])],
                "state": item.get("state"),
                "assignees": [a["login"] for a in item.get("assignees", [])],
                "hasLinkedPR": False,
                "eligibility": True
            })
            
            if len(formatted) >= 30:
                break
        page += 1

    os.makedirs("docs", exist_ok=True)
    with open("docs/real-issues.json", "w", encoding="utf-8") as f:
        json.dump(formatted, f, indent=2, ensure_ascii=False)
    
    print(f"Successfully saved {len(formatted)} issues to docs/real-issues.json")

if __name__ == "__main__":
    fetch_react_issues()
