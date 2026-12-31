# translation-sync

Keep the per-locale MDX mirror repos in sync with the English source. For a
target locale, the tool clones nothing itself: you point it at a clone of
`10gen/docs-mdx-en-us` (the source) and a clone of the locale's mirror repo
(the target), and it translates changed `.mdx` pages and `_references.json`
substitutions with `translation-service`, copies every other asset verbatim,
removes files the source no longer has, and records what it did in a manifest
at the target root.

The GitHub workflow that runs this in production is
`.github/workflows/mdx-locale-sync.yml`.

## How it works

Each run plans against the source and target trees and then acts on the plan:

| Bucket | Files in it | What the run does |
|---|---|---|
| `translate` | `.mdx` and `_references.json` whose source hash differs from the manifest (or that the manifest has never seen) | Translated through the configured backend; the target file and manifest entry are updated. |
| `copy` | Everything else — images, `_site.json`, any non-`.mdx` asset | Copied verbatim, byte for byte, with no translation pass. |
| `remove` | Files present in the target but not in the source | Deleted from the target and dropped from the manifest. |
| `unchanged` | `.mdx`/`_references.json` whose source hash matches the manifest | Left alone. A file that is unchanged but missing from the target is restored, so the mirror never silently loses content. |

`.mdx` files are translated through `translation-mdx-adapter`, which flattens
each page to translatable strings and reapplies the translations afterward.
`_references.json` gets a dedicated pass: only the `substitutions` values are
translated; `refs` and the rest of the file are preserved.

In `incremental` mode (the default) only files whose source SHA-256 changed
since the last run are translated. `--mode full` translates every file in
scope regardless of hash. `--scope` limits both trees to one or more
directories under `content-mdx/` (for example `voyageai` or `atlas`). Pass
several as a comma-separated list (`--scope compass,drivers`), or `--scope ""`
to sync the whole `content-mdx/` tree. A scope ending in `/*`, such as
`--scope manual/manual/*`, means only the files directly in that directory and
not its subdirectories, so a directory that has been split into its
subdirectories can still cover the files that sit loose in it
(`search/*,search/query,search/indexes`). Only a trailing `/*` is supported. A scoped run preserves the manifest
entries of paths outside its scope.

`--exclude` skips directories by name when they sit directly under a docset
(`content-mdx/<docset>/<name>/`). It defaults to nothing. Excluded paths are
left out of both trees, so nothing under them is translated, copied or removed,
and files already in the target stay as they are. A scope inside an excluded
directory, such as `--scope manual/upcoming`, is an error.

`--english-only` names directories, matched the same way, whose files are all
copied as they are: `.mdx` and `_references.json` too, and images. It defaults
to `upcoming`, because upcoming docs are not translated but the locale repo
still needs them. A copied file overwrites any translated copy already in the
target and drops its entry from the manifest, and a target file the source no
longer has is removed. A scope inside one of these directories is allowed. If a
name is in both `--exclude` and `--english-only`, `--exclude` wins. Pass
`--english-only ""` to translate everything.

## The manifest

`translation-manifest.json` is written at the target root by every
non-dry-run sync. It is saved after each file the sync translates and once more
at the end, so a sync that is killed or crashes keeps the entries of the files
it finished and the next run does not translate them again:

```json
{
  "sourceRepository": "10gen/docs-mdx-en-us",
  "sourceCommit": "abc123...",
  "targetLocale": "es",
  "files": {
    "content-mdx/voyageai/page.mdx": {
      "sourceSha256": "...",
      "translatedAt": "2026-11-03T12:00:00.000Z",
      "provider": "anthropic",
      "model": "claude-sonnet-5-5",
      "usage": {
        "input": 183920,
        "output": 45125,
        "cache_read": 0,
        "cache_write": 0,
        "attempts": 1,
        "calls": 1,
        "calls_with_usage": 1,
        "cost_dollars": 0.6901,
        "cost_version": "2026-12-09",
        "unpriced_calls": 0
      }
    }
  }
}
```

`files` is the incremental-sync index: one entry per translated file, keyed by
path relative to the target root, holding the source file's SHA-256, the
translation time, the backend and model used, and the usage the provider
reported for that file's calls (tokens, absent when nothing reported) plus the measured cost: each
call is priced against the translation service's bundled card, `cost_dollars`
sums the priced calls, `cost_version` names the card, and `unpriced_calls`
counts calls the card could not price (an unpriced model never reads as
free). The bundled rates come from the AI Gateway dashboard, not a confirmed chargeback.
The next run reads this file to decide what is unchanged; a scoped run keeps
the entries of content outside its scope. The sync's stdout also prints
run-wide usage totals (`usage: calls=… input=… output=… [cost=$…]`),
covering the TOC pass as well, and one line per file as it finishes:
`[12/400] translated <file>` or `[12/400] failed <file>: <error>`. The last of
these lines shows how far a sync that stopped early got.

## Table of contents

The `toc` command translates the unified TOC, and `sync` never does. The TOC is
one file for the whole site, so a run that splits `sync` into shards runs `toc`
once beside them, not once per shard. It reads `table-of-contents/toc.json`
from the source clone `10gen/docs-mdx-en-us` and writes two files to the
target:

```
pnpm exec tsx src/cli.ts toc --source /tmp/source --target /tmp/target --locale es
```

It takes `--source`, `--target`, `--locale`, `--mode`, `--backend`, `--model`
and `--dry-run`, and has no `--scope`.

`toc.json` is not checked in to this repo. It is the English TOC built from
`content/table-of-contents/` (`pnpm build` there writes `output/toc.json`). The
`mdx-en-us-sync.yml` workflow builds it and pushes it to
`table-of-contents/toc.json` in `10gen/docs-mdx-en-us`, next to `content-mdx/`.

| File | Contents |
|---|---|
| `table-of-contents/toc.json` | The English tree with each `label` and `subTitle` translated. Every other field, including URLs, is unchanged. |
| `table-of-contents/toc-strings.json` | The translation memory: a flat map from each English string to its translation, with sorted keys. |

The pass deduplicates the TOC's strings and compares them with the memory.
Strings missing from the memory are translated in batches of 100, strings the
TOC no longer uses are dropped, and everything else is reused. An unchanged TOC
makes no translation calls, and an edited label is the only string sent. The
first run for a locale creates both files. Strings are trimmed before lookup, so
labels that differ only in surrounding spaces share one translation and keep
their spacing in the output.

As with MDX, a glossary or model change does not retranslate existing strings
on its own. Run with `--mode full` to retranslate every TOC string; a string
that fails in a full run keeps its previous translation.

Identifiers stay in English:

- A label made entirely of identifiers is never sent for translation. That
  covers operators (`$lookup`), methods (`db.killOp`, `listIndexes()`),
  camelCase commands (`moveChunk`), and all-lowercase labels, which in the
  title-cased TOC are commands and tool names (`find`, `mongodump`,
  `atlas api`). The rules live in `src/toc-identifiers.ts`.
- Identifiers inside a longer label (`Reduce $lookup Operations`) are passed to
  `translation-service` as `non_translatable_terms`. A translation that drops
  one is rejected.

In an incremental run, a string that fails to translate is written in English
and left out of the memory, so the next run retries it. If the source has no `toc.json`, the pass
is skipped and the target's TOC files are left alone. The `toc` command prints a `toc:`
line with `translated`, `reused` (strings taken from the memory without a call), `removed`, and
`failed`.

## Failure policy

Failures are isolated per file. A file whose translation fails is recorded in
the run's failures with its error, its previous translation (if any) is kept
in the target and its previous manifest entry is retained, and the run
continues with the remaining files. The run still exits non-zero (`1`) if any
file failed, after printing the summary line to stdout and each failing file
with its error to stderr as `FAIL <file>: <error>`, so the workflow fails and
the next run retries the skipped files. `--dry-run`
plans and reports without writing anything.

Before a file is failed, the keys the model skipped or returned twice
(`MISSING_RESULT`) or whose
protected-term tokens it changed (`PLACEHOLDER_RESTORATION_FAILED`) are sent
again once, on their own. The file fails only if a key fails that second
request too. The extra request counts in the file's usage.

## Warnings

A translation that is accepted but worth a look is a warning, not a failure. Today that is a protected term that comes back a different number of times than the English had it: fewer, but at least once (`PLACEHOLDER_COUNT_REDUCED`), or more (`PLACEHOLDER_COUNT_INCREASED`). A translator that rephrases a paragraph does this, and the text is still correct. It is also a protected term whose token is gone but that the translation spells out as a word (`PLACEHOLDER_WRITTEN_OUT`): Portuguese turns "connection string" into "string de conexão" and writes the word instead of moving the token. The word is matched whole, singular or plural, and is published as the translator wrote it. Case is ignored only for a term that is all lowercase, so `Motor` is not found in "motor de armazenamento" and that key still fails. The warning carries that spelling in `written` and in its message, so a term that came back changed (`Strings` for `strings`) is visible to a reviewer. A term that is dropped entirely, or a token that was never sent, still fails the file.

With `--warnings-out <file>`, `sync` and `toc` append one JSON line per warning to that file as they go (`at`, `locale`, `provider`, `model`, `file`, `key`, `direction`, `code`, `term`, `expected`, `found`, `source`, `translated`, and `written` for a written-out term). No file is created when there are none. The run also prints one line per warning as it happens, for example `WARN content-mdx/manual/a.mdx k1: "oplog" 3/2 (increased)` (tokens found/expected, so a written-out term reads `"string" 0/1 (written out as "Strings")`), and `warnings=<n>` at the end when there are some. These lines are in the step log even on a dry run, which discards the file.

In the workflow, each shard and the TOC job write their file outside the clone, and the publish job joins them with `merge-warnings` into `warnings/<UTC timestamp>-<run id>.jsonl` in the locale repo (for example `warnings/20261217T153045Z-49837810975.jsonl`), commits it with the sync, and adds a table of the first 100 to the job summary. A run with no warnings adds no file.

## Commands

Run every command from this directory.

### sync

```
pnpm exec tsx src/cli.ts sync --source /tmp/source --target /tmp/target --locale es
```

Flags:

| Flag | Required | Default | Description |
|---|---|---|---|
| `--source` | Yes | — | Root of the English source clone (the repo that contains `content-mdx/`). |
| `--target` | Yes | — | Root of the locale mirror clone. The manifest is written here. |
| `--locale` | No | `es` | Target locale. Must be one of `es`, `zh-cn`, `ko-kr`, `pt-br`, `ja-jp`. |
| `--scope` | No | `voyageai` | Comma-separated directories under `content-mdx/` to sync, or `""` for the whole tree. `dir/*` means only the files directly in `dir`. The TOC is not part of `sync`; run `toc`. |
| `--exclude` | No | none | Comma-separated directory names to skip directly under a docset, on both trees. |
| `--english-only` | No | `upcoming` | Comma-separated directory names directly under a docset whose files are copied untranslated. `""` translates everything. |
| `--mode` | No | `incremental` | `incremental` translates only changed files (and, for `toc`, new strings); `full` translates everything in scope (for `toc`, every string). |
| `--backend` | No | `openai`, or `anthropic` for a `claude-*` model | Translation backend: `openai`, `anthropic`, or `stub`. Pass it explicitly to use `stub`, or to force a model onto a different wire path. |
| `--model` | No | the backend's default | Model forwarded to the LLM backends. When omitted, the backend uses `ANTHROPIC_MODEL` or `OPENAI_MODEL` if set, else `claude-sonnet-5-5` for `anthropic` and `gpt-5.5` for `openai`. Ignored by `stub`, which records no model in the manifest. |
| `--source-repo` | No | `10gen/docs-mdx-en-us` | Recorded in the manifest. |
| `--source-commit` | No | — | Source commit recorded in the manifest. The workflow sets this to the source clone's `HEAD`. |
| `--target-commit` | No | — | The commit of the locale repo this run started from. Only checked against `--plan`. |
| `--plan` | No | — | An assignment file made by `plan`. Needs `--shard`. The run works on that shard's files instead of planning from `--scope`. |
| `--shard` | With `--plan` | — | Which shard of the assignment to run, counting from 1 (`7` and `007` are the same). |
| `--dry-run` | No | off | Plan and report without writing files or the manifest. |
| `--warnings-out` | No | — | JSONL file to append translation warnings to. `toc` takes it too. |

### merge-warnings

```
pnpm exec tsx src/cli.ts merge-warnings --target /tmp/target --run-id 49837810975 --files a/warnings.jsonl,b/warnings.jsonl
```

Joins the files into `<target>/warnings/<UTC timestamp>-<run id>.jsonl` and prints a Markdown table of the warnings to stdout. Missing files are skipped, and nothing is written when there are no warnings.

With `--plan`, the assignment already holds the files, so `--scope`, `--exclude`, `--english-only` and `--mode` are errors. The run stops, without touching anything, if the assignment is for another locale, if `--source-commit` or `--target-commit` differ from the commits the plan was made from, or if the source clone lacks a file the plan names.

### plan

```
pnpm exec tsx src/cli.ts plan --source /tmp/source --target /tmp/target --locale es --scope "" --out-dir /tmp/plan
```

Works out what a run has to do and splits it into shards by size, whatever directory the files are in. It plans exactly as `sync` does (the manifest hash for each file, a file missing from the target, `--scope`, `--exclude`, `--mode`), and a file that two scopes both name is planned once. It then sorts the files to translate largest first and gives each to the shard with the least work so far, counting each file as its size plus 4 KB. There are enough shards to keep each near 2.4 MB and 400 files (a plan that would need more than 256, the matrix limit, fails and asks for a narrower scope), and the order depends only on the files, so the same inputs always give the same shards. Copies and removals are dealt out in turn.

It writes three files to `--out-dir`: `assignment.json` (the commits, scope and mode it was planned from, the totals, and each shard's `translate`, `copy` and `remove` lists), `matrix.json` (the shards as a GitHub Actions matrix, with one placeholder entry when there are none) and `summary.md` (a Markdown summary for a job summary). It prints a line such as `planned translate=1200 (6.1 MB) copy=14 remove=2 unchanged=40000 shards=3`. A run with nothing to do has `shards=0`. Run each shard with `sync --plan <out-dir>/assignment.json --shard <n>`; run in their own copies of the target, the shards together give the same files and manifest as one `sync` over the same scope, and their manifests merge with `merge-manifest`.

| Flag | Required | Default | Description |
|---|---|---|---|
| `--source`, `--target` | Yes | — | As for `sync`. |
| `--scope` | Yes | — | As for `sync`, but with no default, so a plan is never made for a scope nobody asked for. `""` is the whole tree. |
| `--out-dir` | Yes | — | The folder to write the three files to. It is created. |
| `--locale`, `--exclude`, `--english-only`, `--mode`, `--source-repo`, `--source-commit` | No | as for `sync` | Recorded in the file. |
| `--target-commit` | No | — | The commit of the locale repo the plan was made from. Recorded in the file. |

### merge-manifest

```
pnpm exec tsx src/cli.ts merge-manifest --target /tmp/target --locale es --shards a/translation-manifest.json,b/translation-manifest.json
```

Folds the manifests of parallel `sync` runs into the target's
`translation-manifest.json`. Each shard started from the same target, so what
a shard did is its difference from the target manifest: an entry that is new or
different was translated, and a key it no longer has was removed. Entries from
other shards are kept. The target's manifest must therefore be the one the
shards started from: a key it gained after they cloned it would look removed
and be dropped.

Shards must cover different files. If two of them changed or removed the same
key, the command fails and names both shard files, and writes nothing. It also
stops if a shard file is not a manifest (the error names the file), if the
shards were synced from different source repositories or commits, or if a
shard or the target's manifest is for a different locale than `--locale`. A
target with no manifest yet starts from an empty one. A shard whose manifest
is exactly the target's (same source commit, same files) is skipped. That is
either a shard that was killed or crashed before it finished its first file, or
one that finished with nothing to change, such as a retry at the same source
commit; the two look the same here. A shard that stopped after some of its
files is merged like any other, with the entries of the files it finished. The summary line is
`merged shards=… added=… changed=… removed=…`, with `unchanged=…` added when a
shard was skipped, counting shards with no manifest changes (stopped early or
nothing to do).

| Flag | Required | Description |
|---|---|---|
| `--target` | Yes | Root of the locale mirror clone whose manifest is updated. |
| `--locale` | Yes | The locale being merged. Checked against the shards and the target manifest, so shards for one locale cannot be merged into another's mirror. |
| `--shards` | Yes | Comma-separated shard manifest files, in the order their files are applied. |

### resolve-target

```
pnpm exec tsx src/cli.ts resolve-target --locale es
```

Prints the GitHub repository (`10gen/docs-mdx-<locale>`) that mirrors the
given locale. Unknown locales exit with an error listing the known ones.

### status

```
pnpm exec tsx src/cli.ts status --source /tmp/source --target /tmp/target --locale es
```

Reports how far a locale repo is from the English source. It reads the two
clones and the target's manifest only: it calls no translation backend, needs
no API key, and writes nothing to either repo, so it can run at any time,
separately from a sync. The `mdx-locale-status.yml` workflow runs it for one
locale or all of them.

Each English page (`.mdx` or `_references.json`) gets one status:

| Status | Meaning |
|---|---|
| `ok` | The manifest's hash for the page matches the English page. |
| `pending` | Only with `--as-of`: the translation matches the English at that point, but the English has changed or deleted the page since. |
| `stale` | The locale repo has the page, but its manifest hash matches neither the English at the baseline nor the English at the tip. With `--as-of`, a page translated from a version in between also counts as stale. A failed retranslation also shows up here, since a failure keeps the previous entry. |
| `untracked` | The locale repo has the page, but the manifest has no entry for it. |
| `missing` | The locale repo has no file for the page. A page whose first translation failed also shows up here. |

Files are also reported as `orphaned` (in the locale repo but not in English),
and assets (every other file, copied verbatim by `sync`) as missing or
differing. Assets are not counted as pages.

Counts are grouped by docset, or by `docset/version` for a versioned docset
(one with a `_site.json` in each version directory and none at its root). Each
group has two percentages:

- **Coverage**: pages with a file in the locale repo (all but `missing`), out
  of all English pages.
- **Current**: `ok` and `pending` pages, out of all English pages.

The table of contents is checked too: every TOC label and subtitle that `toc`
would translate, and that has no entry in `toc-strings.json`, is listed as
untranslated. The TOC is one file for the whole site, so this check ignores
`--scope`, and a scoped report says so.

The report is printed to stdout as Markdown. With `--out-dir` it is also
written there as `status.md`, with `status.json` beside it. The JSON has the
counts and every file of each status except `ok`, which is only counted. The
Markdown shows the first 100 files of each list.

| Flag | Required | Default | Description |
|---|---|---|---|
| `--source`, `--target` | Yes | — | As for `sync`. |
| `--locale` | No | `es` | The locale of the target. |
| `--scope` | No | `""` (the whole tree) | As for `sync`. |
| `--exclude` | No | `upcoming` | As for `sync`, but `upcoming` is skipped by default, since it is not translated. |
| `--english-only` | No | `upcoming` | As for `sync`. When `--exclude` no longer skips these directories, their files are checked as copies of the English and reported under the asset columns, not as pages. |
| `--as-of` | No | now | Compare with the English as of a date (`YYYY-MM-DD`, meaning the end of that day), a time (`2026-12-01T18:00`), or a commit of the source clone. Dates and times without an offset are New York time (EST or EDT, whichever applies that day); add `Z` or an offset such as `-05:00` to give an exact time instead. A date or timestamp picks the last commit on the checked-out branch at or before it, and that commit is checked out in a temporary worktree, so the clone needs history back that far. An invalid date is an error. |
| `--out-dir` | No | — | Also write `status.md` and `status.json` here. |
| `--source-repo` | No | `10gen/docs-mdx-en-us` | Shown in the report. |

## Running it locally

The workflow clones both repos into `$RUNNER_TEMP` and points `sync` at the
clones. To do the same locally, with the `stub` backend so no network calls
are made:

```bash
git clone --depth 1 git@github.com:10gen/docs-mdx-en-us.git /tmp/source
git clone git@github.com:10gen/docs-mdx-es.git /tmp/target
pnpm exec tsx src/cli.ts sync \
  --source /tmp/source \
  --target /tmp/target \
  --locale es \
  --scope voyageai \
  --source-commit "$(git -C /tmp/source rev-parse HEAD)" \
  --backend stub
```

Drop `--backend stub` and export `AI_GATEWAY_API_KEY` to translate for real.
For real runs the target needs credentials to commit and push; the workflow
uses a token, and locally your own Git credentials work.

## Setup

1. Use Node 24, the version in `platform/.nvmrc`:

   ```
   cd platform
   nvm use
   ```

2. Install dependencies from `platform/`. This package is a pnpm workspace
   member, so installing from this directory alone is not enough.

   ```
   pnpm install
   ```

3. Build the package `sync` imports from `dist/`. From `platform/`:

   ```
   pnpm --filter translation-mdx-adapter build
   ```

   Without it, `sync` fails with `Failed to resolve entry for package
   "translation-mdx-adapter"`.

## Related packages

- `platform/tools/translation-service/`: the translation service and its
  OpenAI, Anthropic, and stub backends. `--model` selects
  between the LLM backends; `--backend` overrides that or picks a non-LLM
  backend.
- `platform/tools/translation-mdx-adapter/`: flattens MDX into the strings
  the service translates and reapplies them afterward.
- `platform/tools/translation-evals/`: scores translation quality.

## Development

```
pnpm test        # vitest
pnpm typecheck   # tsc --noEmit
pnpm lint        # eslint
```
