#!/usr/bin/env python3
"""Mirror pending GitHub PR reviewers into the linked DOCSP Jira field.

The sync is deliberately one-way (GitHub -> Jira) and fail-closed: it writes an
exact set only when every requested individual reviewer resolves unambiguously.
Team requests are reported to the configured Slack webhook and are not
expanded into people.
"""

from __future__ import annotations

import argparse
import datetime as dt
import json
import os
import re
import sys
import urllib.error
import urllib.parse
import urllib.request
from pathlib import Path
from typing import Any

JIRA_FIELD = "customfield_14873"
JIRA_PROJECT = "DOCSP"
JIRA_TEST_LABEL = "external-reviewer-sync-test"
MAP_ENV = "EXTERNAL_REVIEWER_MAP"
HTTP_TIMEOUT = 20
ISSUE_KEY_RE = re.compile(r"(?<![A-Z0-9])(DOCSP-\d+)(?!\d)", re.IGNORECASE)


class SyncError(RuntimeError):
    """A safe-to-report failure that should prevent a Jira write."""


class NoIssueKeyError(SyncError):
    """The PR has no DOCSP key, so it is not ours to sync. Not a failure."""


def normalize_name(value: str | None) -> str:
    """Normalize names for strict equality matching, not fuzzy matching."""
    return " ".join((value or "").split()).casefold()


def issue_keys(text: str | None) -> list[str]:
    return list(dict.fromkeys(key.upper() for key in ISSUE_KEY_RE.findall(text or "")))


def jira_key_from_pr(title: str, branch: str) -> str:
    """Extract one DOCSP key; never guess if title and branch disagree."""
    title_keys = issue_keys(title)
    branch_keys = issue_keys(branch)
    if len(title_keys) > 1 or len(branch_keys) > 1:
        raise SyncError("PR title or branch contains multiple DOCSP keys; skipping Jira sync.")
    if title_keys and branch_keys and title_keys[0] != branch_keys[0]:
        raise SyncError(
            f"PR title key {title_keys[0]} conflicts with branch key {branch_keys[0]}; "
            "skipping Jira sync."
        )
    if title_keys:
        return title_keys[0]
    if branch_keys:
        return branch_keys[0]
    raise NoIssueKeyError("No DOCSP-12345 key found in PR title or branch; skipping Jira sync.")


def parse_jira_datetime(value: str) -> dt.datetime:
    parsed = dt.datetime.fromisoformat(value.replace("Z", "+00:00"))
    if parsed.tzinfo is None:
        parsed = parsed.replace(tzinfo=dt.timezone.utc)
    return parsed.astimezone(dt.timezone.utc)


def created_on_or_after(created: str, cutoff: str) -> bool:
    """Return whether an issue/PR was created on or after the go-live instant.

    Date-only cutoffs are accepted for tests and interpreted as midnight UTC;
    production configuration should use an exact UTC timestamp.
    """
    if re.fullmatch(r"\d{4}-\d{2}-\d{2}", cutoff):
        cutoff = f"{cutoff}T00:00:00Z"
    return parse_jira_datetime(created) >= parse_jira_datetime(cutoff)


def jira_field_names(value: Any) -> set[str]:
    """Read Jira multi-user picker values into a normalized username set."""
    if value in (None, "", []):
        return set()
    if not isinstance(value, list):
        raise SyncError(f"Jira field {JIRA_FIELD} has an unexpected non-list value; not overwriting it.")
    names: set[str] = set()
    for user in value:
        if not isinstance(user, dict) or not (user.get("name") or user.get("key")):
            raise SyncError(f"Jira field {JIRA_FIELD} contains an unexpected user value; not overwriting it.")
        names.add((user.get("name") or user.get("key")).casefold())
    return names


def exact_jira_match(github_name: str, candidates: list[dict[str, Any]]) -> tuple[dict[str, Any] | None, str]:
    """Accept only one exact active MongoDB user; return a safe failure reason otherwise."""
    wanted = normalize_name(github_name)
    matches = [
        user
        for user in candidates
        if normalize_name(user.get("displayName")) == wanted
        and user.get("active") is True
        and str(user.get("name") or "").casefold().endswith("@mongodb.com")
    ]
    if len(matches) == 1:
        return matches[0], "matched"
    if not matches:
        return None, "No exact active @mongodb.com Jira user matched the GitHub display name."
    return None, f"Display name matched {len(matches)} active @mongodb.com Jira users; manual mapping is needed."


def event_pull_request(event: dict[str, Any]) -> dict[str, Any]:
    pull_request = event.get("pull_request")
    if not pull_request and isinstance(event.get("review"), dict):
        pull_request = event["review"].get("pull_request")
    if not isinstance(pull_request, dict):
        raise SyncError("Event did not include a pull request.")
    return pull_request


def _load_config(raw: str | None = None) -> dict[str, Any]:
    """Read the reviewer config from the EXTERNAL_REVIEWER_MAP secret (never from the repo)."""
    raw = os.environ.get(MAP_ENV, "") if raw is None else raw
    if not raw.strip():
        raise SyncError(f"{MAP_ENV} secret is not set; no Jira write attempted.")
    try:
        data = json.loads(raw)
    except json.JSONDecodeError as exc:
        raise SyncError(f"{MAP_ENV} is not valid JSON: {exc.msg}") from None
    if not isinstance(data, dict):
        raise SyncError(f'{MAP_ENV} must be a JSON object with "overrides" and "writers".')
    return data


def load_mapping(raw: str | None = None) -> dict[str, str]:
    """GitHub login -> Jira username overrides."""
    overrides = _load_config(raw).get("overrides", {})
    if not isinstance(overrides, dict) or any(
        not isinstance(k, str) or not isinstance(v, str) for k, v in overrides.items()
    ):
        raise SyncError('"overrides" must be a JSON object of GitHub logins to Jira usernames.')
    return {login.casefold(): username for login, username in overrides.items()}


def load_writers(raw: str | None = None) -> set[str]:
    """GitHub logins of internal reviewers (writers, Docs Platform); never written to External Reviewer.

    "writers" may be a list of logins or an object of login -> display name (names are for humans only).
    """
    writers = _load_config(raw).get("writers", [])
    if isinstance(writers, dict):
        writers = list(writers)
    if not isinstance(writers, list) or any(not isinstance(w, str) for w in writers):
        raise SyncError('"writers" must be a JSON list of GitHub logins or an object of login -> name.')
    return {w.casefold() for w in writers}


def _http_json(
    url: str,
    *,
    method: str = "GET",
    token: str,
    body: dict[str, Any] | None = None,
    accept: str = "application/json",
) -> dict[str, Any]:
    headers = {
        "Authorization": f"Bearer {token}",
        "Accept": accept,
        "User-Agent": "docs-external-reviewer-sync",
    }
    payload = None
    if body is not None:
        headers["Content-Type"] = "application/json"
        payload = json.dumps(body).encode("utf-8")
    request = urllib.request.Request(url, data=payload, headers=headers, method=method)
    try:
        with urllib.request.urlopen(request, timeout=HTTP_TIMEOUT) as response:
            content = response.read().decode("utf-8")
            return json.loads(content) if content else {}
    except urllib.error.HTTPError as exc:
        detail = exc.read().decode("utf-8", errors="replace")[:500]
        # Do not include request headers or token in error text.
        raise SyncError(f"API request failed with HTTP {exc.code}: {detail}") from exc
    except (urllib.error.URLError, TimeoutError, json.JSONDecodeError) as exc:
        raise SyncError(f"API request failed: {exc}") from exc


class GitHubApi:
    def __init__(self, token: str, repository: str):
        self.token = token
        self.repository = repository

    def get(self, path: str) -> dict[str, Any]:
        return _http_json(
            f"https://api.github.com{path}",
            token=self.token,
            accept="application/vnd.github+json",
        )

    def pull_request(self, number: int) -> dict[str, Any]:
        owner, repo = self.repository.split("/", 1)
        return self.get(f"/repos/{owner}/{repo}/pulls/{number}")

    def requested_reviewers(self, number: int) -> tuple[list[dict[str, Any]], list[dict[str, Any]]]:
        owner, repo = self.repository.split("/", 1)
        response = self.get(f"/repos/{owner}/{repo}/pulls/{number}/requested_reviewers?per_page=100")
        return response.get("users", []), response.get("teams", [])

    def user(self, login: str) -> dict[str, Any]:
        return self.get(f"/users/{urllib.parse.quote(login, safe='')}")


class JiraApi:
    def __init__(self, base_url: str, token: str):
        self.base_url = base_url.rstrip("/")
        self.token = token

    def get(self, path: str) -> dict[str, Any]:
        return _http_json(f"{self.base_url}/rest/api/2{path}", token=self.token)

    def put(self, path: str, body: dict[str, Any]) -> dict[str, Any]:
        return _http_json(f"{self.base_url}/rest/api/2{path}", method="PUT", token=self.token, body=body)

    def permission(self, permission: str) -> bool:
        result = self.get(f"/mypermissions?permissions={urllib.parse.quote(permission)}")
        return bool(result.get("permissions", {}).get(permission, {}).get("havePermission"))

    def issue(self, issue_key: str) -> dict[str, Any]:
        fields = urllib.parse.quote(f"created,labels,{JIRA_FIELD}")
        return self.get(f"/issue/{urllib.parse.quote(issue_key)}?fields={fields}")

    def user(self, username: str) -> dict[str, Any]:
        return self.get(f"/user?username={urllib.parse.quote(username, safe='@._-')}")

    def search_users(self, display_name: str) -> list[dict[str, Any]]:
        query = urllib.parse.quote(display_name)
        result = self.get(f"/user/search?username={query}&includeInactive=false&maxResults=50")
        return result if isinstance(result, list) else []

    def create_test_issue(self) -> tuple[str, bool]:
        """Create one clearly labeled test issue, idempotently, for the live test."""
        cutoff = os.environ.get("EXTERNAL_REVIEWER_SYNC_START_AT", "").strip()
        if not cutoff:
            raise SyncError("Set EXTERNAL_REVIEWER_SYNC_START_AT before creating a test ticket.")
        if re.fullmatch(r"\d{4}-\d{2}-\d{2}", cutoff):
            cutoff = f"{cutoff}T00:00:00Z"
        jql = urllib.parse.quote(
            f'project = {JIRA_PROJECT} AND labels = "{JIRA_TEST_LABEL}" '
            'AND summary ~ "External Reviewer Sync" '
            'AND statusCategory != Done'
        )
        found = self.get(f"/search?jql={jql}&fields=key,created&maxResults=50")
        existing = [
            issue
            for issue in found.get("issues", [])
            if created_on_or_after(issue.get("fields", {}).get("created", ""), cutoff)
        ]
        if existing:
            return existing[0]["key"], False
        payload = {
            "fields": {
                "project": {"key": JIRA_PROJECT},
                "summary": "[TEST ONLY] External Reviewer Sync",
                "description": (
                    "TEST ONLY: Disposable issue for validating the GitHub requested-reviewer "
                    "to Jira External Reviewer sync. Do not use for product work."
                ),
                "issuetype": {"name": "Task"},
                "labels": [JIRA_TEST_LABEL, "test-only"],
            }
        }
        result = _http_json(
            f"{self.base_url}/rest/api/2/issue",
            method="POST",
            token=self.token,
            body=payload,
        )
        key = result.get("key")
        if not key:
            raise SyncError("Jira accepted test-issue creation but returned no issue key.")
        return key, True


def resolve_reviewer(
    login: str,
    github: GitHubApi,
    jira: JiraApi,
    mappings: dict[str, str],
) -> tuple[dict[str, Any] | None, dict[str, Any]]:
    """Resolve one GitHub account to one active Jira username, without guessing."""
    if login.casefold() in mappings:
        jira_username = mappings[login.casefold()]
        try:
            user = jira.user(jira_username)
        except SyncError as exc:
            return None, {"login": login, "reason": f"Configured Jira mapping could not be verified: {exc}", "candidates": []}
        if user.get("active") is True and str(user.get("name") or "").casefold().endswith("@mongodb.com"):
            return {"login": login, "jira_name": user["name"], "display_name": user.get("displayName", login)}, {}
        return None, {
            "login": login,
            "reason": "Configured Jira mapping is not an active @mongodb.com account.",
            "candidates": [],
        }

    github_user = github.user(login)
    display_name = (github_user.get("name") or "").strip()
    if not display_name:
        return None, {"login": login, "reason": "GitHub profile has no display name.", "candidates": []}
    candidates = jira.search_users(display_name)
    match, reason = exact_jira_match(display_name, candidates)
    if match:
        return {
            "login": login,
            "jira_name": match["name"],
            "display_name": match.get("displayName", display_name),
        }, {}
    candidate_details = [
        {
            "displayName": user.get("displayName", "(no display name)"),
            "username": user.get("name", "(no username)"),
            "active": user.get("active"),
        }
        for user in candidates
        if normalize_name(user.get("displayName")) == normalize_name(display_name)
    ]
    return None, {
        "login": login,
        "display_name": display_name,
        "reason": reason,
        "candidates": candidate_details,
    }


def slack_notify(webhook_url: str, message: str) -> None:
    """Post a message to a Slack incoming webhook (channel or DM chosen when the webhook was made)."""
    request = urllib.request.Request(
        webhook_url,
        data=json.dumps({"text": message}).encode("utf-8"),
        headers={"Content-Type": "application/json"},
        method="POST",
    )
    try:
        with urllib.request.urlopen(request, timeout=HTTP_TIMEOUT) as response:
            body = response.read().decode("utf-8", "replace").strip()
    except urllib.error.HTTPError as exc:
        # Never include the URL: it is a secret.
        raise SyncError(f"Could not send Slack notification (HTTP {exc.code}).") from None
    except (urllib.error.URLError, TimeoutError):
        raise SyncError("Could not send Slack notification (network error).") from None
    # Classic incoming webhooks answer "ok"; Workflow Builder webhooks answer {"ok": true}.
    try:
        accepted = body == "ok" or json.loads(body).get("ok") is True
    except (json.JSONDecodeError, AttributeError):
        accepted = False
    if not accepted:
        raise SyncError("Could not send Slack notification (unexpected response).")


def append_summary(markdown: str) -> None:
    summary_path = os.environ.get("GITHUB_STEP_SUMMARY")
    if summary_path:
        with open(summary_path, "a", encoding="utf-8") as summary:
            summary.write(markdown.rstrip() + "\n")


def emit(message: str) -> None:
    print(message)
    append_summary(message)


def exception_message(issue_key: str, pr: dict[str, Any], unresolved: list[dict[str, Any]], teams: list[dict[str, Any]]) -> str:
    lines = [
        f"*External Reviewer sync needs attention* for <{pr.get('html_url', '')}|{issue_key} / PR #{pr.get('number')}>",
    ]
    for item in unresolved:
        lines.append(
            f"• GitHub `{item['login']}` ({item.get('display_name', 'no display name')}): {item['reason']}"
        )
        for candidate in item.get("candidates", []):
            lines.append(
                f"  – Jira candidate: {candidate['displayName']} (`{candidate['username']}`, active={candidate['active']})"
            )
    for team in teams:
        lines.append(f"• GitHub team `{team.get('slug', 'unknown')}` was requested; Jira's people field cannot represent teams.")
    if unresolved:
        lines.append("No Jira field update was made because at least one requested person could not be mapped. Add/fix the mapping, then rerun the sync.")
    else:
        lines.append("Mapped individual reviewers will be synced; teams are omitted from Jira and need manual follow-up.")
    return "\n".join(lines)


def sync(event: dict[str, Any], *, dry_run: bool, manual_test: bool = False) -> None:
    repository = os.environ.get("GITHUB_REPOSITORY", "")
    if repository.casefold() != "10gen/docs-mongodb-internal":
        raise SyncError(f"Refusing to run outside 10gen/docs-mongodb-internal (got {repository or 'unset'}).")
    jira_base = os.environ.get("JIRA_BASE_URL", "").strip()
    jira_token = os.environ.get("JIRA_API_TOKEN", "")
    github_token = os.environ.get("GITHUB_TOKEN", "")
    if not all((jira_base, jira_token, github_token)):
        raise SyncError("Missing JIRA_BASE_URL, JIRA_API_TOKEN, or GITHUB_TOKEN; no Jira write attempted.")

    event_name = os.environ.get("GITHUB_EVENT_NAME", "")
    pr = event_pull_request(event)
    action = event.get("action", "")
    issue_key = jira_key_from_pr(pr.get("title", ""), pr.get("head", {}).get("ref", ""))
    if manual_test and ("TEST ONLY" not in pr.get("title", "").upper()):
        raise SyncError("Manual write test is restricted to a PR whose title contains TEST ONLY.")

    github = GitHubApi(github_token, repository)
    jira = JiraApi(jira_base, jira_token)
    issue = jira.issue(issue_key)
    fields = issue.get("fields", {})
    labels = {str(label).casefold() for label in fields.get("labels", [])}
    if manual_test and JIRA_TEST_LABEL not in labels:
        raise SyncError(f"Manual Jira write test is restricted to issues labeled {JIRA_TEST_LABEL}.")

    cutoff = os.environ.get("EXTERNAL_REVIEWER_SYNC_START_AT", "").strip()
    if not cutoff:
        raise SyncError("EXTERNAL_REVIEWER_SYNC_START_AT is not configured; failing closed without a write.")
    if not created_on_or_after(pr.get("created_at", ""), cutoff):
        emit(f"Skipped {issue_key}: PR predates the configured forward-only cutoff {cutoff}.")
        return
    if not created_on_or_after(fields.get("created", ""), cutoff):
        emit(f"Skipped {issue_key}: Jira issue predates the configured forward-only cutoff {cutoff}.")
        return

    if not jira.permission("USER_PICKER"):
        raise SyncError("Jira service account lacks global USER_PICKER permission; no Jira write attempted.")

    if action == "closed" or pr.get("state") == "closed" or pr.get("draft"):
        gh_reviewers: list[dict[str, Any]] = []
        gh_teams: list[dict[str, Any]] = []
    else:
        gh_reviewers, gh_teams = github.requested_reviewers(int(pr["number"]))

    mapping = load_mapping()
    writers = load_writers()
    resolved_by_jira_username: dict[str, dict[str, Any]] = {}
    unresolved: list[dict[str, Any]] = []
    seen_logins: set[str] = set()
    for reviewer in gh_reviewers:
        login = str(reviewer.get("login", "")).strip()
        if not login or login.casefold() in seen_logins:
            continue
        seen_logins.add(login.casefold())
        if login.casefold() in writers:
            continue  # internal tech writer / copy reviewer, not an external reviewer
        try:
            result, failure = resolve_reviewer(login, github, jira, mapping)
        except SyncError as exc:
            result, failure = None, {"login": login, "reason": str(exc), "candidates": []}
        if result:
            resolved_by_jira_username.setdefault(result["jira_name"].casefold(), result)
        else:
            unresolved.append(failure)

    slack_message = ""
    slack_sent = False
    if unresolved or gh_teams:
        slack_message = exception_message(issue_key, pr, unresolved, gh_teams)
        append_summary("### External Reviewer exceptions\n\n" + slack_message)
        webhook = os.environ.get("EXTERNAL_REVIEWER_SLACK_WEBHOOK", "")
        if not webhook:
            raise SyncError("Reviewer exception found, but the Slack webhook is not configured; no Jira write attempted.")
        slack_notify(webhook, slack_message)
        slack_sent = True

    if unresolved:
        emit(f"Sync skipped for {issue_key}: {len(unresolved)} reviewer identity issue(s); Slack notified={slack_sent}.")
        return

    resolved = sorted(resolved_by_jira_username.values(), key=lambda user: user["jira_name"].casefold())
    desired_names = {user["jira_name"].casefold() for user in resolved}
    existing_names = jira_field_names(fields.get(JIRA_FIELD))
    desired_payload = [{"name": user["jira_name"]} for user in resolved]
    if existing_names == desired_names:
        emit(f"{issue_key}: Jira {JIRA_FIELD} already matches the current requested individual reviewers; no change.")
        return

    old_display = sorted(existing_names)
    new_display = sorted(desired_names)
    if dry_run:
        emit(f"DRY RUN — {issue_key} {JIRA_FIELD}: would replace {old_display} with {new_display}.")
        return

    # Jira's multi-user picker update replaces the entire array. Use null to
    # clear it when no individual reviewers are currently requested.
    payload = {"fields": {JIRA_FIELD: desired_payload if desired_payload else None}}
    jira.put(f"/issue/{urllib.parse.quote(issue_key)}", payload)
    verified = jira.issue(issue_key).get("fields", {}).get(JIRA_FIELD)
    if jira_field_names(verified) != desired_names:
        raise SyncError(f"Jira accepted the update but {JIRA_FIELD} did not read back as requested.")
    emit(f"Updated {issue_key} {JIRA_FIELD} to {len(desired_names)} pending individual reviewer(s).")


def run_permission_check() -> None:
    jira = JiraApi(os.environ["JIRA_BASE_URL"], os.environ["JIRA_API_TOKEN"])
    allowed = jira.permission("USER_PICKER")
    emit(f"Jira USER_PICKER permission: {'available' if allowed else 'MISSING'}.")
    if not allowed:
        raise SyncError("Service account cannot write Jira user-picker fields until USER_PICKER is granted.")


def run_slack_check() -> None:
    webhook = os.environ.get("EXTERNAL_REVIEWER_SLACK_WEBHOOK", "")
    if not webhook:
        raise SyncError("EXTERNAL_REVIEWER_SLACK_WEBHOOK is missing.")
    slack_notify(webhook, "TEST ONLY: External Reviewer Sync Slack check. No action is needed.")
    emit("Sent TEST ONLY Slack message to the configured webhook.")


def run_create_test_ticket() -> None:
    jira = JiraApi(os.environ["JIRA_BASE_URL"], os.environ["JIRA_API_TOKEN"])
    issue_key, created = jira.create_test_issue()
    emit(f"{'Created' if created else 'Found existing'} TEST ONLY Jira issue: `{issue_key}`.")
    output_path = os.environ.get("GITHUB_OUTPUT")
    if output_path:
        with open(output_path, "a", encoding="utf-8") as output:
            output.write(f"test_issue_key={issue_key}\n")


def main() -> int:
    parser = argparse.ArgumentParser()
    parser.add_argument(
        "--action",
        choices=("sync", "permission-check", "slack-check", "create-test-ticket"),
        default="sync",
    )
    parser.add_argument("--event-file", default=os.environ.get("GITHUB_EVENT_PATH", ""))
    parser.add_argument("--pr-number", type=int)
    parser.add_argument("--dry-run", action="store_true")
    parser.add_argument("--manual-test", action="store_true")
    args = parser.parse_args()

    try:
        if args.action == "permission-check":
            run_permission_check()
        elif args.action == "slack-check":
            run_slack_check()
        elif args.action == "create-test-ticket":
            run_create_test_ticket()
        else:
            if args.pr_number:
                repository = os.environ.get("GITHUB_REPOSITORY", "")
                token = os.environ.get("GITHUB_TOKEN", "")
                if not repository or not token:
                    raise SyncError("GITHUB_REPOSITORY and GITHUB_TOKEN are required for manual PR sync.")
                pull_request = GitHubApi(token, repository).pull_request(args.pr_number)
                event = {"action": "manual_sync", "pull_request": pull_request}
            else:
                if not args.event_file:
                    raise SyncError("GITHUB_EVENT_PATH or --pr-number is required for sync.")
                event = json.loads(Path(args.event_file).read_text(encoding="utf-8"))
            sync(event, dry_run=args.dry_run, manual_test=args.manual_test)
        return 0
    except NoIssueKeyError as exc:
        print(f"::notice::{exc}")
        append_summary(f"### External Reviewer sync skipped\n\n{exc}")
        return 0
    except (SyncError, KeyError, OSError, ValueError, json.JSONDecodeError) as exc:
        print(f"::error::{exc}", file=sys.stderr)
        append_summary(f"### External Reviewer sync stopped\n\n{exc}")
        return 1


if __name__ == "__main__":
    raise SystemExit(main())
