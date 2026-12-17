---
name: remove-unused-includes
internal: true
description: >-
  Find and remove unused includes files (files under a source/includes/ directory that no include, literalinclude, input/output, figure/image, or giza file-inheritance reference uses) within one docs version directory. Resolves references with the same rules as the Snooty parser, reports files in a SAFE group and separate REVIEW groups, deletes only the confirmed files with git rm, re-runs until no safe files remain, then validates with local-build-check. Use when the user asks to "clean up unused includes", "remove orphaned includes", "find unused include files", "delete dead includes", or "audit includes" for a docset or version. Do NOT use to remove pages (.txt files that appear in the TOC) — use add-redirects and unified-toc for that. Do NOT use for unused images outside includes/ or for unused code-example-tests files.
argument-hint: "<project or project/version, e.g. atlas or manual/upcoming>"
---

Remove unused includes files from the version directory named in $ARGUMENTS.

An includes file is any file under a directory named `includes` inside a version's `source/` directory. The unit of work is **one version directory**: `content/atlas` (unversioned) or `content/manual/upcoming` (one version of a versioned project). Versions are independent, so a file unused in `v7.0` can be live in `current`. Never combine versions in one run.

This skill deletes files. Deleting is only done after the user confirms the exact list, and nothing is committed or pushed without separate confirmation.

---

## Step 0: Identify the version directory

Read `$ARGUMENTS`.

1. If the project is unversioned (a single `source/` directory at `content/<project>/`), the target is `content/<project>`.
2. If the project is versioned (subdirectories such as `current`, `upcoming`, `v1.12`, each with its own `source/`), use the version the user named. If the user named none and gave no Jira ticket, default to `upcoming` when it exists and state that assumption before continuing. If there is no `upcoming`, ask which version.
3. If `$ARGUMENTS` is empty, ask which project and version.

Confirm the directory contains `snooty.toml`. If it does not, tell the user it is not a version directory and stop.

If the target is an old release version (for example `v1.12`), say that old versions are usually kept as-is and ask whether to continue.

## Step 1: Check the branch

Run `git branch --show-current`.

- If the branch is `main`, do not delete anything on it. Ask the user for a branch name (use the DOCSP ticket key if they have one), then create it with `git fetch origin && git checkout -b <name> origin/main`.
- The working tree can contain unrelated changes. From here on, stage and delete only the exact paths this skill lists. Never run `git add -A`, `git add .`, or `git rm -r` on a directory.

## Step 2: Run the audit

From the repository root:

```bash
python3 .claude/skills/remove-unused-includes/scripts/find_unused_includes.py <version-dir> --json /tmp/unused-includes.json
```

The script is read-only. It reports seven groups:

| Group | Meaning | Default action |
|---|---|---|
| SAFE | Zero uses and no text mentions the path anywhere | Propose for deletion |
| REVIEW: mentioned in source/ | Zero directive uses, but the path, or a directory above it, appears in text, most often inside a commented-out or literal block | Show to the user, keep unless they say otherwise |
| REVIEW: mentioned elsewhere in the repo | The path, or a directory above it, appears anywhere else in the repo: any `snooty.toml`, other projects or versions, CI, tooling, tests, or a direct GitHub link such as a `{+sample-app-url+}` constant. A directory mention protects every file beneath it. Sample-app trees such as `includes/generated/` and `includes/qe-tutorials/` land here: no `include` directive uses them, but published pages link to them on GitHub through constants like `sample-app-url-csfle` | Keep, show the mention. Never move these to SAFE by hand, because `local-build-check` cannot detect a broken GitHub link |
| REVIEW: label ref resolves nowhere | Zero uses, and the file defines a label (`.. _name:`) that a `:ref:` in this same version points at, but that ref resolves nowhere today: no page or used include in this version defines the label, and no intersphinx inventory in this version's `snooty.toml` has it. That is a broken link, and this file is the only place the label is written, so someone may have meant to include it | Keep, show the ref and why it does not resolve. Ask the user whether the file should be included rather than deleted |
| REVIEW: dynamic path | A build-time path such as `/includes/command/{{commandWithDashes}}.rst` can produce this file, and the script could not find values for every variable. Variables with `replacement:` values in the YAML file, or in files that inherit it, are resolved exactly and do not land here | Keep. These files may be in use. Never move them to SAFE by hand |
| REVIEW: protected tree | The file is under a tree this skill never deletes, even when nothing references it. See below | Keep. Do not delete even if the user asks for all REVIEW files. Say that the tree is protected |
| REVIEW: .txt file | Snooty treats `.txt` as a page, so it can be a published URL | Keep, unless the user confirms it is not a page |

**Protected trees** are listed in `PROTECTED_TREES` in the script. The script never puts them in SAFE, in any version of the project:

- `manual`: `includes/generated/`. These are generated sample apps (CSFLE and Queryable Encryption) that look unused to the audit. Some may be safe to delete, but we have not verified which, so none are for now. To revisit, find out how the files are generated and which are linked on GitHub, then narrow or remove the `PROTECTED_TREES` entry.
- `atlas-operator`: `includes/generated-crds/`. These are generated CRD reference files.
- `atlas`: `includes/command/`. These are Atlas CLI command reference files, regenerated by the `atlas-cli-release` skill. A file the audit finds unused would just come back at the next release, so none are proposed for deletion.
- `atlas-cli` and `atlas`: `includes/examples/*`, meaning files directly in `includes/examples/`, not in its subdirectories. These are API example scripts (`atlas-api-*.sh` and `<operation>-preview-default.sh`) that `content/tools/atlas-cli-commands-toc/generate-cli-commands.ts` copies from the `mongodb-atlas-cli` repository at each release, into `atlas-cli/upcoming`, `atlas-cli/current`, and `atlas`. A version promotion carries them into archived `atlas-cli` versions. The copy never deletes old examples, so stale ones look unused. They stay protected until the generator's output is cleaned up deliberately. The hand-written Atlas Stream Processing examples in `atlas`'s `includes/examples/sp-agg-source/` are not protected.

An entry is a directory unless it contains `*` or `?`, in which case it is a glob matched against the file's path relative to `source/`. `*` and `?` stay within one path segment, and `**` crosses directories.

A protected file is reported as protected even when it is also mentioned elsewhere in the repo.

Treat a request to delete a protected file as needing a change to the policy (an edit to `PROTECTED_TREES`), not a one-off override. To protect more trees, add them to `PROTECTED_TREES`.

For how the audit decides what counts as a reference, see `references/reference-rules.md`.

If the script errors, show the error and stop. Do not fall back to a plain text search.

If SAFE is empty, report the REVIEW counts and stop.

## Step 3: Present the list and get confirmation

Show the user:

- The version directory and the includes file count.
- The SAFE count and total size, with a grouped listing by subdirectory (top ten directories by file count, then "and N more").
- Each REVIEW group with its count, and the mention locations for the mentioned groups.
- Any `symlinked directories not scanned` note from the script, so the user knows what the audit did not cover. Symlinked directories such as `includes/code-examples/tested` and `shared` are never scanned or deleted.
- If most SAFE files are shell or output files (`.sh`, `.out`), say so, because they are often generated. They are used only through `literalinclude`, `input`, or `output`, so a zero count is reliable.

Then ask the user to confirm deleting the SAFE files. Offer three choices: delete all SAFE files, delete all except directories or files they name, or stop. Do not delete until they answer. Treat a REVIEW file as deletable only if the user names it (protected-tree files are never deletable). If the user says a SAFE-looking file is written by a build or script, move it to the keep list for this run.

## Step 4: Delete

Write the confirmed repository-relative paths to a temporary file, one per line, then remove them with:

```bash
tr '\n' '\0' < /tmp/unused-includes-confirmed.txt | xargs -0 git rm -q --
```

If a path is untracked, `git rm` fails for it. Delete that file with `rm` and list it in the summary.

## Step 5: Re-run until stable

Deleting a file can leave the files it referenced with zero uses. Re-run Step 2. If SAFE is not empty, present only the new files, confirm, and delete as in Steps 3 and 4. Stop when SAFE is empty. Expect one to three passes on a first cleanup and zero or one on later runs.

## Step 6: Validate

Invoke the `local-build-check` skill for the version directory. It runs the Snooty parser against the pending changes.

- If the parser reports a missing include, literalinclude, or image for a file you deleted, restore it with `git restore --staged --worktree -- <path>`, tell the user which reference the audit missed, and re-run the check. A miss means the audit's resolution rules are incomplete. Read `references/reference-rules.md` to identify which pattern the audit lacked, and note it in your summary.
- If the check passes, continue.

## Step 7: Summarize

Report: files deleted, bytes freed, passes run, REVIEW files left in place (with counts per group), and the `local-build-check` result.

Do not commit or push. Ask the user whether to commit, and if they agree, commit only the deleted paths in a commit that contains no `.claude/` changes. Do not split the deletions into multiple commits or PRs unless the user asks.

---

## How references are resolved

The audit follows the Snooty parser, not generic text search, and also counts any mention of a path elsewhere in the repo. The full rules are in `references/reference-rules.md`. Read it only when explaining a flagged file or diagnosing a miss.

## Examples

**Unversioned project.** The user says "clean up unused includes in atlas". The target is `content/atlas`. The audit reports about 383 SAFE files and about 1,100 protected `includes/command/` files kept, plus a few mentioned files kept. After confirmation, the skill deletes the SAFE files, re-runs, and validates.

**Versioned project, no version named.** The user says "remove unused includes from the manual". `content/manual` has `upcoming`, so the skill states "No version specified, defaulting to `upcoming`", then proceeds.

**Audit missed a reference.** `local-build-check` reports `Cannot open file /includes/foo.rst` after deletion. The skill restores `foo.rst`, reports the referencing line, and does not continue deleting until the user decides how to proceed.
