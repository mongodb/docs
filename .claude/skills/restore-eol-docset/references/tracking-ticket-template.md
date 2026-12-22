# Tracking ticket template

The skill loads this file when creating the tracking ticket. Fill every `<placeholder>` before showing the draft to the writer; the filled description must be self-contained, because whoever picks up the ticket works from it alone.

Suggested summary: `DOCSP-<originating-key> Update EOL <ver> docset: restore, edit, remove`

```
h2. Why
The <ver> docset was removed from the repo after EOL (removal PR #<removal-PR>).
Editing it requires a temporary restore, a versioning flag change, and a
re-removal across three sequential PRs (reference PRs #25540 / #25595 /
#25599). The release manager for <ver> (<name>) approved this EOL update on
<date>.

h2. Checklist — work in order; the PRs must merge in this order
# Restore the docset and add the content
Branch DOCSP-<originating-key>-restore-<ver>-docset off origin/main. Restore
the docset directory verbatim from git history with no content changes:
git checkout <removal-commit>^ -- content/manual/v<ver>, where
<removal-commit> is the most recent commit that removed the directory, so
the restore includes any content added by previous EOL updates. If the
removal PR also deleted the version's legacy table-of-contents file under
platform/docs-site/src/context/table-of-contents/legacy-docs/, restore it
the same way. In platform/versioning/projects/docs.ts, set eol: "link" for
<ver>. Add the new content: <describe the change>, in a separate commit from
the bulk restore, following the normal content rules (72-character wrapping,
style guide, code-block directive, changelog includes registered on the
<ver>-changelog page). Run ./lint-docs.sh all and the local-build-check
skill on the added and edited files only. Open the PR with the content
template, and note in the description that staging previews build on the
manual-inactive-docs Netlify site:
https://deploy-preview-<PR-number>--manual-inactive-docs.netlify.app/docs/v<ver>/...
# Reset the eol flag
After the restore PR merges, ping the Docs Platform contact for <ver> so
they follow the build and confirm the EOL online artifacts updated
correctly. Branch off origin/main and change eol: "link" to eol: "download"
for <ver> (and every restored version) in
platform/versioning/projects/docs.ts. Single-file PR (reference PR #25595).
Do not remove any directories in this step.
# Remove the restored directories
After the flag PR merges AND the Docs Platform contact confirms the EOL
online artifacts updated correctly, remove each restored version directory
with git rm (reference PR #25599). Do not change eol in this step; it must
already be "download" from the previous step, which is the steady state for
an archived version. Run git status and verify no leftover untracked files
remain.

h2. Scope of the build checks
Restored legacy content has not been built against the current parser since
it was removed. Expect roughly 2,400 pre-existing parser diagnostics in the
v4.4/v5.0/v6.0 case; any count of that magnitude is expected and out of
scope. Only the new and edited files must parse cleanly. The bulk restore is
a mechanical change, exempt from PR size limits. The local-build-check
skill's EOL rule does not apply to the new and edited files in this
workflow: the release-manager sign-off sanctions these edits, so run the
check on those files and apply its unambiguous fixes to them only.

h2. Safeguards
- The three PRs must merge in order: restore, flag reset, removal. The
removal PR must never merge before the content PR, or the change is lost.
State this merge order in the description of all three PRs.
- Verbatim means verbatim: no edits to restored legacy content, and the
removal is the exact inverse of the restore.
- Never commit or push without explicit confirmation from the writer.
- As each PR opens, append its number to the matching checklist item so the
ticket shows progress.
```
