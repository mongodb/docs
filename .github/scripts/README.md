# `.github/scripts`

## `detect-mdx-content-paths.mjs`

Maps changed files under `content/` to Snooty content paths, filtered to
versions the docs site actually publishes.

    node .github/scripts/detect-mdx-content-paths.mjs \
      --content-dir content \
      --catalog platform/versioning/generated/docsets.json \
      --mode incremental --changed-files changed.txt

`--mode full` returns every active content path. The catalog is produced by
`pnpm --filter versioning run emit` and must exist first.

Unversioned projects are active when the docset has any active version;
versioned projects are active only when that exact `versionName` is active.

Tests: `node --test .github/scripts/detect-mdx-content-paths.test.mjs`

## Operating the MDX mirror sync

`mdx-en-us-sync.yml` runs on merges to `main` and pushes regenerated MDX to
`10gen/docs-mdx-en-us`. `mode: full` is both the initial backfill and the
repair lever after a failed run:

    gh workflow run mdx-en-us-sync.yml --ref main -f mode=full

Use `-f dry_run=true` to generate and report without pushing, and
`-f paths="voyageai manual/v8.0"` to force specific paths.

Each run writes the commit it synced from to `sync-manifest.json` in the
target repo, and the next run diffs from that commit instead of from the push
that triggered it. This is what makes a superseded run safe: if several merges
land while a sync is running, GitHub cancels the older pending run, and the
surviving run still picks up everything merged since the last successful sync.
A run with `-f paths=...` regenerates only the named paths and deliberately
does not update `sync-manifest.json`, so it never advances that marker. The
next normal run therefore re-covers that range.

### Table of contents

The sync also builds the unified TOC (`pnpm build` in
`content/table-of-contents/`) and writes it to `table-of-contents/toc.json`
in the target repo. It does this when files under `content/table-of-contents/`
changed since the last sync, on `mode: full` runs, and whenever the target has
no `toc.json` yet, so the first run after this lands backfills it without a
full sync. TOC-only merges push too: they write `sync-manifest.json` with an
empty `contentPaths` and `"tableOfContents": true`. A run with `-f paths=...`
never touches the TOC. If the TOC build fails, the run fails before anything is
pushed, and the next run retries it from the same watermark.

### Credentials

The sync mints its token from the `mongodb-server-docs-sync-bot` GitHub App
(ID 867845), reading `vars.APP_ID` and `secrets.SERVER_DOCS_PRIVATE_KEY`
from the `Copy To Public` environment. It reuses that App instead of a
dedicated one because the App's private key cannot be read back out of
secrets. The token is scoped to the target repo with `owner: 10gen` and
`repositories: docs-mdx-en-us`.

## Operating the locale MDX sync

`mdx-locale-sync.yml` mirrors `10gen/docs-mdx-en-us` into a per-locale repo,
translating only the files that changed since the last run. Dispatch it with
the target locale and the content path to translate:

    gh workflow run mdx-locale-sync.yml --ref main -f locale=es -f scope=voyageai

`mode: incremental` (the default) translates only files whose source hash
changed since the previous run. `mode: full` translates every file in scope,
ignoring the manifest; it is the backfill for a new locale repo and the
repair lever after a failed run. Use `-f dry_run=true` to translate and
report without writing anything to the target repo.

The target repo is resolved from the locale by
`platform/tools/translation-sync/src/locale-targets.ts`, which maps each
locale to its `10gen/docs-mdx-<locale>` repo. Each run records the source
commit it synced from in the target repo's `translation-manifest.json` as
`sourceCommit`. That field is informational: the next run detects changes by
comparing each file's content hash against the manifest, not by diffing
commits.

### Trying a change from a branch

A dry run uses the workflow file on the ref you dispatch it from, so a PR
branch can check changes to the workflow before it merges:

    gh workflow run mdx-locale-sync.yml --ref <branch> -f dry_run=true -f locale=es -f scope=<path>

The run prints `translated=... failed=...` for the scope and writes nothing to
the locale repo. It still calls the translation model, so keep the scope small.

Every run resets to the tip of `main` before it installs anything, so the
translation-sync code is always `main`'s, whichever ref you dispatch from. A
change under `platform/tools/translation-sync/` does not run in the workflow
until it merges, so cover it with the package's unit tests.

The `Copy To Public` environment only allows protected branches, and `DOP-*`
branches are protected so they can dry run. The first step of the job fails
any run from a `DOP-*` branch that does not set `dry_run`. That step is in the
workflow file, so a branch can remove it: it catches a mistaken dispatch, not
a deliberate one. GitHub refuses a run from any branch that is neither
protected nor `DOP-*`.

### Prerequisites

The locale repo must already exist, and the `mongodb-server-docs-sync-bot`
App must be installed on it — the workflow mints one token scoped to both
the source and target repos. The `AI_GATEWAY_API_KEY` secret must be set in
the `Copy To Public` environment.
