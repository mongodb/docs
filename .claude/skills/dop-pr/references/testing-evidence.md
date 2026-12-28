# Testing evidence for DOP PRs

The Testing section answers one question: does this work on a real run? Link something a reviewer can open and see. Unit tests passing, typecheck clean, and lint clean are not evidence, because CI already reports them.

The section is optional. If nothing in the PR can be shown running, leave it out. Do not write `N/A` or `No behavior change` as filler.

## What to show

| Change | Show | Baseline to compare |
|---|---|---|
| Frontend or visual (`docs-nextjs`, `docs-site` UI, components, styles) | The same page twice: `Current:` on prod and `Staging:` on the deploy preview, plus one sentence on what to look at. Add one screenshot per link only when the difference is small or the preview may expire. | Prod URL, `https://www.mongodb.com/docs/<path>` |
| CI, workflow, or build pipeline (`.github/workflows`, Netlify extension, build scripts) | A link to the run on this branch, at the job and step that shows the change, plus the log line in backticks. | A run of the same workflow on `main`, or the prod deploy log, at the same step |
| Generated output (`llms.txt`, offline bundles, redirects, sitemaps) | The output URL on the preview or staging bucket, plus a diff or count of 10 lines or fewer. | The same artifact on prod |
| API route or header | The `curl -i` command against the deploy preview and the status line and one relevant header or body line. | The same `curl` against prod |
| Infra (Terraform, Vercel, Netlify config) | A link to the plan or apply run and its summary line, for example `Plan: 4 to add, 0 to change, 0 to destroy`. Call out every destroy. | None. State the expected counts. |
| Script or CLI in `platform/tools` | The command and 5 lines or fewer of its real output, or a link to a workflow run that executed it. | The output or failed run from before the change |
| Data or config only (version cuts, EOL removals) | The validating command and its one-line real result, for example `pnpm --filter versioning lint` and `0 errors`. | None |
| Refactor with no behavior change | Omit the section, or link a build of an affected page if one is cheap to show. | None |
| Dependency or lockfile | What moved (`76 removed, none added`) and a link to the green build. | None |
| README, comment, or docs-only | Omit the section. | None |
| Agent tooling (`.claude/`) | One real prompt and what the agent did, in 5 lines or fewer. | The agent-skill template covers scoring. |

## Get the links

Run these yourself. Do not construct a URL from memory.

**Deploy preview.** The `netlify` bot posts one comment per site, including sites your change does not touch. Pick the site that serves the code you changed. `docs-nextjs` changes deploy to `docs-on-nextjs`. If it is unclear, ask the user.

```bash
gh pr view <n> --json comments --jq '.comments[] | select(.author.login=="netlify") | .body | [ (capture("Deploy Preview for \\*(?<s>[^*]+)\\* (?<st>\\w+)") | "\(.s) | \(.st)"), (capture("\\[(?<u>https://deploy-preview-[^\\]]+)\\]") | .u) ] | join(" | ")'
```

Each line is `site | state | url`. Wait for `ready`; `processing` can last about ten minutes. Use the same path as prod: `https://www.mongodb.com/docs/atlas/` becomes `<preview url>/docs/atlas/`.

**CI run on this branch.** The run must be on the current commit, or it does not show this change.

```bash
gh run list --workflow <file>.yml --branch <branch> --json databaseId,headSha,conclusion,url --limit 5
git rev-parse HEAD
gh run view <run-id> --json jobs --jq '.jobs[] | {id: .databaseId, name, url, steps: [.steps[] | {number, name}]}'
```

Link the job `url` and add `#step:<step number>:<line>`. Find the line number within the step:

```bash
gh run view --job <job-id> --log | awk -F'\t' -v s="<step name>" -v pat='<text in the line>' '$2==s {n++} $2==s && $3 ~ pat {print n; exit}'
```

Quote the line in backticks next to the link so the reviewer can find it if the anchor drifts.

**Baseline run.** `gh run list --workflow <file>.yml --branch main --status success --limit 1 --json url`. The Netlify deploy log for prod needs Netlify access, so if you cannot find a baseline, ask the user for the link or write `Baseline: n/a`. Never invent one.

**Check each link before you write it.**

```bash
curl -s -o /dev/null -w "%{http_code}\n" -L <url>
curl -sL <url> | grep -c "<text only the change adds>"
```

Expect `200` and a count above 0. A `401` or `403` on an authenticated site is fine: write `(needs login)` after the link.

## When only a local run can show it

Use this only when no hosted run can show the change, for example a workflow that only runs on `main` or a schedule, or a tool that needs credentials. Say why in one clause.

```markdown
**Test locally** (the workflow resets to `origin/main`, so a branch dispatch can't show this)
1. `cd platform/tools/<tool> && pnpm exec tsx src/cli.ts <args>`
2. Open `http://localhost:3000/docs/<path>`

Expect: `<the one line that proves it>`
```

- Five lines or fewer. Each step is one copy-pasteable command or one URL to open, with the working directory stated.
- Name required environment variables in one line. Never put values in.
- Run it yourself first and paste what you saw. If you cannot run it, write `Not run by author: needs <what>`.
- If the steps need a long script, show the three-line summary and put the script in the one allowed `<details>` block.
- If the check only works after merge, add `Verify after merge:` with the exact dispatch inputs and the expected result.

## Honest gaps

- Evidence not available yet: `Pending: deploy preview`. The PR stays in draft.
- Cannot be tested: `Not verified: <what>, <why>`.
- Never write "tested locally" with no steps, a link you did not open, or output you did not observe.
