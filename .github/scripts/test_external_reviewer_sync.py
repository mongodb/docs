import json
import os
import tempfile
import unittest
import unittest.mock
from pathlib import Path
from unittest.mock import patch

import external_reviewer_sync as syncer


class IdentityHelpersTest(unittest.TestCase):
    def test_pr_key_can_come_from_title_or_branch(self):
        self.assertEqual(syncer.jira_key_from_pr("TEST ONLY — DOCSP-81234", "feature/test"), "DOCSP-81234")
        self.assertEqual(syncer.jira_key_from_pr("Unkeyed title", "DOCSP-81234-reviewer-sync"), "DOCSP-81234")

    def test_conflicting_or_ambiguous_keys_fail_closed(self):
        with self.assertRaises(syncer.SyncError):
            syncer.jira_key_from_pr("DOCSP-81234", "DOCSP-81235-branch")
        with self.assertRaises(syncer.SyncError):
            syncer.jira_key_from_pr("DOCSP-81234 / DOCSP-81235", "feature/test")
        with self.assertRaises(syncer.NoIssueKeyError):
            syncer.jira_key_from_pr("DOP-123 fix", "dop-123-fix")

    def test_exact_user_match_requires_one_active_company_account(self):
        users = [
            {"name": "john.williams@mongodb.com", "displayName": "John Williams", "active": True},
            {"name": "someone.else@mongodb.com", "displayName": "Other Person", "active": True},
        ]
        match, reason = syncer.exact_jira_match(" John   Williams ", users)
        self.assertEqual(match["name"], "john.williams@mongodb.com")
        self.assertEqual(reason, "matched")

    def test_exact_user_match_rejects_partial_inactive_and_ambiguous(self):
        partial = [{"name": "john.williams@mongodb.com", "displayName": "John A. Williams", "active": True}]
        match, _ = syncer.exact_jira_match("John Williams", partial)
        self.assertIsNone(match)

        inactive = [{"name": "john.williams@mongodb.com", "displayName": "John Williams", "active": False}]
        match, _ = syncer.exact_jira_match("John Williams", inactive)
        self.assertIsNone(match)

        ambiguous = [
            {"name": "john.williams@mongodb.com", "displayName": "John Williams", "active": True},
            {"name": "john.williams2@mongodb.com", "displayName": "John Williams", "active": True},
        ]
        match, reason = syncer.exact_jira_match("John Williams", ambiguous)
        self.assertIsNone(match)
        self.assertIn("2 active", reason)

    def test_jira_multi_user_field_normalizes_empty_and_populated_values(self):
        self.assertEqual(syncer.jira_field_names(None), set())
        self.assertEqual(syncer.jira_field_names([]), set())
        self.assertEqual(
            syncer.jira_field_names([{"name": "A@mongodb.com"}, {"key": "b@mongodb.com"}]),
            {"a@mongodb.com", "b@mongodb.com"},
        )
        with self.assertRaises(syncer.SyncError):
            syncer.jira_field_names({"name": "unexpected"})

    def test_forward_only_cutoff(self):
        self.assertTrue(syncer.created_on_or_after("2026-11-25T00:00:00.000+0000", "2026-11-24"))
        self.assertFalse(syncer.created_on_or_after("2026-11-23T23:59:59.000+0000", "2026-11-24"))

    def test_review_event_extracts_pull_request(self):
        event = {"review": {"pull_request": {"number": 7}}}
        self.assertEqual(syncer.event_pull_request(event)["number"], 7)
        with self.assertRaises(syncer.SyncError):
            syncer.event_pull_request({})

    def test_config_secret_has_overrides_and_writers(self):
        raw = json.dumps({"overrides": {"JWilliams-Mongo": "john.williams@mongodb.com"}, "writers": ["Some-Writer"]})
        self.assertEqual(syncer.load_mapping(raw), {"jwilliams-mongo": "john.williams@mongodb.com"})
        self.assertEqual(syncer.load_writers(raw), {"some-writer"})
        named = json.dumps({"writers": {"Some-Writer": "Some Writer"}})
        self.assertEqual(syncer.load_writers(named), {"some-writer"})

    def test_missing_or_bad_config_fails_closed(self):
        with self.assertRaises(syncer.SyncError):
            syncer.load_mapping("")
        with self.assertRaises(syncer.SyncError):
            syncer.load_writers("not json")

    def test_feature_and_preview_branches_can_supply_a_key(self):
        self.assertEqual(syncer.jira_key_from_pr("No ticket", "feature/DOCSP-1"), "DOCSP-1")
        self.assertEqual(syncer.jira_key_from_pr("No ticket", "preview/DOCSP-2-name"), "DOCSP-2")


class SlackNotifyTest(unittest.TestCase):
    def _response(self, body):
        response = unittest.mock.MagicMock()
        response.__enter__.return_value.read.return_value = body
        return response

    def test_posts_text_to_webhook(self):
        with patch.object(syncer.urllib.request, "urlopen", return_value=self._response(b"ok")) as opener:
            syncer.slack_notify("https://hooks.example.invalid/secret", "hello")
        request = opener.call_args.args[0]
        self.assertEqual(json.loads(request.data), {"text": "hello"})

    def test_accepts_workflow_builder_json_reply(self):
        with patch.object(syncer.urllib.request, "urlopen", return_value=self._response(b'{"ok":true}')):
            syncer.slack_notify("https://hooks.example.invalid/secret", "hello")

    def test_failure_never_leaks_the_webhook_url(self):
        error = syncer.urllib.error.HTTPError("https://hooks.example.invalid/secret", 404, "no", {}, None)
        with patch.object(syncer.urllib.request, "urlopen", side_effect=error):
            with self.assertRaises(syncer.SyncError) as ctx:
                syncer.slack_notify("https://hooks.example.invalid/secret", "hello")
        self.assertNotIn("secret", str(ctx.exception))
        with patch.object(syncer.urllib.request, "urlopen", return_value=self._response(b"invalid_token")):
            with self.assertRaises(syncer.SyncError):
                syncer.slack_notify("https://hooks.example.invalid/secret", "hello")


class SyncSafetyTest(unittest.TestCase):
    def setUp(self):
        self.env = patch.dict(
            os.environ,
            {
                "GITHUB_REPOSITORY": "10gen/docs-mongodb-internal",
                "JIRA_BASE_URL": "https://jira.example.invalid",
                "JIRA_API_TOKEN": "test-token",
                "GITHUB_TOKEN": "test-github-token",
                "EXTERNAL_REVIEWER_SYNC_START_AT": "2026-11-24T00:00:00Z",
                "GITHUB_EVENT_NAME": "pull_request",
                "EXTERNAL_REVIEWER_MAP": '{"overrides": {}, "writers": []}',
            },
        )
        self.env.start()
        self.addCleanup(self.env.stop)

    @patch.object(syncer, "load_mapping", return_value={})
    @patch.object(syncer, "GitHubApi")
    @patch.object(syncer, "JiraApi")
    def test_dry_run_does_not_write(self, jira_class, github_class, _mapping):
        self._configure_clients(jira_class, github_class, current=[{"name": "old@mongodb.com"}])
        event = self._event()
        syncer.sync(event, dry_run=True)
        jira_class.return_value.put.assert_not_called()

    @patch.object(syncer, "load_mapping", return_value={})
    @patch.object(syncer, "GitHubApi")
    @patch.object(syncer, "JiraApi")
    def test_write_replaces_whole_user_set_with_resolved_pending_set(self, jira_class, github_class, _mapping):
        jira, _github = self._configure_clients(jira_class, github_class, current=[{"name": "old@mongodb.com"}])
        syncer.sync(self._event(), dry_run=False)
        jira.put.assert_called_once_with(
            "/issue/DOCSP-81234",
            {"fields": {syncer.JIRA_FIELD: [{"name": "john.williams@mongodb.com"}]}},
        )

    @patch.object(syncer, "slack_notify")
    @patch.object(syncer, "load_mapping", return_value={})
    @patch.object(syncer, "GitHubApi")
    @patch.object(syncer, "JiraApi")
    def test_unmapped_user_is_reported_and_never_partially_written(
        self, jira_class, github_class, _mapping, slack_mock
    ):
        self._configure_clients(
            jira_class,
            github_class,
            current=[{"name": "old@mongodb.com"}],
            display_name="Unknown Person",
            candidates=[],
        )
        with patch.dict(os.environ, {"EXTERNAL_REVIEWER_SLACK_WEBHOOK": "https://hooks.example.invalid/x"}):
            syncer.sync(self._event(), dry_run=False)
        jira_class.return_value.put.assert_not_called()
        slack_mock.assert_called_once()

    @patch.object(syncer, "load_mapping", return_value={})
    @patch.object(syncer, "GitHubApi")
    @patch.object(syncer, "JiraApi")
    def test_closed_pr_clears_field(self, jira_class, github_class, _mapping):
        jira, _github = self._configure_clients(jira_class, github_class, current=[{"name": "old@mongodb.com"}])
        event = self._event(action="closed", state="closed")
        syncer.sync(event, dry_run=False)
        jira.put.assert_called_once_with(
            "/issue/DOCSP-81234",
            {"fields": {syncer.JIRA_FIELD: None}},
        )

    @patch.object(syncer, "load_mapping", return_value={})
    @patch.object(syncer, "GitHubApi")
    @patch.object(syncer, "JiraApi")
    def test_pr_before_cutoff_never_writes(self, jira_class, github_class, _mapping):
        self._configure_clients(jira_class, github_class, current=[{"name": "old@mongodb.com"}])
        event = self._event()
        event["pull_request"]["created_at"] = "2026-11-23T23:59:59Z"
        syncer.sync(event, dry_run=False)
        jira_class.return_value.put.assert_not_called()

    @patch.object(syncer, "slack_notify")
    @patch.object(syncer, "load_mapping", return_value={})
    @patch.object(syncer, "GitHubApi")
    @patch.object(syncer, "JiraApi")
    def test_team_request_is_reported_and_individuals_are_synced(
        self, jira_class, github_class, _mapping, slack_mock
    ):
        jira, github = self._configure_clients(jira_class, github_class, current=[])
        github.requested_reviewers.return_value = (
            [{"login": "jwilliams-mongo"}],
            [{"slug": "docs-team"}],
        )
        with patch.dict(os.environ, {"EXTERNAL_REVIEWER_SLACK_WEBHOOK": "https://hooks.example.invalid/x"}):
            syncer.sync(self._event(), dry_run=False)
        jira.put.assert_called_once_with(
            "/issue/DOCSP-81234",
            {"fields": {syncer.JIRA_FIELD: [{"name": "john.williams@mongodb.com"}]}},
        )
        slack_mock.assert_called_once()
        self.assertIn("docs-team", slack_mock.call_args.args[1])

    @patch.object(syncer, "load_mapping", return_value={})
    @patch.object(syncer, "GitHubApi")
    @patch.object(syncer, "JiraApi")
    def test_manual_write_requires_test_only_pr(self, jira_class, github_class, _mapping):
        self._configure_clients(jira_class, github_class, current=[])
        event = self._event()
        event["pull_request"]["title"] = "DOCSP-81234 reviewer sync"
        with self.assertRaises(syncer.SyncError):
            syncer.sync(event, dry_run=False, manual_test=True)
        jira_class.return_value.put.assert_not_called()

    def _configure_clients(self, jira_class, github_class, current, display_name="John Williams", candidates=None):
        jira = jira_class.return_value
        jira.permission.return_value = True
        issue = {
            "fields": {
                "created": "2026-11-24T12:00:00.000+0000",
                "labels": [syncer.JIRA_TEST_LABEL],
                syncer.JIRA_FIELD: current,
            }
        }
        jira.issue.return_value = issue
        jira.search_users.return_value = candidates if candidates is not None else [
            {"name": "john.williams@mongodb.com", "displayName": display_name, "active": True}
        ]

        def put(path, payload):
            issue["fields"][syncer.JIRA_FIELD] = payload["fields"][syncer.JIRA_FIELD]
            return {}

        jira.put.side_effect = put

        github = github_class.return_value
        github.requested_reviewers.return_value = ([{"login": "jwilliams-mongo"}], [])
        github.user.return_value = {"login": "jwilliams-mongo", "name": display_name}
        return jira, github

    def _event(self, action="review_requested", state="open"):
        return {
            "action": action,
            "pull_request": {
                "number": 123,
                "title": "[TEST ONLY] DOCSP-81234 External reviewer sync",
                "html_url": "https://github.com/10gen/docs-mongodb-internal/pull/123",
                "created_at": "2026-11-24T12:00:00Z",
                "draft": False,
                "state": state,
                "head": {"ref": "DOCSP-81234-external-reviewer-sync-test"},
            },
        }


if __name__ == "__main__":
    unittest.main()
