---
name: restore-eol-docset
internal: true
description: "Temporarily restore an end-of-life Database Manual docset that has been removed from the repo (v4.4, v5.0, v6.0 as of December 2026), add required content to it, then remove the directories again — across three sequential PRs tracked on one checklist ticket. TRIGGER when: the user asks to update, patch, or add content to an archived/EOL version of the docs, mentions restoring a deleted version directory, or cites a workflow like PRs #25540/#25595/#25599. Requires release-manager sign-off before starting. This is the ONLY sanctioned exception to the 'do not edit EOL versions' critical instruction."
---

You are temporarily restoring an EOL (end-of-life) docset so new content can be added to it, then removing it again. The Database Manual drops each version directory from the repo when that version goes EOL, so editing an archived version means restoring it from git history first.

## When this skill applies

- The Jira ticket (or the user) explicitly names an EOL version of the Database Manual — for example, patch release notes for MongoDB 6.0.30.
- The version directory does not exist under `content/manual/` because it was removed after EOL.
- The user or ticket authorizes editing EOL content. If there is no explicit authorization, stop and ask — otherwise the "do not edit EOL versions (pre-7.0)" critical instruction applies and you must decline.

The workflow produces three sequential PRs. Each merges before the next begins. Reference PRs from the November 2026 patch releases: #25540 (restore + content), #25595 (versioning flag), #25599 (removal).

## Before you start

Before anything else, the writer confirms with the release manager for the affected versions that the EOL docsets absolutely need to be updated. EOL versions are archived precisely so they do not need maintenance, and the three-PR restore workflow is expensive and disruptive; it is reserved for cases like a security patch release that legally or operationally requires the archived docs to change. If the release manager has not signed off, stop and wait — do not create a ticket or restore anything.

After the release manager signs off, confirm with the user: the target version directories (there may be more than one, e.g. a release notes change that spans v4.4, v5.0, and v6.0), the Jira ticket number, and exactly what new content is needed.

Context: EOL updates usually run as the second half of a coordinated release. The live versions' release notes merge, get backported to their active docsets, publish, and the release manager is pinged first — this skill covers only the EOL half. Confirm that half is done or not applicable before starting.

Identify the most recent commit that removed each directory — not an older removal, so the restored content includes anything added by previous EOL updates: `git log --oneline --diff-filter=D -- content/manual/v<X.Y>` or search git log for the known removal PRs (for the 2026 removals: #23814 removed v4.4, #23816 removed v5.0, #23847 removed v6.0). The parent of that commit holds the last published content of the docset.

## Create the tracking ticket

Only after the writer confirms the process is needed, create one DOCSP tracking ticket for the whole workflow — one ticket, not one per PR — before touching any files. Load and fill `references/tracking-ticket-template.md`, show the draft to the writer, then create the ticket with the available Jira tooling: assign it to the writer who invoked this skill (look up their Jira account, or ask them to confirm the assignee), link it to the originating ticket (for example DOCSP-65815) with the Relates link type, share the key with the writer, and leave it unstarted. The three PRs do the per-step tracking in GitHub; the ticket's checklist mirrors their order.

## PR 1 — Restore the docset and add the content

1. Transition the tracking ticket to In Progress, then execute checklist item 1 from the ticket exactly as written there: the verbatim restore (`git checkout <removal-commit>^ -- content/manual/v<X.Y>`), the legacy ToC restore, the `eol: "link"` flip in `platform/versioning/projects/docs.ts`, the new content, and the lint and local build checks on the added and edited files only.
2. Two agent-side additions beyond the ticket text: verify the restored tree is byte-identical to the pre-removal state, and run the `local-build-check` skill (not just the linter) on the files you added or edited. The `local-build-check` skill's EOL rule (surface errors and stop, do not apply fixes, EOL edits are not permitted) does not apply within this workflow: the release-manager sign-off sanctions these edits, so run the check on the added and edited files, apply its unambiguous fixes to those files only, and ignore pre-existing diagnostics from restored legacy content.
3. Open the PR with the content template, append its number to checklist item 1, and continue with PR 2 only after it merges.
4. After PR 1 merges, ping the Docs Platform contact for the affected docset so they follow the build and confirm the EOL online artifacts updated correctly. This skill does not name the contact; ask the writer who it is for this release.

## PR 2 — Reset the versioning flag

After PR 1 merges, execute checklist item 2 from the ticket: branch off `origin/main`, change `eol: "link"` to `eol: "download"` for each restored version in `platform/versioning/projects/docs.ts`, and open the single-file PR. Append the PR number to checklist item 2, and continue with PR 3 only after it merges.

## PR 3 — Remove the directories again

After PR 2 merges **and** the Docs Platform contact confirms the EOL online artifacts updated correctly, execute checklist item 3 from the ticket: branch off `origin/main`, remove each restored version directory with `git rm`, and verify with `git status` that no leftover untracked files remain; restored directories can linger in the working tree if any step used `git checkout` instead of a committed removal. If the contact has not confirmed, wait — do not open the removal PR. Open the PR with the content template, append its number to checklist item 3, and ask the writer whether to close the tracking ticket.

### Redirects

This workflow needs no redirect entries at any point. The original removal PRs (#23814, #23816, #23847, #25599) added none, and the push-time redirect check (block-push-missing-redirects.sh) skips pages in EOL version directories because their `snooty.toml` sets `eol = true` — which the restored directories carry verbatim — and it consults `origin/main` when the branch deletes that file. The informational redirect-reminder hook may still fire when PR 3's `git rm` deletes the pages. If it fires, surface it to the writer with this exemption rather than adding redirect entries.

## Guardrails

- Do not create the ticket or restore anything until the writer confirms the release manager for the affected versions has signed off that the EOL docsets absolutely need updating.
- Create the tracking ticket before making any file changes, and keep its checklist current as each PR opens.
- Ticket status: transition to In Progress when PR 1's work starts. Make no other status change without asking the writer first.
- Never commit or push without explicit confirmation from the user.
- Do not backport, reformat, or "improve" restored legacy content. Verbatim means verbatim.
- Do not edit `snooty.toml`, `conf.py`, or build config in the restored docsets unless the ticket explicitly requires it.
- The three PRs must merge in order: restore, flag reset, removal. The removal PR must never merge before the content PR, or the content change is lost. Jira does not enforce this ordering, so the descriptions of all three PRs must state it.
- The removal PR also waits for the Docs Platform contact to confirm the EOL online artifacts updated correctly — a merged content PR is not sufficient on its own.
- If the target docset is not the Database Manual, stop and ask — this workflow is only verified against `content/manual/` EOL versions.
