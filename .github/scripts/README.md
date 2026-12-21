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

## `build-mdx-catalog.mjs`

Maps each top-level `content/` directory with an active content path to its docset from the catalog, and adds a `contentDir` field. The sync writes the output to `catalog/docsets.json` in `10gen/docs-mdx-en-us`.

    node .github/scripts/build-mdx-catalog.mjs \
      --content-dir content \
      --catalog platform/versioning/generated/docsets.json

Fails if one directory holds two projects, or if the result is empty.

Tests: `node --test .github/scripts/build-mdx-catalog.test.mjs`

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

### Catalog

Every run except a `-f paths=...` run also builds `catalog/docsets.json` (from `build-mdx-catalog.mjs`) and copies `platform/locales/locales.json` to `catalog/locales.json`. It compares both with the target's copies and pushes them only when they differ, so a change to `platform/locales/` or `platform/versioning/` reaches the target even when no content changed. The format is documented in `platform/locales/README.md`.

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
the target locale and the content paths to translate, comma-separated:

    gh workflow run mdx-locale-sync.yml --ref main -f locale=es -f scope="atlas-government,sql-interface"

The scope says which part of the English tree to look at: docsets or paths
under them, or `all` for every docset. A blank scope is refused so a cleared
field cannot start the whole site, and `all` cannot be combined with other
scopes. `dir/*` means only the files directly in `dir`. Overlapping scopes are
fine, since a file that two of them name is planned once.

The `plan` job works out what needs doing in that scope and splits it into
shards. It uses the same check `sync` does (a file's hash against the manifest,
a file missing from the locale repo, new files, files English no longer has),
so only files that need work are planned, then sorts them by size and gives
each to the shard with the least work so far, whatever directory they are in.
Each shard is about 2.4 MB or 400 files, so a shard that would not finish
inside the 6 hour job limit (and, if killed, push nothing) does not happen. The
plan is one file, uploaded as the `plan` artifact on every run, and the plan
job summary lists the shards. A run with nothing to do has no shards and skips
`translate`.

The `translate` job runs the shards in parallel (`-f max_parallel=10` by
default, up to 20); each reads the plan and runs its own files, and uploads
what it changed. The `publish` job applies every upload and makes one commit and
one push. Nothing reaches the locale repo until `publish` runs. It compares the
files each shard was given with the files it finished and warns about a shard
that fell short; the next incremental run picks up the rest.

`exclude` (default blank) skips directories with that name under each docset.
`english_only` (default `upcoming`) copies directories with that name under
each docset in English without translating them, images included; clear it to
translate them. `exclude` wins if a name is in both. `mode: incremental` (the default)
translates only files whose source hash changed since the previous run.
`mode: full` translates every file in scope, ignoring the manifest; it is the
backfill for a new locale repo and the repair lever after a failed run. Use
`-f dry_run=true` to translate and report without writing anything to the
target repo.

The table of contents is not part of any shard. A `toc` job runs beside the
shards, translates it once with the `toc` command (`mode` applies to it too),
and uploads `toc.json` and `toc-strings.json`, which `publish` applies with the
shards. A failed `toc` job does not stop the shards' pages from being pushed;
the next run retries the TOC. The `toc` command is read from `main`'s CLI, so a
branch run before it is on `main` fails that job with `Unknown command: toc`
and its shards still translate the TOC themselves.

`plan` pins the commit of the English mirror and the commit of the locale
repo's `main`, and every shard and `publish` start from those, so a push to
either repo while a run is going does not change what the run works from. If
the locale repo's `main` moves anyway, `publish` rebases its commit onto it,
and fails instead of dropping anything if the manifest changed in the meantime.

Every shard writes its counts to its job summary, and `publish` collects them
with the list of failed files. To retry only what failed, dispatch again with
the same inputs and `mode: incremental`: files that already have a manifest
entry are skipped, so the new plan holds only what is left. One locale runs one workflow at a time; a second dispatch
for it waits, and a third replaces the one that is waiting.

A shard that is killed mid-run (for example at the step time limit) or that
crashes pushes its finished files but not their manifest entries, because a
sync writes its manifest only when it ends. The next run therefore
retranslates those files even though nothing changed. `publish` leaves such a
shard's manifest out of the merge so the other shards still land. The merge line
in its summary says `unchanged=N` for shards with no manifest changes, which is
a shard that stopped early or one that had nothing to do (such as a retry); the
table below it lists each shard's counts, and a shard that stopped early shows
no summary.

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

The translation-sync code comes from one commit that `plan` picks and every
job then uses, so a long run does not mix versions. For a real run it is the tip
of `main`, whichever ref you dispatch from. For a dry run from a `DOP-*` branch
it is that branch's own commit, so a change under
`platform/tools/translation-sync/` can be tried with a dry run before it
merges. The `plan` job summary starts with a `Tooling:` line saying which one a
run used. A branch that is behind `main` does not have `main`'s newer changes,
so merge `main` into it first.

The `Copy To Public` environment only allows protected branches, and `DOP-*`
branches are protected so they can dry run. The first step of the job fails
any run from a `DOP-*` branch that does not set `dry_run`. That step is in the
workflow file, so a branch can remove it: it catches a mistaken dispatch, not
a deliberate one. GitHub refuses a run from any branch that is neither
protected nor `DOP-*`.

A dry run skips `publish`, so a branch run cannot exercise the uploads, the
manifest merge or the push. Those run for the first time from `main`.

### Prerequisites

The locale repo must already exist, and the `mongodb-server-docs-sync-bot`
App must be installed on it — the workflow mints one token scoped to both
the source and target repos. The `AI_GATEWAY_API_KEY` secret must be set in
the `Copy To Public` environment.

## `cve_release_notes.py`

Opens draft PRs that add CVE admonitions to driver release notes. Security's ScriptRunner listener appends `*CVE ID:*` values to DOCSP tickets and links them `documents` -> fix ticket. The script reads each fix ticket's project (mapped to a docset in `.github/cve-release-notes-config.yml`) and `fixVersions`, skips CVEs that the CVE Services API hasn't published and fixVersions that Jira doesn't mark released, and opens one draft PR per docset. Runs on weekdays via `cve-release-notes.yml`, or on demand:

    gh workflow run cve-release-notes.yml -f issue_keys="DOCSP-66405" -f dry_run=true

Locally: `python .github/scripts/cve_release_notes.py --issue DOCSP-66405 --dry-run` (needs `JIRA_BASE_URL` and `JIRA_API_TOKEN`). Re-runs are idempotent; new CVEs are committed onto an open PR, and a PR closed without merging is left alone. Products marked `manual` in the config (JVM, PHPC, Laravel, Django/PyMongoArrow, Spark) get a Jira comment and a Slack post asking a writer to document them by hand, once per ticket, as do tickets whose release-notes file the script couldn't edit (for example, no section for the version). Before creating a stub section, the script checks open PRs for one that adds the same section label; if one does, it skips the stub and flags the ticket instead. JVM CVEs (`JAVA`, `JAVARS`, which include Kotlin and Scala fixes) stay manual because their admonition belongs in `10gen/docs-shared`, and the workflow's `GITHUB_TOKEN` can't push to another repo; automating them needs a token with push access to docs-shared. Dispatch with `-f jira_comments=false` to open PRs without commenting on the tickets. Tickets with an unpublished CVE get one Jira comment saying the automation is waiting. The script finds its PRs by the `cve-release-notes` label. When the `DRIVERS_DOCS_SLACK_WEBHOOK` secret is set, each new PR, each open PR that gains CVEs, each manual ticket, and each failed run is posted to #drivers-docs.
