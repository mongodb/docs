# Locale site runbook

Stand up a translated docs site for one project in one locale (for example `atlas`, `landing` or `voyageai` in `es`).

Pipeline: `docs-mdx-en-us` → `mdx-locale-sync.yml` translates → `10gen/docs-mdx-<LOCALE>` → Netlify build fetches it → site.

## Values you need

| Name | Example | Notes |
|---|---|---|
| `PROJECT` | `voyageai` | Directory name under `content-mdx/` in `10gen/docs-mdx-en-us`. This is not always the docset name in the versioning catalog (see below). |
| `LOCALE` | `es` | One of `es`, `zh-cn`, `ko-kr`, `pt-br`, `ja-jp` |
| Repo | `10gen/docs-mdx-<LOCALE>` | The name must match this convention exactly. The workflow and the Netlify build both derive it from `LOCALE`. |

### Project reference

| `PROJECT` | Site root | Notes |
|---|---|---|
| `voyageai` | `/<LOCALE>/docs/voyageai/` | |
| `atlas` | `/<LOCALE>/docs/atlas/` | Catalog name is `cloud-docs` |
| `landing` | `/<LOCALE>/docs/` | Serves the `/docs` root. In b2k it is the default target for any `/docs` path no other project claims. |
| `manual` | `/<LOCALE>/docs/<version>/` | Catalog name is `docs`. Shares the `/docs` root with landing, so the version segment is what separates pages. Has many versions, so translating all of `manual` is large. Pick the versions you need. |

Use the `PROJECT` value for the workflow's content path, `DOCS_PROJECT` and `FORCE_REBUILD_PATHS`. For one manual version use `manual/<version>` (for example `manual/v8.0`) in all three.

## Prerequisites

- #25730 (`DOCS_LOCALE` build mode) is merged to `main`.
- `PROJECT` exists under `content-mdx/` in `10gen/docs-mdx-en-us` (browse the repo on GitHub to check). If not, run **Sync MDX to docs-mdx-en-us** first: Actions → that workflow → Run workflow, branch `main`, set `paths` to the project.

## 1. Create the locale repo (MANA)

Submit a MANA request for a private repo named `10gen/docs-mdx-<LOCALE>`, default branch `main`. Skip this if the repo already exists for another project in the same locale.

The `mongodb-server-docs-sync-bot` GitHub App must be installed on the repo, or the sync workflow fails when it mints its token. The `DOCS_MDX_REPO_TOKEN` in 1Password must also be able to read the repo. If it can't, ask the token's owner to add it.

Check: the repo opens at `https://github.com/10gen/docs-mdx-<LOCALE>`.

## 2. Translate

In GitHub: **Actions** → **Sync MDX to a locale repo** → **Run workflow**.

| Field | Value |
|---|---|
| Branch | `main` (any other branch fails at setup) |
| Target locale | `<LOCALE>` |
| Content path under content-mdx/ | `<PROJECT>` |
| mode | `full` |
| Translate but write nothing | unchecked (a dry run still translates, so it costs the same as a real run) |

Wait for the run to finish. The job summary and log show `translated / copied / removed / failed`. Any failed file fails the run. Re-run with `mode` = `incremental` to retry only the failures.

Later runs use `incremental`, which translates only files whose source changed.

Check: `10gen/docs-mdx-<LOCALE>` has `content-mdx/<PROJECT>/` and `translation-manifest.json` on `main`.

## 3. Create the Netlify site

In the Netlify dashboard:

Use the existing Spanish voyageai site (`voyageai-docs-es`) as the reference for every setting below:

- [Environment variables](https://app.netlify.com/projects/voyageai-docs-es/configuration/env)
- [Developer settings](https://app.netlify.com/projects/voyageai-docs-es/configuration/developer-settings)

1. Add a site from `10gen/docs-mongodb-internal`, production branch `main`. Match the build settings on the Developer settings page (the build command comes from `platform/docs-site/netlify.toml`).
2. Set these environment variables, and no others:

| Variable | Value |
|---|---|
| `DOCS_PROJECT` | `<PROJECT>` |
| `FORCE_REBUILD_PATHS` | `<PROJECT>` |
| `DOCS_LOCALE` | `<LOCALE>` |
| `DOCS_MDX_REPO_TOKEN` | In 1Password under "Netlify: DOCS_MDX_REPO_TOKEN" |

Do not set `ENV` or `NEXT_PUBLIC_ALLOW_INDEXING`. `netlify.toml` overrides them for every site. Locale builds skip persistence, search manifests, `llms.txt` and indexing in code.

## 4. Build and verify

A sync does not rebuild the site. Trigger a deploy from the Netlify dashboard (**Deploys** → **Trigger deploy** → **Deploy site**) after the first sync and after every later sync.

1. Trigger the deploy.
2. In the build log, confirm the extension names `10gen/docs-mdx-<LOCALE>` with a non-zero file count.
3. Open the deploy and confirm:
   - Pages load under the site root from the project reference table and are translated.
   - `_next` assets load from the same prefix.
   - The page has a `noindex` robots tag.

## Troubleshooting

| Symptom | Cause |
|---|---|
| Workflow job fails with 0 steps | Run from a branch other than `main` |
| `BACKEND_TIMEOUT` on large pages | Client timeout. The workflow sets `OPENAI_TIMEOUT_MS` to 180000. Re-run `incremental`. |
| Netlify build fails fetching content | `DOCS_MDX_REPO_TOKEN` missing, expired, or not scoped to the locale repo |
| Site shows English content | `DOCS_LOCALE` not set, or set to `en-us` |
| Sync succeeds but site is stale | Site was not redeployed after the sync |
