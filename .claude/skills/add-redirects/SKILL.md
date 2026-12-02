---
name: add-redirects
internal: true
description: "Add redirects when MongoDB documentation pages are renamed, moved, or deleted under content/. Use this skill when page .txt files are renamed/moved/deleted in content/*/source/."
---

# Add Redirects for MongoDB Docs

When a published documentation page is renamed, moved, or deleted, the old URL must continue to resolve. This skill classifies pending page changes and adds the appropriate entries to the project's redirect file, `platform/docs-site/src/redirects/<project>-redirects.json`.

## When this skill applies

Add redirects when a `.txt` page has been renamed, moved, or deleted from:

- `content/<project>/<version>/source/` (versioned projects)
- `content/<project>/source/` (unversioned projects such as `atlas` or `compass`)

Do **not** trigger for files under any of these paths:

- `includes/` — include files and YAML snippets
- `images/` — image assets
- `content/code-examples/tested/` — canonical Grove-tested snippets (repo root)
- `source/code-examples/` — per-project symlink to Grove-tested snippets
- `includes/code-examples/` — product-specific non-Grove example scripts

Also do **not** add redirects for:

- Typo fixes inside an existing redirect entry.
- New pages that do not replace a previous URL.

## Step 1: Enumerate the pending changes

Run **two commands** and combine the results — do not rely on only one:

```bash
# All changes on this branch vs main (committed or not)
git diff --name-status origin/main...HEAD

# Uncommitted changes not yet in any commit
git diff --name-status HEAD
```

Filter both outputs to `.txt` files under `content/<project>/source/`, excluding `/includes/`. Deduplicate. This is the complete set of page changes that need redirects — do not limit to only the most recent commit.

Also list untracked new `.txt` pages with:
```bash
git ls-files --others --exclude-standard 'content/*/source/**/*.txt'
```

Classify each entry:

| Status | Meaning | Redirect action |
|---|---|---|
| `R<score>` old new | Rename (git-detected) | Deterministic: old URL → new URL |
| `D` path | Delete | **Ambiguous** — ask user for target |
| `A` path | Addition | Usually none; ask if it replaces a deleted page |
| Untracked new file | Addition | Same as `A` |

**Cross-project move detection:** Before treating a `D` as an ambiguous delete, check whether any `A` entry in a *different* project shares the same filename and a similar relative path. If so, flag it to the user as a probable cross-project move (e.g., a page moved from `content/atlas/` to `content/atlas-vector-search/`) and confirm the redirect target before writing anything. Do not assume the match is correct — the user must confirm.

For any ambiguous case (D, or suspected manual rename that git didn't detect), stop and ask the user before writing the redirect. Present a maximum of three options (e.g., parent page / sibling page / catch-all).

**Handle all changes in one pass.** List every pending deletion/rename to the user upfront, collect all redirect targets, then write all entries at once. Do not process one file and stop.

### Locate the project's redirect file

Every project serves redirects from one per-project JSON file:

```bash
ls platform/docs-site/src/redirects/<project>-redirects.json 2>/dev/null
```

Do this for each project with renamed / deleted / added `.txt` files.

**Do not write to `content/<project>/netlify.toml`.** Every project directory still ships one, but nothing reads it: `docs-site` serves redirects from the JSON files only. Writing there produces a redirect that never fires.

If a project has changes but no JSON redirect file, stop and ask the user — do not create one without confirmation.

### Directory-move detection (do this before resolving individual URLs)

After listing all renames, check whether any group of renames represents a whole-directory move. A directory move has occurred when:

1. All renames in the group share the **same source directory prefix** (the path up to the deepest common directory component), AND
2. All renames in the group share the **same destination directory prefix**, AND
3. The relative filenames are preserved (each file's name is identical in source and destination).

If those three conditions hold for a group of **four or more files**, **use a splat wildcard instead of individual entries**. For groups of three or fewer renames, write individual entries even if all three conditions are met — small moves are more readable and precise as explicit entries, and a splat is not worth the generality for two or three URLs.

For **unversioned projects**: load references/non-version-directory-change.json for the example.

For **versioned projects**: load references/version-directory-change-json.md for the example.

Do not write entries for EOL versions.

If the directory move only partially applies (some files in the source directory were not renamed), do not use a splat or path wildcard — write individual entries for each renamed file only.

Also check whether a page still serves the splat base URL itself. `:path*` matches **zero or more** segments, so `/docs/<slug>/<old-path>/:path*` also matches `/docs/<slug>/<old-path>/` with nothing after it. A page still serves that URL if either of these survived the move:

- a sibling `<old-path>.txt` alongside the moved directory, or
- an `index.txt` inside the moved directory that did not move.

If either survived, do not use a splat — write individual entries for each moved file. A splat would redirect that live URL to a page that does not exist, and any existing entry already pointing at it as a `destination` would become a redirect chain. The redirect linter compares `source` and `destination` literally and does not expand wildcards, so it catches neither problem; both surface only in production.

## Step 2: Resolve file path → URL

File paths map to URLs via the project's `snooty.toml`. For versioned projects, each version has its own `snooty.toml` at `content/<project>/<version>/snooty.toml`; read the one for the version being changed. For unversioned projects, read `content/<project>/snooty.toml`. In both cases, look for:

- `name` — a hint at the project slug, but **not always equal to the URL segment**. Some projects use a different value (e.g., Atlas has `name = "cloud-docs"` but serves at `/docs/atlas/`).
- `url` — the production URL base (sanity check only).

General mapping:

```
content/<project>/<version>/source/<path>/<name>.txt
  →  /docs/<project-slug>/<version-segment>/<path>/<name>/
```

`<version-segment>` is the version directory name, used verbatim: `current/` → `current`, `upcoming/` → `upcoming`, `v8.0/` → `v8.0`. There is no unversioned alias — `content/bi-connector/current/source/foo.txt` serves at `/docs/bi-connector/current/foo/`, not `/docs/bi-connector/foo/`. Confirm the segment against existing entries in the project's redirect JSON before writing.

**Special case — MongoDB Manual:** The manual nests its version directories one level deeper, and the version segment replaces the project segment rather than following it. `content/manual/manual/` is the current release and maps to `/docs/manual/`; `content/manual/upcoming/` maps to `/docs/upcoming/`; `content/manual/v8.0/` maps to `/docs/v8.0/`. When working in `content/manual/manual/`, use `/docs/manual/` as the URL base, not `/docs/manual/manual/`.

**The `<project>-redirects.json` is authoritative.** Open it and read the URL shape from existing entries — use that shape exactly. Do not rely solely on `name` from `snooty.toml`; treat it as a starting guess only. Do not invent a URL pattern the project does not already use.

The URL segment is frequently not the directory name: `content/atlas-architecture/` serves at `/docs/atlas/architecture/`, and `content/manual/` entries appear as `/docs/:version/...` with no project segment at all. Always confirm against existing entries.

Non-versioned projects (e.g., `atlas`, `compass`) have a single `source/` at the project root; the path maps directly with no version segment.

## Step 3: Find the insertion point

Each project's JSON file lives at `platform/docs-site/src/redirects/<project>-redirects.json`, the file you located above. It is a flat array of objects with `source` and `destination` fields. Insert new entries at the end of the array. Do not reorder existing entries or create duplicate entries.

## Step 4: Handle versioned and backported changes

When renames or deletes appear in multiple version directories of the same project, determine whether a wildcard or per-version entries are correct before writing anything.

### Determine the active versions

Read the project's `snooty.toml` for each version. If `eol = true`, the version is end-of-life — do not write redirects for them.

### Wildcard vs. per-version decision

**If Step 1 called for a directory splat, this step decides only the splat's version segment.** All active versions affected → write one entry that uses both `:version` and `:path*` (references/version-directory-change-json.md). Only some active versions affected → write one splat entry per affected version, with the version hardcoded (e.g., `/docs/<slug>/v8.0/<old-path>/:path*`). Do not also write per-file entries for files the splat covers. The rules below apply only to files that get individual entries.

Group the changed files by their **relative path** (the part after `source/`). For each group:

**All active versions affected → use a `:version` wildcard** (one entry covers all): load references/all-versions-affected.json for the example. The reference shows the entry's shape only — match the URL shape of existing entries in the project's redirect JSON. For the Manual, omit `<slug>`: `/docs/:version/<old-path>/`.

Do not also write per-version entries for the same path — that creates duplicates.

**Only some active versions affected → write one entry per affected version.** Use the hardcoded version in the path (e.g., `/docs/v8.0/...`), not `:version`.

**A wildcard redirect already covers the old path → no new entry needed.** If an existing `source` such as `/docs/:version/<old-path>/:path*` already resolves to the right destination, skip.

**A page moved in some active versions but kept its old path in another active version → also write reverse redirects on each version that did not move.** The version switcher keeps the page path when it switches versions and does not check that the page exists there, so a reader who switches from the new path lands on a 404. For each active version that did not move, write `/docs/<slug>/<version>/<new-path>/` → `/docs/<slug>/<version>/<old-path>/`. Example: `a/b.txt` moved to `c/d.txt` in `current` and `v8.0` but not in `v7.0` — add `/docs/<slug>/v7.0/c/d/` → `/docs/<slug>/v7.0/a/b/`. Confirm with the user before writing reverse redirects.

## Step 5: Write the redirect entry

Write single-page renames and deletes in this form:

```json
{
  "source": "/docs/<slug>/<old-path>/",
  "destination": "/docs/<slug>/<new-path>/",
  "statusCode": 301
}
```

For a whole-directory move, use the splat form from the directory-change reference loaded in Step 1 instead.

Do not add `"force": true` — it is only needed when the source file still exists on the filesystem, which should not be the case for renamed or deleted pages. Match the indentation style of neighboring entries.

## Step 6: Validate

- **Self-redirect check:** `source` and `destination` must not be equal.
- **Chain check:** the `destination` must not itself appear as a `source` elsewhere in the file (the CI Redirect Linter will block either case).
- **Style check:** indentation and field order match the surrounding entries.

## Step 7: Regenerate the docs-site redirect aggregates

After editing a per-project JSON file in `platform/docs-site/src/redirects/`, you must regenerate the aggregate files.

**Why this matters:** docs-site serves soft redirects (page renames, no `force: true`) from a generated flat aggregate — `all-redirects.json` — read directly by the Netlify edge function at request time. The per-project JSON files are not read at runtime for soft redirects; only the aggregate is. If you edit `compass-redirects.json` but do not regenerate, the redirect will never fire in production — the old URL returns a 404 with no error anywhere in the pipeline.

Run from `platform/docs-site/`:

```bash
pnpm generate:redirects
```

This regenerates two auto-generated files — `src/redirects/all-redirects.ts` (static-import barrel for the Next.js app) and `src/redirects/all-redirects.json` (flattened data array for the edge function). Do not hand-edit either file; always regenerate via the script.

The repo's pre-commit hook runs this automatically and stages both files whenever a `*-redirects.json` is staged, so a normal commit covers it. Run it yourself when committing with `--no-verify`, or to confirm the output before committing.

Include both regenerated files in the PR alongside the edited per-project JSON. Verify with `git status` that only `all-redirects.ts` and `all-redirects.json` changed (beyond your intended edits) — if other files show unexpected changes, investigate before committing.

## Step 8: Summarize and hand off

Report to the user:

- Each change detected and how it was classified.
- Each redirect block added, with its destination section and version.
- Any ambiguities that required user confirmation.
- Any cases where no redirect was needed and why.
- Whether `all-redirects.ts` and `all-redirects.json` were regenerated, and a reminder to include them in the commit.
