# What short looks like

Each body below passes `scripts/check-body.py` once the `<angle bracket>` values are filled in. The checker rejects a body that still has them.

## Visual change

Based on #25131, a one-file fix. Notes is one sentence and Testing is a current-versus-staging pair. A tiny PR (3 files or fewer, 30 changed lines or fewer) may skip Review focus.

```markdown
### Stories/Links:

DOP-7423

### Notes:

Adds the missing space in the "VoyageAI Models" nav tab, so it reads "Voyage AI Models".

### Testing

- Current: https://www.mongodb.com/docs/voyageai/ (+ screenshot)
- Staging: https://deploy-preview-25131--voyageai-docs.netlify.app/docs/voyageai/ (+ screenshot)
```

## CI or workflow change

Based on #25073. The evidence is two run links, each at the step that shows it, plus a baseline.

```markdown
### Notes:

Adds a workflow that appends Basic-Auth to `netlify.toml` on pushes to `*private-preview*` branches, and limits the existing auth check to PRs into `main`.

**Review focus:** `.github/workflows/private-preview-auth.yml`, the branch-name validation. The name is written into TOML.

**Risk:** it commits to the pushed branch. It never runs on `main` or on PRs.

### Testing

- Adds the password on push: [run, step 9](<job url>#step:9:2), `<the log line>`
- Skips when Basic-Auth already exists: [run, step 3](<job url>#step:3:28), `<the log line>`
- Auth check no longer blocks a PR into a private-preview branch: <link to that PR's check>
```

## Nothing to show running

Based on #23602, which added a `CLAUDE.md`. There is nothing to run, so there is no Testing section and no `N/A` filler.

```markdown
### Stories/Links:

<ticket>

### Notes:

Adds a 26-line `platform/CLAUDE.md` with two ground rules for agents working in `platform/`: use the platform PR template, and add no comments by default. Subdirectory `CLAUDE.md` files load on demand, so it costs no context during `content/` work.

### README updates

- - [ ] This PR introduces changes that should be reflected in the README, and I have made those updates.
- - [x] This PR does not introduce changes that should be reflected in the README
```

## Shortening a real PR

#26290 had 456 prose words, with Problem, Fix, "Also in this PR, from review", "Behavior changes", and Testing sections. The rewrite is 146 words.

Kept: the ticket, the failed-run link, the one real behavior change (now a Risk line), the after-merge check, and the repro script (collapsed).

Cut:

- The Problem, Fix, and Behavior changes headings. Their content is now three sentences in Notes.
- The history of #26159 and the README's wording.
- `99 tests pass; typecheck and lint are clean`. CI shows it.
- The paragraph explaining the scratch directory in the repro.
- The "from review" changelog. It became one line under Review focus.

```markdown
### Stories/Links:

DOP-7565

### Notes:

The `es` locale sync failed on every key (`openai translations item is missing a string key or value`) even though the workflow passes `--model claude-sonnet-5-5`. The CLI defaulted `--backend` to `openai`, and an explicit backend beats the `claude-*` routing. `--backend` is now left unset unless given, so the model name picks the backend.

**Review focus:** `platform/tools/translation-sync/src/cli.ts`. The rest are review follow-ups: per-backend `--model` defaults, the manifest recording the resolved backend and model, empty flags rejected.

**Risk:** `OPENAI_MODEL` and `ANTHROPIC_MODEL` now apply when `--model` is omitted. The workflow always passes `--model`, so it is unaffected.

### Testing

- Before: [failed run](https://github.com/10gen/docs-mongodb-internal/actions/runs/48119462504/job/147665785977)
- After, same page and model as the workflow, run locally: `translated=1 copied=0 removed=0 failed=0`.
- Verify after merge: dispatch `mdx-locale-sync` with `dry_run: true`, scope `manual/manual/administration`, mode `full`. Expect `failed=0` and no `FAIL` line tagged `openai`. A branch dispatch can't show this: the workflow resets to `origin/main`.

<details><summary>Local repro (needs <code>AI_GATEWAY_API_KEY</code>)</summary>

(the original script, unchanged)

</details>

### README updates

(template checkboxes, unchanged)
```

## What too long looks like

- #25567, 8,679 characters and 50 files. Its own Notes say it mixes four separable changes. Fix: four PRs, each with a short body.
- #26169, 6,079 characters. A table of TOC sources, a "Why `build-toc.sh` changes" essay, and a Decisions section. Fix: put the why in a code comment or the runbook, and keep one `Decision for you:` line.
- #25714, 5,781 characters. One bullet per changed area, which restates the diff. Fix: Notes, Review focus, and a link to the README the PR already rewrites.
- #25193, 928 characters for 1,117 deleted files. This is the length to aim for: one sentence of why, the version catalog decision, and two verifiable commands.
