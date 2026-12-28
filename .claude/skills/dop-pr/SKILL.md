---
name: dop-pr
internal: true
description: "Write or shorten the description of a pull request for a DOP ticket: a short summary, one review-focus pointer, and proof the change works on a real run (current vs staging links, a CI log line, or short local steps). Keeps descriptions readable by a human in under a minute. Use only when the user explicitly uses the slash command. DOCSP PRs use open-pr."
argument-hint: "[PR number to shorten] [--base <branch>] [extra context]"
disable-model-invocation: true
---

# DOP PR descriptions

Reviewers skim. A DOP PR description gets a human to three answers fast: what changed, where to look, and does it work. Anything else goes to Jira, the repo docs, or a collapsed block.

## Do NOT use when

Decide by the ticket prefix in the branch name or PR title, never by which files changed.

- The prefix is `DOCSP-`. Hand off to `open-pr` and change nothing about how those PRs are written, even if the PR touches `platform/` or `.github/`.
- There is neither a `DOP-` nor a `DOCSP-` prefix. Ask the user which ticket the work belongs to and do not guess a number.

A `DOP-` prefix always uses this skill. That includes a PR that only touches `content/` (version cuts, EOL removals) and a chore with no ticket number (for example `DOP-chore-...`). For a chore, write `No ticket` under Stories/Links, skip the title-format check, and say so in your report.

## Ground rules

- Act only when asked. `platform/CLAUDE.md`: never open a PR without explicit instruction, and never change Jira status.
- Do not commit or push. If the branch is not on `origin`, say so and ask the user to confirm `git push origin <branch>`.
- Keep every prose paragraph on one line. Do not hard-wrap the PR body.
- Never write a link you have not opened or a result you did not observe.

## Modes

- **Write**: no PR number given. Describe the current branch, creating the PR if none exists.
- **Shorten**: a PR number, or "shorten this PR". Rewrite an existing description.

## Step 1: Gather

```bash
git branch --show-current
git diff --stat "$(git merge-base HEAD origin/main)"..HEAD
python3 .claude/hooks/pr-size-check.py --report
gh pr list --head "$(git branch --show-current)" --json number,url,author
```

Use `origin/<base>` instead of `origin/main` when `--base` is given. Read the diff, not only the commit messages. In Shorten mode run `gh pr view <n> --json title,body,author,headRefName,files` instead. If the size report says `large` or `EXCEEDS`, put one line in the PR proposing a split. Do not write a long body to justify the size.

## Step 2: Pick the template

- Any file under `platform/`: `.github/PULL_REQUEST_TEMPLATE/platform.md`. `platform/CLAUDE.md` requires it. Keep its headings and the README checkbox lines verbatim, ticking one.
- Only `.claude/skills`, `.claude/agents`, or `.claude/scripts`: use the content of `.github/PULL_REQUEST_TEMPLATE/agent-skill.md`, not its layout. Write the same short body as any DOP PR (Notes, Review focus, Risk) plus one line for anything still pending, such as scores or the `OWNERS.yaml` entry. Put the template's skill table, checklists, and reviewer sections, unticked, inside the one `<details>` block. Never paste empty score tables; write one line such as `Scores: pending, skill-validator is not installed`. Add no Testing section. Nothing in CI reads the template's sections.
- Anything else (workflows, versioning, root files): the platform headings without `### README updates`.

## Step 3: Draft

Title: `DOP-NNNN: <verb phrase>`, 72 characters or fewer.

```markdown
### Stories/Links:

DOP-NNNN

### Notes:

What changed and why, in plain words, outcome first. Three sentences at most.

**Review focus:** `path/to/file.ts`, and why that file matters. Skip: lockfile, generated files.

### Testing

Evidence per `references/testing-evidence.md`. Optional, see below.

### README updates

(platform template checkboxes, unchanged)
```

`### Testing` is optional. Leave it out when the change has nothing to show running: docs, comments, README, renames, and config or refactors with no visible or runtime effect. Do not add filler such as `N/A` or `No behavior change`; say it in Notes if it helps. There is no separate Staging section. A Current and Staging pair is evidence, so it lives under Testing and only for changes a reviewer can see.

Add these lines to Notes only when they apply, one line each:

- **Stacked on #N:** review only the diff against that branch.
- **Risk:** what breaks in prod, CI, or deploys if this is wrong, and how to roll back.
- **Decision for you:** a question the reviewer must answer. Two at most.
- **Follow-up:** the ticket link only.
- **Not verified:** what you could not test, and why.

Limits, enforced by the script in Step 5:

- 200 prose words or fewer. Links, image tags, code blocks, headings, and template checkboxes do not count. This is a ceiling, not a target: write only what the reviewer needs and stop, and expect most PRs to land well under it. The checker warns above 150.
- One `<details>` block at most, 200 words or fewer, for material a reviewer might need but most will not. Design rationale belongs in a README or `DESIGN.md` in the repo, since a PR body is hard to find after merge.
- Over the limit: cut first, then collapse. If it still does not fit, the PR is probably two PRs. Propose the split.

Cut these:

- File-by-file or commit-by-commit lists. The diff shows them. Name a file only to say where to look.
- Unit-test, typecheck, and lint results ("43 tests pass"). CI shows them. One clause is fine for a regression test that pins the bug.
- Sections such as Summary, Overview, Considerations, Decisions, Limitations, Next steps. Fold the one reviewer-relevant line into Notes.
- Ticket background. Link the ticket.
- Review-round changelogs ("Also in this PR, from review"). Rewrite the body so it describes the final diff.
- Bold walls, emoji, and tables that restate the code.

## Step 4: Show it works

First decide whether the PR needs a Testing section. If nothing in it can be shown running, skip this step and omit the section.

Otherwise read `references/testing-evidence.md` before writing it. It maps each change type (frontend, CI or build, generated output, infra, script, local-only) to the evidence to link and how to get the link.

The evidence is something a reviewer can open and see working on a real run. The PR does not exist until Step 6, so its deploy preview and CI run do not either. Create it as a draft first, then fill Testing. While evidence is missing, write `Pending: <what>` and keep the PR in draft. If something cannot be shown, write `Not verified: <what>, <why>`.

## Step 5: Check

Write the draft body to a temp file, then run the checker on it:

```bash
body=$(mktemp)
python3 .claude/skills/dop-pr/scripts/check-body.py --title "<title>" "$body"
```

The script exits 1 on any ERROR. Fix every ERROR and rerun. Treat WARN lines as prompts: apply them unless the PR is tiny (3 files or fewer and 30 changed lines or fewer), which may skip the review-focus line.

## Step 6: Apply

- No PR yet: `gh pr create --draft --title "<title>" --base <base> --body-file <file>`. Do this only once the branch is on `origin`.
- PR exists: `gh pr edit <n> --body-file <file>`.
- After the deploy preview or CI run exists, fill Testing, rerun Step 5, and edit again.
- Ask before `gh pr ready <n>`. Leave the PR in draft until Testing, if it has one, has no `Pending`.

### Shorten mode

1. Keep the ticket link, every evidence link and screenshot, risk lines, decisions that need a reviewer, and the ticked template checkboxes. Cut per Step 3.
2. If the original has no real evidence, say so and offer to collect it (Step 4). Do not invent it.
3. Show the user the new body, the before and after prose word counts, and one line per cut item. Offer to move substantive rationale to a PR comment, a Jira comment, or the repo README.
4. Edit the PR only if its author is the current user (`gh api user --jq .login`) and the user confirms. For anyone else's PR, print the proposed body and stop.

## Report back

The PR URL, the final prose word count, and anything still `Pending` or `Not verified`.

## Examples

Read `references/examples.md` when unsure what short looks like, or before shortening a PR.
