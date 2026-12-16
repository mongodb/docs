---
name: local-build-check
internal: true
description: |
  Run Snooty RST parser build checks on pending content/ changes before a PR. Catches broken directives, bad refs, missing includes, invalid substitutions, and indentation errors, auto-fixes unambiguous ones from a per-repo knowledge base, and logs new errors. Use when the user is about to commit or open a PR and pending changes include .txt or .rst edits, YAML extracts in source/includes/, renamed/moved/deleted content/ files, or snooty.toml changes, or when the user asks to "check the build", "test before PR", "lint the build", or validate edits. Do NOT trigger for image-only changes, code-example edits that don't touch RST, or non-RST config with no path impact. If every pending change is under platform/, do not load this skill. Reply verbatim instead: "The local build check covers `content/` only. For `platform/` changes, run `pnpm typecheck` and/or `pnpm lint` in the `platform/` directory instead."
---

# Local Build Check

Catch and fix docs build errors **before** Netlify does using the Snooty RST
parser.

## When NOT to use

- Changes are entirely in `code-example-tests/` → use Grove skills instead.
- Changes are entirely in `platform/` → give the verbatim `platform/` reply from this skill's description and stop. Do not run `check.sh`.
- The user just wants a content review, not a build check.

## Example interaction

**User:** `check the build before I open a PR`

**Claude:** 1 file changed. Waiting for build...

*(build completes; introduced: 1 error, pre-existing: 2 warnings)*

> **Introduced error** `content/atlas/source/security/set-up-unified-aws-access.txt:47`:
> `Unknown directive type "ntoe"` — matches knowledge base pattern `misspelled-directive`. Renaming to `.. note::`.

*(applies Edit, re-runs — 0 introduced errors)*

> Files fixed: `content/atlas/source/security/set-up-unified-aws-access.txt`
> Pre-existing warnings (not blocking): 2.
> Ready to commit?

## Layout

This skill writes to and reads from a per-repo, gitignored directory:

```
.claude/build-errors/
├── knowledge.md     # distilled "pattern → fix recipe" entries (consult first)
└── log.jsonl        # append-only raw error log (one JSON object per line)
```

Both files are gitignored by default. To **promote** the team's collective
knowledge so other writers benefit, the user can add an exception:

```
# .gitignore
.claude/build-errors/
!.claude/build-errors/knowledge.md
```

Then `git add .claude/build-errors/knowledge.md`. Mention this option to the
user only when a new high-confidence pattern has just been added — not on
every run.

## Step 1: Start the build

**First**, run the venv check alone — this takes ~5ms and must happen before
the background build starts so the result is accurate:

```bash
[[ -d "${HOME}/.cache/docs-mongodb-internal/local-build-check/.venv" ]] && echo "cached" || echo "first-run"
```

If this returns `first-run`, immediately tell the user:

> First run — Snooty is installing (uv, venv, snooty-parser clone). This
> will take 1–3 minutes. Subsequent runs are faster: seconds for small
> projects, ~45s for large ones like Atlas (~4,700 files). They also sync
> the cached parser with upstream first, which adds a second or two.

**Then**, in the same response turn, fire these three tool calls in parallel —
the build starts immediately, nothing else blocks it:

**Bash tool (`run_in_background: true`):**

```bash
bash .claude/skills/local-build-check/scripts/check.sh
```

Use `bash` explicitly — do not rely on the execute bit. The script self-verifies the environment (uv, Snooty venv), detects changed projects via its own git diff, and prints `[check] no pending content/ changes` and exits 0 if there is nothing to check.

**Read tool:** `.claude/build-errors/knowledge.md` (if it exists).

**Bash tool (foreground, fast):**

```bash
{ git diff --name-only origin/main...HEAD -- 'content/**'; \
  git diff --name-only HEAD -- 'content/**'; \
  git ls-files --others --exclude-standard 'content/**'; } | sort -u
```

This gives you the changed file count for the status line and the current diff for Step 2.

Once these three calls return, do not edit files or mention knowledge base patterns yet. Knowledge base entries apply only to errors the build actually reports (Step 2).

If the changed file list has at least one file, output one line: "N files changed. Waiting for build..." If the list is empty, output nothing, because the script will report that there are no pending changes.

Then end your turn and wait for the background-task notification. Do not call any tool while waiting, including tools unrelated to this skill. `check.sh` deletes `/tmp/lbc-latest.log` at startup, so there is nothing to read mid-build. If you must produce output before the notification arrives, write only "Still building..." and make no tool call.

When the background-task notification arrives, read its output:

- If it printed `no pending content/ changes`, tell the user there are no pending `content/` changes to build-check and stop. Do not say "0 errors found" or present any build result table.
- Otherwise, read `/tmp/lbc-latest.log` to get the structured output for Step 2. `check.sh` writes this symlink at the very end of the run, after it parses every diagnostic, so it is always current. Do not search for the timestamped path. If the symlink is missing, see Failure modes.

`check.sh` runs `snooty build` with `DIAGNOSTICS_FORMAT=JSON` against each changed project and sorts every `ERROR` and `WARNING` diagnostic into introduced or pre-existing. Any introduced ERROR makes the script exit 1. The venv and `snooty-parser` clone are cached outside the repo at the path shown in the venv check above.

Snooty catches:

| Error type | Example message |
|---|---|
| Broken directive | `Unknown directive type "ntoe"` |
| Bad include path | `Include file not found` |
| Unknown ref | `Unknown target name: "foo"` |
| Duplicate label | `Duplicate explicit target name` |
| Invalid substitution | `Undefined substitution referenced` |
| Indentation error | `Unexpected indentation` |
| Malformed role | `Unknown interpreted text role` |

`/tmp/lbc-latest.log` holds everything Step 2 needs. For each project, it has one `[snooty] introduced: ... | pre-existing: ...` count line, followed by tab-separated `INTRO` and `PRE` diagnostic lines (kind, severity, path, start line, message). The start line is 0-based: add 1 to get the line number in the file, and use the 1-based number when you report errors or log them. The count line also names a raw Snooty JSON file. Do not read that file unless the log is missing diagnostics you expect.

### Parser version check

Before each build, `check.sh` compares the cached `snooty-parser` clone with upstream `main` and fast-forwards it if upstream moved, so local results match the Netlify build. The check is non-fatal: if upstream is unreachable, the build runs on the cached revision. `[snooty] version check:` lines in the log show which revision ran. Pass `--no-update` to skip the check (offline or reproducible runs), or `--refresh-snooty` to delete and rebuild the venv and clone.

## Step 2: Parse errors and propose fixes

The **current diff** for classification is every `content/` file the PR would change: the changed file list from Step 1. That list combines files committed on the branch since it diverged from `origin/main`, uncommitted working-tree changes, and untracked files. Files committed earlier on the branch are part of the current diff because they ship in the same PR. `check.sh` applies this same definition, so the `INTRO` and `PRE` tags in the log are authoritative.

- **Introduced** (`INTRO` lines) — diagnostics in files that are part of the current diff, **plus** "Target not found" errors in any file whose referenced label was added, modified, or removed in the current diff (a label changed in one file causes downstream reference failures in unchanged files). Only introduced **ERRORs** set `rc=1` and block. Introduced WARNINGs are surfaced for the user's attention but do not fail the check.
- **Pre-existing** (`PRE` lines) — diagnostics in files outside the current diff that are not traceable to a label touched by the current diff. List them in the summary as "pre-existing (not blocking)" with counts only — no file details, no fix options, no questions. Move on immediately. Do not offer to fix pre-existing errors unless the user explicitly asks in a follow-up.

**EOL version handling:** Running the build and surfacing diagnostics is
read-only and safe for any version, including EOL (pre-7.0) directories.
If the changed files are in an EOL version directory, run the check and
report all diagnostics as you normally would — but **do not apply any
fixes**. Surface the errors to the user and stop, noting that edits to EOL
versions are not permitted.

For each **introduced** error:

1. **Match against knowledge.md.** An entry matches when its `Match regex` matches the error message and its `Match files` glob matches the file. If an entry matches and its recipe is deterministic (e.g., "rename `.. ntoe::` to `.. note::`"), apply it only if the fix is unambiguous (see item 2), and set `pattern_id` in the log. Name the matched pattern when you report the fix.
2. **Otherwise, classify.** A fix is **unambiguous** only when all three hold: (a) every edit is in a file in the current diff, (b) the error message and surrounding text point to exactly one correct change, and (c) no other reasonable fix exists. Example: `Unknown target name: "foo"` with exactly one nearby typo of `foo` in a changed file. Apply an unambiguous fix and surface what changed.
3. **If ambiguous, stop and ask.** Any fix that would edit a file outside the current diff is ambiguous, even when it looks mechanical. For example, a label renamed in the diff breaks `:ref:` targets in unchanged files: updating those refs, reverting the rename, and keeping the old label alongside the new one are all valid. Do not proceed on unconfirmed details. Present **exactly** the top three most likely options — no more. Do not append implicit suggestions or partial fixes after the numbered list.

If the correct spelling of a misspelled directive is on the deprecated list in `.claude/rules/rst-conventions.md` (for example, `seealso`), still fix the typo so the build passes, and note the deprecation in the summary so the writer can decide whether to replace the directive.

Cap the auto-fix loop at **two iterations** of (apply → re-run failing
stage). If errors remain after two passes, stop and surface them all.

## Step 3: Update the log

Append one JSON object per error to `.claude/build-errors/log.jsonl`:

```json
{"ts":"2026-05-01T14:32:00Z","stage":"snooty","project":"atlas","file":"content/atlas/source/foo.txt","line":42,"severity":"ERROR","message":"Unknown directive type \"ntoe\"","pattern_id":"misspelled-directive","fix_applied":"renamed to note","outcome":"resolved"}
```

Use `outcome: "resolved" | "surfaced" | "skipped"`.

If a *new* pattern was solved successfully — meaning no entry in the
knowledge.md you read in Step 1 matched this error — ask the user whether
to add a new entry to `knowledge.md`. Before asking, verify the error
message does not match any existing `Match regex` in knowledge.md; if it
does, increment `Times applied successfully` on the matching entry instead
of proposing a duplicate. Use this template for new entries:

```markdown
## Pattern: <short name>

- **Match regex:** `<regex against error message>`
- **Match files:** `<glob, e.g. content/**/*.txt>`
- **Common cause:** <one sentence>
- **Fix recipe:** <imperative steps>
- **First seen:** <YYYY-MM-DD>
- **Times applied successfully:** 1
```

If the user agrees, append to `knowledge.md` and increment the counter on
subsequent successful applications.

## Step 4: Summary

If the script printed `no pending content/ changes`, you already stopped in Step 1. Do not present a summary.

Otherwise report to the user, in this order:

1. **Errors found / fixed / remaining**, with counts.
2. **Files touched** by auto-applied fixes (paths, one per line).
3. **New knowledge entries** added (if any), with a one-line offer to
   promote `knowledge.md` for the team if it isn't already.
4. **Next step prompt**: "Ready to commit?" — wait for explicit
   instruction (per the Definition of Done in `content/CLAUDE.md`).

Do **not** run `./lint-docs.sh` here — this skill validates the build, not
SEO/findability. The user runs lint separately when ready to commit.

## Failure modes to handle

- **Auto-fix loop hits the cap** → list every remaining error grouped by
  file, do not retry.
- **Snooty crashes** → the log has an `INTRO` `ERROR` line with the message `Snooty crashed (rc=N)` and no count line for that project. A crash is a blocking error, not a clean build. Report it, quote the traceback from the log's `BEGIN snooty-build` section, and do not attempt fixes. If the traceback points at the parser itself rather than a content file, suggest re-running with `--refresh-snooty`.
- **`/tmp/lbc-latest.log` is missing after the notification** → Snooty worker subprocesses can outlive the main process, but `check.sh` writes the symlink only after it parses every diagnostic, so the symlink, not process state, is the completion signal. Re-check the path once with a foreground read. Do not poll for snooty processes with `pgrep`. If it is still missing, read the timestamped log path that `check.sh` printed as its last line of output.
