# translation-bump-sync

Pre-translates the Bump API reference (`/docs/api/...`) so b2k can serve
translated pages from a store without translating at request time (DOP-7589).

For one Bump doc it fetches the English page, every lazy-loaded fragment the
page lists (`<turbo-frame src>`), and optionally each fragment's deep-link
page. Each is split into text units, the units the translation memory has not
seen are sent to the [translation service](../translation-service), and the
page is rebuilt and written to the store.

Splitting a page into units and the translation memory are generic and live
in [translation-html-adapter](../translation-html-adapter). This package adds
what is specific to Bump: which elements are API identifiers (`src/bump.ts`),
the locale links (`src/fixups.ts`), the crawl and the store.

```sh
# Trial run with the stub backend (no provider calls): 25 fragments, 3 deep links
pnpm sync --doc /docs/api/doc/atlas-admin-api-v2 --locale es --out ./out --limit 25 --full-pages 3

# Everything, with a real backend
pnpm sync --doc /docs/api/doc/atlas-admin-api-v2 --locale es --out ./out --full-pages all --backend openai
```

| Flag | Default | Purpose |
| --- | --- | --- |
| `--doc` | required | English path of the Bump doc. |
| `--locale` | required | `es`, `pt-br`, `zh-cn`, `ko-kr` or `ja-jp`. Repeatable. |
| `--out` | required | Where the store lives: a directory, or `s3://bucket/prefix`. |
| `--origin` | `https://www.mongodb.com` | Where the English pages are fetched from. |
| `--backend` | `stub` | `stub`, `openai`, `anthropic` or `aws-translate`. The LLM backends read `AI_GATEWAY_API_KEY`. |
| `--model` | backend default | Model override for an LLM backend. |
| `--full-pages` | `0` | Deep-link pages to build: a number, or `all`. |
| `--limit` | none | Most fragments to process. |
| `--concurrency` | `6` | Pages in flight at once. Each page also runs up to 3 backend calls at once. |
| `--english-cache` | none | Directory that keeps every English page fetched. Later runs read from it before fetching. |
| `--offline` | off | With `--english-cache`: use only cached pages and never fetch. |

## How cost is kept down

- **Units, not pages.** A unit is one run of text between block-level
  elements, with inline markup replaced by tokens. Two sentences that differ
  only in markup (ids, classes, link targets) are the same unit.
- **Translation memory.** `memory/<locale>.json` maps a hash of the locale and
  unit text to its translation. A unit is sent to the backend once per locale,
  however many pages contain it and however often the job runs.
- **Unchanged pages are skipped.** `manifest/<locale>.json` records a hash of the
  English HTML each stored page was built from. Bump's `cache_key` parameter is
  left out of the hash, because it changes on every publish.
- **Only text is sent.** Markup, code, Bump's API identifiers and the shared
  nav and footer never reach the backend.

A unit whose translation fails, or comes back without its markup tokens, is
sent once more. If it fails again it is left in English on the page and is not
stored, and the page is not marked current, so the next run tries it again.
The run prints the first error of each kind and a count per error code.
A page where every unit fails (a backend outage, say) is not written at all and
counts as a failed page, so the run exits non-zero instead of storing English
under the locale. The store is never pruned: a page removed from Bump stays
until it is deleted by hand.

Pages translated at the same time share their in-flight units, so text two
pages both need is sent once. The memory and manifest are saved every 20
pages, so an interrupted run keeps what it has paid for.

## Store layout

The store is a directory or an S3 bucket (`--out s3://bucket/prefix`); the
layout is the same. For S3, credentials and region come from the AWS SDK's
default chain, and the role needs `s3:GetObject` and `s3:PutObject` on the
prefix, and `s3:ListBucket` on the bucket. Without `s3:ListBucket`, S3
answers a missing key with `AccessDenied` instead of `NotFound`, so a first
run against an empty prefix would stop. A missing object reads as an empty store; any other S3 error stops the
run, so a bucket the job cannot read is never mistaken for an empty one and
retranslated. Only one job may write a given locale to a prefix at a time: that
locale's manifest and memory are whole files, and the last writer wins.
Jobs for different locales do not overlap.

```
<out>/manifest/<locale>.json
<out>/memory/<locale>.json
<out>/<locale>/docs/api/doc/<doc>.page.html
<out>/<locale>/docs/api/doc/<doc>/operation/<operation>.partial.html   # lazy fragment
<out>/<locale>/docs/api/doc/<doc>/operation/<operation>.page.html      # deep link
```

One URL serves two documents (the full page, or the fragment when requested
with `partial=true`), so each has its own object. b2k derives the object name
from the request: locale, English path, and whether `partial=true` is set.

## Preview

```sh
pnpm preview --out ./out      # http://localhost:4100/es/docs/api/doc/atlas-admin-api-v2
pnpm preview --out s3://bucket/prefix   # the same, reading the pages from S3
```

Stands in for b2k: serves a stored page when there is one and passes every
other request (untranslated pages, assets) through to the origin.

## Not done yet

- Translatable attributes (`title`, `alt`, `aria-label`, meta descriptions).
- A workflow that runs the job after a Bump publish.
- The b2k side that reads the store.
