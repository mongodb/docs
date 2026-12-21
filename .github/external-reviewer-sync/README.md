---
title: "External Reviewer Sync Automation"
description: "Explains the forward-only GitHub-to-Jira reviewer sync, identity mapping and exception DMs, Jira field ownership, dry-run safeguards, and test procedure for validating updates safely."
---

# External Reviewer Sync

## Purpose and behavior

`external-reviewer-sync.yml` mirrors the individual reviewers currently requested on a docs PR into Jira's **External Reviewer** multi-user field (`customfield_14873`). A review request is not treated as a completed review. Each run fetches the PR's current requested-reviewer list; requests that were removed or fulfilled disappear from Jira on the next sync. A closed PR clears the field.

This is a one-way GitHub → Jira integration. Jira values not present in GitHub's current requested-reviewer list are replaced on the next sync. Request reviewers in GitHub; the next event reconciles Jira. Do not use this field for other manual assignments once the live sync is enabled.

The current repo convention is one PR per DOCSP issue. The issue key may appear in the PR title or branch (including `feature/` and `preview/` branches). If both contain different keys, the workflow refuses to write. Team reviewer requests cannot be represented by Jira's people field: the workflow reports them in Slack and does not expand the team into individuals. If individual reviewer identities are unresolved, it sends a Slack DM and does not write a partial list.

## Forward-only safety

The workflow will not backfill. It requires the repo variable `EXTERNAL_REVIEWER_SYNC_START_AT` (UTC ISO timestamp, e.g. `2026-11-24T17:00:00Z`) and only processes a PR **and** Jira issue created at or after that instant. Events for older PRs/issues are skipped. A newly requested reviewer on an old ticket is also skipped.

`EXTERNAL_REVIEWER_SYNC_MODE` is a repo variable with these values:

- `off` — default; automatic events do nothing.
- `dry-run` — fetch/resolve and report proposed diffs, but do not update Jira.
- `live` — update Jira after the forward-only and identity checks pass.

Recommended rollout: set the cutoff at go-live, start with `dry-run`, review action summaries and Slack exceptions, then change to `live`. Do not run a bulk backfill.

## Identity matching

The GitHub login is never sent to Jira as if it were a Jira username. Resolution order:

1. `overrides` in the `EXTERNAL_REVIEWER_MAP` repo secret (`GitHub login` → Jira username accepted by the field).
2. GitHub profile display name → exact Jira display-name search. Only one active `@mongodb.com` Jira account is accepted.
3. No match or multiple matches → Slack DM to the configured reviewer-sync recipient; no Jira write until the mapping is fixed.

Writers (copy/internal reviewers) are never synced: any GitHub login listed under `writers` (login → display name; the name is for humans only) is skipped, and Docs Platform engineers are listed there too, so every other requested reviewer is treated as an external reviewer.

`EXTERNAL_REVIEWER_MAP` is a repo **secret**, deliberately not a file, because this repo is synced publicly and the map contains people's identities. Its value is one JSON object:

```json
{
  "overrides": { "example-github-login": "exact.jira.username@mongodb.com" },
  "writers": { "example-writer-login": "Example Writer" }
}
```

Secrets cannot be read back in GitHub, so keep the master copy in a private location and re-paste the whole JSON when it changes (Settings → Secrets and variables → Actions → `EXTERNAL_REVIEWER_MAP` → Update). If the secret is missing or invalid, the sync fails closed and writes nothing.

Keep `overrides` limited to reviewers encountered by the forward-only workflow. Do not guess or fuzzy-match names. The Jira service account needs global `USER_PICKER` permission plus permission to edit the DOCSP issue.

## Slack

The workflow sends exception DMs to the configured Slack recipient (repo secret `SLACK_ALERT_USER_ID_EO`) using the repo secret `SLACK_BOT_TOKEN`. The Slack app must be allowed to open/send DMs (`im:write` and `chat:write`). Missing/ambiguous reviewer mappings and team requests are reported; a DM failure causes the run to fail closed rather than silently writing an incomplete list.

## Testing

The workflow has a manual `workflow_dispatch` menu:

1. `permission-check` — read-only check of Jira `USER_PICKER` permission.
2. `slack-check` — sends one clearly labeled test DM to verify the bot's DM scopes and recipient.
3. `create-test-ticket` — creates or reuses a clearly labeled `[TEST ONLY] External Reviewer Sync` DOCSP Task, with label `external-reviewer-sync-test`; only searches/reuses tickets created on/after the configured cutoff.
4. `sync-dry-run` — calculates the proposed field state for a selected PR without writing.
5. `sync-test` — writes only when the PR title contains `TEST ONLY`, the linked Jira issue has `external-reviewer-sync-test`, and both pass the cutoff.

For the end-to-end test, create a clearly marked test PR linked to the test Jira issue, request the approved test reviewer, run `sync-dry-run`, then `sync-test`. Remove the review request or close the PR and run again to verify the field clears. No existing/past ticket should be used.

Required existing repo secrets: `JIRA_BASE_URL`, `JIRA_API_TOKEN`, `SLACK_BOT_TOKEN`. `GITHUB_TOKEN` is the workflow-provided token and is read-only for PR metadata.
