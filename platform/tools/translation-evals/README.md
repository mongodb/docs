# translation-evals

Evaluate LLM translations of MongoDB docs by comparing a local LLM translation
against the production (human/vendor, Smartling) translation, on **rendered**
page content.

Design: `docs/superpowers/specs/2026-10-07-translation-evals-design.md`

Improving machine translations for any language, step by step: [docs/prompt-eval-guide](docs/prompt-eval-guide/README.md)

## How it works

For a docs project and a set of target locales, the tool runs seven stages:

```
resolve ─▶ scrape-prod ─▶ translate ─▶ serve ─▶ scrape-local ─▶ dataset ─▶ eval
```

| Stage | What it does |
|---|---|
| `resolve` | Decides what to translate and writes the run manifest. |
| `scrape-prod` | Scrapes production for `en` and each locale. `en` is the eval source; the locale pages are the reference. |
| `translate` | Translates the translatable set locally with Grove. |
| `serve` | Overlays the translated MDX onto `content-mdx/<project>` and serves `docs-site` on `:3000`. |
| `scrape-local` | Scrapes the running local site. |
| `dataset` | Joins source, reference, and local output into Braintrust rows. |
| `eval` | Scores the rows in Braintrust. |

Each stage is an independent subcommand. Stages communicate only through a
per-run directory on disk, so any stage can be re-run on its own.

`docs-site` has no locale routing (production locales are produced by
Smartling's CDN), so the tool **substitutes content**: translated MDX is
overlaid into `content-mdx/<project>/` and the real `docs-site` is served at
production-identical URL paths. A local render then differs from production
only by Smartling's rewriting, which is the comparison the tool wants.
`content-mdx/` is scratch and is never committed.

### Runs

A run is a directory `data/<project>/<runId>/`, where `runId` defaults to
`<date>-<shorthash>`. `resolve` creates the run; every later stage defaults to
the most recent run for the project unless you pass `--run <id>`.

```
data/<project>/<run>/
  manifest.json                  eval pages, locales, translatable set, stage status, translator + usage totals
  prod/<locale>/<slug>.json      scraped production pages (en = source)
  local/<locale>/<slug>.json     scraped local pages (LLM output)
  translated/<locale>/           translated MDX overlay + _references.json
  dataset/rows.json              Braintrust rows
  translate-failures.json        per-file translate failures
  translate-usage.jsonl          one line per translate call: locale, provider, model, usage
```

## Setup

Run these once before the first stage.

1. Use Node 24, the version in `platform/.nvmrc`. Older versions fail with
   `The "paths[0]" argument must be of type string` or
   `bad option: --env-file-if-exists=.env`.

   ```
   cd platform
   nvm use
   ```

2. Install dependencies from `platform/`. This package is a pnpm workspace
   member, so installing from this directory alone is not enough. The install
   may need `NPM_AWS_AUTH` set for the private registry in `platform/.npmrc`.
   See "Getting Started" in `platform/README.md` for how to get a token.

   ```
   pnpm install
   ```

3. Create your environment file from this directory:

   ```
   cp .env.example .env
   ```

   The package scripts load `.env` automatically if it exists. See
   [Configuration](#configuration) for the variables.

4. Generate the MDX content that `resolve` reads. From `platform/`:

   ```
   pnpm convert:rst-to-mdx -- atlas
   ```

   This writes `content-mdx/atlas/` at the repo root. Replace `atlas` with the
   project you are evaluating.

5. Generate the URL prefix map that `resolve` uses to build page URLs. From
   `platform/`:

   ```
   pnpm --filter docs-site build:prefix-map
   ```

6. Install the Chromium build that the scraping stages use. From this
   directory:

   ```
   pnpm exec playwright install chromium
   ```

   Re-run this after the `playwright` version changes. Without it,
   `scrape-prod` fails with `Executable doesn't exist`.

7. Build the packages that `translate` imports. From `platform/`:

   ```
   pnpm --filter translation-mdx-adapter build
   ```

   Without it, `translate` fails with `Failed to resolve entry for package
   "translation-mdx-adapter"`. Turbo does this for you when it runs `test` and
   `typecheck`.

## Configuration

Environment variables are read from `.env` (loaded by the package scripts
through `--env-file-if-exists`), or from your shell. A variable already
exported in your shell takes precedence over `.env`.

| Variable | Required | Default | Purpose |
|---|---|---|---|
| `AI_GATEWAY_API_KEY` | For `translate` and `eval` | — | Shared key for the translator backend and the judge. |
| `GROVE_API_KEY` | No | — | Alternative to `AI_GATEWAY_API_KEY`: selects the legacy Azure Grove gateway. Ignored when `AI_GATEWAY_API_KEY` is set. |
| `TRANSLATOR_MODEL` | No | `gpt-5.5` | Translator model. A `claude-*` value selects the Anthropic Messages path. |
| `TRANSLATOR_BACKEND` | No | — | Explicit translator backend: `openai`, `anthropic`, `aws-translate`, or `stub`. Unset selects the backend from `TRANSLATOR_MODEL`. |
| `JUDGE_MODEL` | For `eval` | — | Judge model. Must differ from the translator model. A `claude-*` value uses the Anthropic Messages path; anything else uses the OpenAI Responses path. |
| `BRAINTRUST_API_KEY` | For `eval` | — | Read by the `braintrust` CLI. |
| `BRAINTRUST_PROJECT` | No | `docs-translations` | Braintrust project name. |
| `EVAL_EXPERIMENT_NAME` | No | derived | Overrides the Braintrust experiment name. When unset the name is `<provider> <model>--<run id>`, e.g. `openai gpt-5.5--2026-10-28-7d42d0`. |
| `TARGET_LOCALES` | No | `pt-br,es,ko-kr,ja-jp,zh-cn` | Comma-separated target locales. |
The glossary lives in `translation-service/src/glossary.json` and is bundled
with the service. This tool has no copy and nothing to configure.

`nonTranslatableTerms` applies to every target locale. The service swaps each
term for a `__PROTn__` placeholder before the model sees it and restores it
verbatim afterward; `terminology_preserved` scores how completely that
protect-and-restore round-trip survived into the scored output (see Scorers
below).

`translatableTerms` maps each English source term to its entries, one per
meaning, each with a definition and the allowed translation per locale. The
service adds the terms found in the text to the model's prompt.

The translator model — and therefore which backend runs — is set with
`TRANSLATOR_MODEL`: a `claude-*` value selects the Anthropic Messages path, and
the model name is forwarded to that backend. Setting `TRANSLATOR_BACKEND`
overrides this: the named backend runs regardless of the model family, and for
`openai`/`anthropic` the `TRANSLATOR_MODEL` value is still forwarded.

The translation service reads the per-family endpoint and timeout overrides
directly, so they are not part of this tool's configuration:
`OPENAI_ENDPOINT` and `OPENAI_TIMEOUT_MS` (default `30000`) for the OpenAI
path, and `ANTHROPIC_ENDPOINT` and `ANTHROPIC_TIMEOUT_MS` (default `120000`)
for the Anthropic path. They apply only once their path is selected.

### Grove settings

`translate` and the `eval` judge call Grove through `translation-service`,
which speaks either the OpenAI Responses API or the Anthropic Messages API
depending on the model. Set these in `.env`:

```
AI_GATEWAY_API_KEY=<your key>
TRANSLATOR_MODEL=<grove model>
JUDGE_MODEL=<a different model>
```

No endpoint is needed: both backends default to the AI Gateway.

- Both backends default to the AI Gateway
  (`ai-gateway.corp.mongodb.com`), so an `AI_GATEWAY_API_KEY` works with no
  endpoint configuration. To use the legacy Azure Grove gateway instead, set
  `GROVE_API_KEY` and leave `AI_GATEWAY_API_KEY` unset: that switches both the
  endpoint and the Anthropic auth header. When both are set, the AI Gateway
  wins. A 401 means the key does not belong to the gateway being called.
- The tool picks the backend from the model name: a `claude-*` model uses the
  Anthropic Messages path, and any other model uses the OpenAI Responses path.
  List the available models with
  `GET https://ai-gateway.corp.mongodb.com/openai/v1/models`.
- `JUDGE_MODEL` is required and must differ from the translator model. Falling
  back to the translator would reintroduce the self-preference bias the
  separate judge exists to avoid.
- The judge picks its wire format from the model name the same way the
  translator does: a `claude-*` judge model uses the Anthropic Messages path,
  and any other model uses the OpenAI Responses path.
- Failed requests are recorded in
  `data/<project>/<runId>/translate-failures.json` with the gateway's error,
  for example `Grove returned HTTP 401`.

### Evaluating with the AWS Translate baseline

Set `TRANSLATOR_BACKEND=aws-translate` to translate with Amazon Translate
instead of an LLM. It is a machine-translation baseline for comparing against
the LLM backends, not a quality target.

```
TRANSLATOR_BACKEND=aws-translate
AWS_PROFILE=<your sso profile>
JUDGE_MODEL=<a gateway model>
AI_GATEWAY_API_KEY=<your key>
```

- The `translate` stage needs AWS credentials but no gateway key: the AWS
  backend reads only `AWS_TRANSLATE_REGION` (falling back to `AWS_REGION`, then
  `us-east-1`), `AWS_TRANSLATE_TIMEOUT_MS`, and `AWS_TRANSLATE_CONCURRENCY`.
  See `translation-service/README.md` for the SSO profile setup.
- The `eval` stage still needs `JUDGE_MODEL` and `AI_GATEWAY_API_KEY`, because
  the judge is an LLM. AWS Translate cannot be a judge.
- AWS Translate has no model, so `meta.model` is `translate-text` and the run
  manifest records `model: null`.
- **Attaching the glossary is opt-in.** Set
  `AWS_TRANSLATE_TERMINOLOGY_NAME=aws-translate-glossary` and run
  `pnpm sync-terminology` in `translation-service` first to create it — the
  eval attaches the terminology, it does not create it. Without the variable
  the baseline runs with **no glossary at all**, while the LLM backends receive
  the full term sheet, so a comparison run without it understates the baseline.
- All five default locales are supported: `pt-br` and `zh-cn` map to AWS `pt`
  and `zh`.
- Run the AWS backend as its own run and compare its Braintrust experiment
  against an LLM run. Each run's manifest and experiment record
  `translator_provider`, so the two are distinguishable.
- `TRANSLATOR_BACKEND=stub` runs the pipeline offline with deterministic
  output. It is a plumbing check, not an eval.

### Scoring the production baseline

Every suite run captures production as its base run: `resolve` and
`scrape-prod` write `data/<project>/<suite-name>/prod/`. The baseline reuses
that capture instead of a translator's output — production is both the
candidate and the expected value — and skips `translate`, `serve`, and
`scrape-local`. Only `reference_similarity` is directly comparable to a
translator run; see Notes.

#### Standard: enable it in the suite

Add the optional setting to the suite YAML:

```yaml
production_baseline: true
```

Then run `pnpm suite --config suites/<config>.yaml`; see [suite](#suite). The
setting defaults to `false`. Every real suite invocation with it enabled runs
production once after the translator iterations, including an identical repeat
invocation. Set it to `false` to disable the baseline.

- Completed translator iterations may skip; the enabled baseline still runs.
- The baseline uses the suite's capture, project, locales, and judge.
- Each invocation creates a fresh `prod-baseline-<run id>` run directory and
  `production--prod-baseline-<run id>` Braintrust experiment.
- `--dry-run` prints `baseline: will run once after iterations (fresh run id)`
  without running the baseline.
- Baseline failure makes the suite exit non-zero. A translator failure does not
  prevent the baseline attempt.
- An incomplete capture fails the baseline rather than silently scoring a
  partial reference.
- A stub suite with the flag enabled still runs a real gateway judge eval; the
  baseline is not an offline stub check.

Expected: one row per page per locale, then a printed Braintrust URL. Generated
baseline run directories can become the flagless `readManifestLatest` choice,
so manual stage examples should keep an explicit `--run`.

#### Manual fallback: score an existing capture outside a suite

Use this three-command procedure when you need to score an existing capture
yourself rather than as part of a suite. Here `--run` is a baseline name you
choose; it is separate from the fresh IDs the suite generates.

Run these from `platform/tools/translation-evals`. The last step needs `.env`
with `AI_GATEWAY_API_KEY`, `JUDGE_MODEL`, and `BRAINTRUST_API_KEY`.

1. **Freeze the capture.** Copy the capture's `manifest.json` and `prod/` into
   a new baseline run. No network. `--project` comes from the suite config's
   `project:` field; `--from` comes from its `name:` field. `--run` is a safe
   name you choose for the new baseline; seed creates it.

   ```
   pnpm reference:seed --project <project> --from <capture-run> --run <baseline-run>
   ```

   Example:

   ```
   pnpm reference:seed --project manual/manual --from manual-providers-2 --run prod-baseline
   ```

2. **Build the rows.** Production becomes both the candidate and the expected
   value. Use the same `--project` and `--run` values from step 1.
   `--candidate production` is a fixed literal, not a value to retrieve.

   ```
   pnpm dataset --project <project> --run <baseline-run> --candidate production
   ```

   Example:

   ```
   pnpm dataset --project manual/manual --run prod-baseline --candidate production
   ```

3. **Score the baseline.** `<judge-model>` comes from the suite config's
   `judge:` field or the experiments you compare against. Use the same
   `--project` and `--run` values again.

   ```
   JUDGE_MODEL=<judge-model> pnpm eval --project <project> --run <baseline-run>
   ```

   Example:

   ```
   JUDGE_MODEL=claude-fable-5-2 pnpm eval --project manual/manual --run prod-baseline
   ```

To find an existing capture for `--from`, list the run directories containing
`prod/`. For the example project:

```
ls -d data/manual/manual/*/prod | awk -F/ '{print $(NF-1)}'
```

- Locales are not a flag in these steps: `dataset --candidate production` and
  `eval` read them from the captured manifest, which holds the suite config's
  `locales:` list. That keeps the baseline on the same population as the
  suite's translator runs.
- To capture without a suite run, choose a new `<capture-run>` name and the
  `<locales>` to capture, then run `pnpm resolve --project <project> --pages
  <pages-file> --locales <locales> --run <capture-run>` and `pnpm scrape-prod
  --project <project> --run <capture-run>`. `<pages-file>` is a path such as
  `pages/manual.txt`. Then do step 1 with that capture in `--from`.

Expected: `seeded data/<project>/<baseline-run> from <capture-run>`, then one
row per page per locale, then a printed Braintrust URL and experiment
`production--<baseline-run>` (unless `EVAL_EXPERIMENT_NAME` is set).

#### Retry and recapture

Rerunning helps transient provider, judge, and network failures. It does not
repair an incomplete capture or refresh production; recapture first for those
cases. `--force` alone does not recapture unchanged inputs.

#### Notes

- The capture is whatever production served when the base run was created. An
  identical suite rerun reuses that fixed reference; running the baseline again
  does not refresh it.
- `reference_similarity` is always 1 (100%) for every scored baseline row:
  the scorer compares production against itself. It is a sanity check, not a
  quality signal.
- **Not every metric is comparable to a translator run.** Baseline rows are one
  whole-page segment each, while a translator row can hold up to ~200 segments,
  so `distortion` has a per-page denominator of 1: one critical distortion
  zeroes a baseline row. Baseline rows score rendered page text without per-file
  include instrumentation, while translator rows carry explicit include
  segments, so glossary and terminology coverage is not identical. Read those
  metrics as directional, not as a ceiling.

### Braintrust credentials

The `braintrust` CLI does not load a plain `.env` on its own. The `eval` stage
passes this process's environment to the CLI, so for `pnpm eval` a variable in
`.env` works. To run the CLI directly, export `BRAINTRUST_API_KEY` or put it in
`.env.braintrust`.

## Commands

Run every command from this directory. The standard way to run an evaluation is
`pnpm suite --config <file>`; the stage commands below run individual stages,
and `resolve` must run first.

### reference:seed

```
pnpm reference:seed --project <project> --from <capture-run> --run <baseline-run>
```

Copies an existing capture into a new production-baseline run. All three flags
are required strings. `--from` selects the existing capture; `--run` is the new
baseline name you choose. This is a copy operation, not a pipeline stage.

### resolve

```
pnpm resolve --project atlas
```

Decides **what to translate**. Makes no network calls, translates nothing, and
changes no content. Reads `content-mdx/<project>/` and writes
`data/<project>/<runId>/manifest.json`, which every later stage reads.

The text a reader sees on a page does not all live in that page's `.mdx` file.
A page pulls in `<Include>` files, which pull in more includes, and references
`_references.json` substitutions. `resolve` follows every include and
substitution transitively from the eval pages to build the **translatable
set** (also called the closure). `translate` then translates exactly that set,
and the scrape stages fetch exactly the eval pages. A 25-page eval set is about
4% of a project's content, so this avoids translating the whole project.

Shared eval page sets are checked in under `pages/`, one file per project.
`pages/manual.txt` covers the unversioned manual (`--project manual/manual`).

Flags:

| Flag | Required | Description |
|---|---|---|
| `--project` | Yes | Path under `content-mdx/` to a directory containing `_site.json`, for example `atlas`. For a versioned docset pass `<project>/<version>`, for example `manual/v8.0`. Passing a versioned project without a version lists the available versions. |
| `--pages <file>` | No | A file with one URL path or MDX path per line. Restricts the eval set to those pages. Errors if an entry matches no page. Defaults to every page in the project. |
| `--locales <list>` | No | Comma-separated locales, for example `es,ja-jp`. Overrides `TARGET_LOCALES`. |
| `--run <id>` | No | Uses this run ID instead of generating a new one. |

Fails with `content-mdx/<project> not found` if you skipped setup step 4, and
with `dir-name-to-prefix.json not found` if you skipped step 5.

### scrape-prod

```
pnpm scrape-prod --project atlas
```

Scrapes production pages into `prod/<locale>/<slug>.json`. Scrapes `en` plus
every manifest locale. `en` is the eval source; each locale is the reference.
Pages returning 403 or 404 are skipped.

Flags:

| Flag | Required | Description |
|---|---|---|
| `--project` | Yes | The project whose run to scrape. |
| `--run <id>` | No | Scrapes this run instead of the most recent one. |
| `--locale <l>` | No | Scrapes only this locale. Defaults to all manifest locales. |

### translate

```
pnpm translate --project atlas
```

Translates the translatable set into `translated/<locale>/` as an MDX overlay,
including the referenced `_references.json` substitutions. A file that fails is
recorded in `translate-failures.json` and the stage continues; the summary
reports how many files translated and how many failed.

Each backend response's `meta.usage` (provider-reported tokens, or characters
for AWS Translate) is appended to `translate-usage.jsonl`, one line per call
with its locale, and the manifest's `translator.usage` records the run's
totals — including how many calls reported usage at all. The stage's log lines
carry per-locale and run-wide token counts.

Flags:

| Flag | Required | Description |
|---|---|---|
| `--project` | Yes | The project whose run to translate. |
| `--run <id>` | No | Translates this run instead of the most recent one. |
| `--locale <l>` | No | Translates only this locale. Defaults to all manifest locales. |

### serve

```
pnpm serve --project atlas --locale es
```

Copies the translated overlay for one locale over `content-mdx/<project>` and
starts `docs-site` at `http://localhost:3000`. The command runs in the
foreground and blocks until you press Ctrl-C, so run `scrape-local` in a second
terminal while it is up.

Flags:

| Flag | Required | Description |
|---|---|---|
| `--project` | Yes | The project to serve. |
| `--locale` | Yes | The locale whose overlay to serve. |
| `--run <id>` | No | Serves this run instead of the most recent one. |
| `--production` | No | Runs an SSG `build` then `start` instead of `next dev`. Higher fidelity, much slower. |

Fails with `No translated overlay for locale <l>` if `translate` has not run
for that locale and run.

### scrape-local

```
pnpm scrape-local --project atlas --locale es
```

Scrapes the running local site into `local/<locale>/<slug>.json`. Uses the same
extractor as `scrape-prod` and the same URL paths, with no locale prefix. Run
`serve` first.

Flags:

| Flag | Required | Description |
|---|---|---|
| `--project` | Yes | The project whose run to scrape. |
| `--run <id>` | No | Scrapes this run instead of the most recent one. |
| `--locale <l>` | No | Scrapes only this locale. Defaults to all manifest locales. |

### dataset

```
pnpm dataset --project atlas
```

Joins the three scrapes into Braintrust rows at
`data/<project>/<runId>/dataset/rows.json`, one row per (page, locale). A page
row carries translatable segments from its own MDX file and all the includes it
reaches, each with its `source` file. Includes are not emitted as separate
nearly-empty rows. The glossary scorer reads all the merged segment pairs; the
page/judge scorers continue to use the rendered page output. Row metadata lists
`included_files`, own/included segment counts and a stable `case_id`;
error/no-content states remain explicit in per-file status and coverage fields.
Needs `scrape-prod` and `scrape-local` to have run.

`Output` and `Expected` are the full rendered page content — the local scrape
and the production reference — not segment-joined text. `included_files` is a
list of `{file, pairCount, status}` objects, one per include the page reaches;
the counts sit next to the row's own `own_segments`, `included_segments`, and
`segmentPairs` totals. One-sided keys contribute `enOnly`/`esOnly` counts, so an
unmatched field remains visible rather than becoming secretly undiagnosed. These
coverage fields are counts and provenance, not another text score.

A run manifest predating pageIncludes must be re-resolved before rebuilding its dataset.
That is a historical migration consequence, not a silent fallback:
a manifest without `pageIncludes` has no include ownership to read, so the
dataset stage fails and names the run instead of scoring pages without their
includes.

#### Row identity

`case_id` is `<project>:page:<slug>:<locale>` — the project, the page kind, the
page's current slug, and the locale. Path separators in a slug become `__`, and
a composable variant's query string is appended after another `__`, so variants
of the same page get distinct identities. `case_id` distinguishes the (page,
locale) rows of one run; no stronger uniqueness is implied.

**A missing source file stops the build and names the file — either language.**
There is no override. A partial run would silently understate every number, and a
missing translation means the model failed on that file: regenerate `content-mdx`,
or re-run the `translate` stage, rather than scoring around it.

Two path conventions meet here: `pages[].mdxPath` is content-mdx-root-relative
(`manual/manual/aggregation.mdx`), while `translatable.pages[]` and the
translated overlay are project-relative (`aggregation.mdx`).

Flags:

| Flag | Required | Description |
|---|---|---|
| `--project` | Yes | The project whose run to build. |
| `--run <id>` | No | Builds this run instead of the most recent one. |

### eval

```
pnpm eval --project atlas
```

Scores the run's dataset in Braintrust. Runs the `braintrust` CLI over
`src/eval/eval.ts`, so the CLI creates the experiment and reports results. Run
`dataset` first; the stage fails if the run has no `dataset/rows.json`.

Each run creates one Braintrust experiment, named after the translator and the
run:

```
<provider> <model>--<run id>
```

For example, `openai gpt-5.5--2026-10-28-7d42d0`. The model is omitted when the
backend has none, so AWS Translate reads `aws-translate--2026-10-28-7d42d0`.
Set `EVAL_EXPERIMENT_NAME` to use a name of your own instead; it is used
verbatim.

The name carries only what you compare on — the provider and model. Locale,
page count, and the judge model are filter dimensions and ride in the experiment
metadata instead, so the name stays short and the alphabetical list groups by
provider.

Flags:

| Flag | Required | Description |
|---|---|---|
| `--project` | Yes | The project whose run to score. |
| `--run <id>` | No | Scores this run instead of the most recent one. |

Scorers:

| Scorer | Kind | Compares |
|---|---|---|
| `glossary_terms_used` | Deterministic | **The headline. Spanish (`es`) only:** its matching rules were built for Spanish, so other locales get `null` with a reason until the rules are reviewed for them. Section by section: if the English contains a glossary translatable term, does that same section's Spanish contain the glossary's allowed option? Literal + plural occurrences. Per-row metadata: `total`, `allOccurrences`, `correct`, `wrong`, `notApplicable`, `byKind`, `wrongByReason`, `identity`, `senseBlindTerms`, `unsheeted`, `unseen`, `inactiveSets`, and a per-term `terms[]`. |
| `terms_exact` | Deterministic | The same check over exact word matches only. Its per-row metadata is `{ of: "glossary_terms_used" }`. |
| `terms_plural` | Deterministic | The same check over plural forms only (`drivers`). Metadata as `terms_exact`. |
| `omission` | LLM judge | Source information missing from the output. 0 when the page has a critical omission (key information a reader needs), otherwise 1. Minor omissions, such as a dropped filler word or redundant clause, are acceptable and only logged. |
| `addition` | LLM judge | Information in the output that is not in the source. Scored like `omission`: 0 for a critical addition, otherwise 1. |
| `contradiction` | LLM judge | The output states the opposite of the source, or something incompatible with it. 0 when the page has any, otherwise 1. |
| `distortion` | LLM judge | The output stays on the same point but shifts its meaning, emphasis or scope. 1 minus the critical distortions per segment, floored at 0. Minor distortions are acceptable and only logged. |
| `faithful` | LLM judge | 0 when the page has any critical issue or any contradiction, otherwise 1. Derived from the issue lists, not judged separately. |
| `fluency` | LLM judge | The output alone, in the target locale, rated 1 to 5 and mapped to 0-100%. |
| `grammatical_agreement` | LLM judge | How well determiners, adjectives, and pronouns agree with their noun within each segment. Reported for `es` and `pt-br` only; `null` (not applicable) for locales without grammatical gender. |
| `terminology_preserved` | Deterministic | Of the glossary's `nonTranslatableTerms` that occur in the English source, the fraction that survive verbatim in the output. With the glossary passed to the translator (the shipped configuration), this confirms the service's placeholder swap-and-restore round-trip, not the model's term choice; without it, it reflects the model's own choice. Scored on word boundaries, so `C` does not match inside `C++`. `null` when the source holds none of them. Per-row metadata: `denominator`, `numerator`, `missing`. |
| `reference_similarity` | Deterministic | Character-bigram F1 against the production translation. A calibration signal, not a pass/fail. |
| `language_integrity` | Deterministic | Fraction of page segments detected in the target locale. Flags untranslated (English) spans and wrong-language spans (for example Portuguese in a Spanish page). Code, URLs, numerals, and configured terms are excluded. |
| `pt_review` | LLM judge | **pt-br page rows only.** The judge reads the English and Portuguese pages 3 times and lists Portuguese grammar errors; a finding counts when at least 2 attempts agree. Score: 1 minus flagged errors per 1,000 prose characters ÷ 4, floored at 0. Compare runs on the counts, not this score. Score metadata: `findings`, `prose_chars`, `flagged_errors`, `flagged_errors_per_1000_chars`, `counts` (per error type). |
| `pt_missing_article_or_noun`, `pt_english_word_order`, `pt_operator_as_verb`, `pt_over_application` | LLM judge | The same review, one column per error group, scored like `pt_review`. Missing articles and missing type nouns ("o estágio `$match`") share one column. |

Each pt-br page row also carries the review in its metadata, so it can be filtered and added up across a run: `pt_flagged_errors`, `pt_flagged_errors_per_1000_chars`, `pt_summary` (for example "3 flagged errors, 1.50 per 1,000 chars: 2 article/noun, 1 word order") and `pt_findings` (one line per error: line, type, quote and suggested fix). Inconsistent form of address is listed in `pt_findings` with "(not counted)" and left out of the counts.

`terminology_preserved` cannot judge translation quality: in an enforced run it
cannot score a term low unless the placeholder plumbing fails, and a list that
contains terms production actually translates (for example `Compatibility` or
`data center`) forces English the score does not see.

The judge scores each page in one call, against the English source and the
production reference. It lists every meaning issue it finds, each with a type
(omission, addition, contradiction or distortion), a severity (critical or
minor) and a quote, and rates `fluency` and `grammatical_agreement`. The
factuality scores are computed from the issue list. The prompt
(`src/eval/judge/prompt.ts`) defines critical and minor: critical means a reader
relying on the output could do the wrong thing or reach a wrong conclusion, and
minor means a reader would not be misled. A response with no issue list is
rejected instead of scored. Each factuality score's metadata in Braintrust lists
its issues with severity and quote. There are no separate include rows to
judge: an include is evaluated as part of the page that inlines it. The
`distortion` denominator is the page's own segment count (`own_segments`), so
included segments cannot dilute it. Experiment metadata records
`covered_includes` (distinct includes reached across the rows) and
`include_coverage`, which states that include segments are scored inside their
pages — it is provenance, not a score. It also records `judge_usage`: the
token totals the judge provider reported across the experiment's calls, plus
how many calls reported usage at all.

A scrape that returns an empty page (for example an error page from the local
site) is not recorded: the scrape stage warns and skips it, and the dataset
stage then fails on the missing scrape instead of scoring a blank. The scorers
still return `null` with the reason `local scrape was empty` for a blank
`local_text`, which only a dataset built before that guard can produce.

#### language_integrity

`language_integrity` segments the rendered page and runs language
identification per segment with the candidate set constrained to every
locale the tool knows (the five target locales plus English), regardless of
`TARGET_LOCALES`. It is deterministic and offline. Segments the detector
cannot decide are not counted. Note that the pipeline's known residual
English leakage (untranslated `<Reference value>` and rich-substitution
`nodes`; see the design doc §8) surfaces here and is an adapter gap, not
necessarily a translator defect. The scorer flags the source language
(English) and the other target locales. A language outside that set is
forced to the nearest candidate, so it may be mislabelled or missed;
constraining the candidates is what makes the closely related
Spanish/Portuguese case reliable.

### suite

```
pnpm suite --config suites/manual.yaml
```

Runs a whole evaluation batch: it expands the config into one iteration per
(translator, repeat), then for each iteration runs the full stage pipeline —
`translate` through `eval` — against a fresh run seeded from the base run. The
`resolve` and `scrape-prod` stages run once for the whole batch, so every
iteration shares one production scrape. With `production_baseline: true`, the
suite then scores production once after the translator iterations. The run
prints the production-scrape yield (pages x locales present under `prod/`)
after the base run and in the final summary, and marks it `DEGRADED` when
`scrape-prod` skipped any page.

### Reading the glossary score

**One formula: right ÷ everything found.** There is no ignore list. Every
occurrence the scorer finds is either right or wrong, so nothing can be moved out
of the calculation to flatter the number. An earlier version had a set-aside
category, and it let three bad glossary entries go unnoticed for four days.

The three glossary columns come from **one pass** over the rows:
`glossary_terms_used` is the headline (exact + plural); `terms_exact` and
`terms_plural` split the same tally by kind. `null` means that population was
empty for that row.

Verb-form occurrences (`removed` for *remove*) are counted in `allOccurrences` and
`byKind.verbForm` but held out of the headline — the population is a handful of
occurrences, too small to carry a score column of its own.

Wrong answers carry a **reason**, so the number explains itself:

| Reason | Means |
|---|---|
| `no allowed option` | the translator used a different word |
| `glossary option is known-bad data` | the glossary entry itself is wrong (`write`→*guardar*) |
| `inside product/code name` | the term is part of a name (`db.collection.find`) |
| `known drift word used` | a specific wrong word for a known term |
| `hand-flagged phrase` | an English phrase, not the term (*For instance*) |
| `verbal use of the term` | the term used as a verb |
| `stem extension, may be a conjugation` | **a judgement call** — the Spanish word extends the option's stem. Text matching cannot tell a derived noun (*documentación* for *documento*) from an inflection (*procesan* for *procesar*), so these are labelled rather than hidden. |

`terms[]` carries the per-term tally and up to 12 evidence entries. `identity`
reports terms whose Spanish option is the same word as the English — for those,
"correct" only means "kept the English word". `senseBlindTerms` lists terms with
more than one glossary entry, where either option credits either sense.

**Two aggregations, not one.** Braintrust averages per-row scores, so a
1-occurrence row moves it as much as a 500-occurrence row; the occurrence-weighted
number counts every mention. The per-row score is the occurrence-weighted one, and
the counts behind it ride along in the row metadata, so the two can be reconciled
rather than disagreeing silently.

`unsheeted` and `unseen` should both be `0`; non-zero means the scorer and the
term sheet have drifted apart.

**Known data problems, deliberately left visible.** Three bad glossary entries
(`write`, `mode`, `batch`), the name-like terms that should be non-translatable,
and the terms that keep the English word by choice all surface as wrongs. That is
intended — they are separate tickets, and hiding them is what the ignore list used
to do.

Every stage of an iteration runs with that iteration's `TRANSLATOR_BACKEND`,
`TRANSLATOR_MODEL`, and `TARGET_LOCALES`, and the batch `judge` as
`JUDGE_MODEL`, so each Braintrust experiment is named after the translator that
produced it. `EVAL_EXPERIMENT_NAME` is ignored, because it would give every
iteration the same label. The state file records each iteration's experiment
name, and the summary lists it.

Every real suite invocation generates one `suite_run_id`, added to each
iteration's Braintrust experiment as `metadata.suite_run_id`. Filter on
`metadata.suite_run_id = "<id>"` to get every experiment from that invocation.
The id is also on the `[suite] begin` log line. A resumed invocation generates
a new id and only retries unfinished work; dry runs and evals run outside a
suite add no such field.

`content-mdx/<project>` is snapshotted once per batch and restored before every
`translate` and `serve`, and again when the batch ends or is interrupted, so
each iteration starts from the English source and the tree is left clean.
Before it starts and before each iteration and `serve`, the run checks that
`localhost:3000` is free and fails with an error if it is not. A copy of the
config is kept at `data/<project>/<name>/suite/config.yaml`.

The batch is described in a YAML config file. Fields:

| Field | Type | Description |
|---|---|---|
| `name` | string | Batch name: letters, digits, `.`, `_`, and `-`. State lives under `data/<project>/<name>/suite/`. |
| `project` | string | Path under `content-mdx/`, as for `resolve`. |
| `pages` | string | Path to the eval page list, as for `resolve --pages`. |
| `locales` | list of strings | Target locales for every iteration. |
| `judge` | string | Judge model. The batch passes it to the `eval` stage as `JUDGE_MODEL`, overriding any `JUDGE_MODEL` in `.env`, so you do not need to set both. Fixed for the whole batch, so scores are comparable across translators. |
| `repeats` | integer >= 1 | How many times to repeat each translator. |
| `translators` | list of mappings | Each has `backend` (`openai`, `anthropic`, `aws-translate`, or `stub`) and an optional `model`. Duplicates are rejected. A `model` equal to `judge` prints a warning. |
| `production_baseline` | boolean | Optional; default `false`. When true, scores production once after translator iterations on every real suite invocation. |

The judge is fixed per batch while the translator sweeps: the config expands to
`translators x repeats` iterations, each scored against the same judge.

A failed iteration is recorded in the batch state and the batch moves on to the
next one. Re-running the same config resumes: completed and partial iterations
are skipped, failed and interrupted ones are re-attempted automatically, and an
enabled production baseline runs again. Stale iterations (the project, pages
file, locales, or judge changed) fail
the run unless you pass `--force`. Changing a translator does not make an
iteration stale; it creates a new iteration. When the project, pages file, or
locales changed, `--force` also re-runs `resolve` and `scrape-prod` so the new
iterations are seeded from a matching base run.

Ctrl-C (or `SIGTERM`) stops the running stage, marks the current iteration
`failed`, restores `content-mdx/<project>`, and exits non-zero. The command
exits non-zero when any iteration in the batch ended `failed`, none succeeded,
or an enabled production baseline failed — even when every iteration succeeded.
It exits zero otherwise.

Flags:

| Flag | Required | Description |
|---|---|---|
| `--config <file>` | Yes | Path to the batch config YAML. |
| `--force` | No | Re-runs every iteration, not just stale ones, bypassing the stale-iteration error. Re-runs `resolve` and `scrape-prod` when the project, pages file, or locales changed. |
| `--dry-run` | No | Prints what a run would do and exits without running anything: whether the base run would run, one line per iteration marked `run` (with its translator environment), `skip`, or `stale`, and the baseline-intent line when `production_baseline` is enabled. |

Example config:

```yaml
name: manual-sweep
project: manual/manual
pages: pages/manual.txt
locales: [es, ja-jp]
judge: claude-opus-5-5
repeats: 2
translators:
  - backend: openai
    model: gpt-5.5
  - backend: anthropic
    model: claude-sonnet-4-5
  - backend: aws-translate
# Optional: score production once after every real suite invocation.
# production_baseline: true
```

This runs six iterations: each of the three translators twice.

## End-to-end example

Evaluate the unversioned manual in Spanish:

```
pnpm resolve      --project manual/manual --pages pages/manual.txt --locales es --run manual-eval
pnpm scrape-prod  --project manual/manual --run manual-eval
pnpm translate    --project manual/manual --run manual-eval
pnpm serve        --project manual/manual --locale es --run manual-eval   # terminal 1, leave running
pnpm scrape-local --project manual/manual --locale es --run manual-eval   # terminal 2
pnpm dataset      --project manual/manual --run manual-eval
pnpm eval         --project manual/manual --run manual-eval
```

The explicit `--run` keeps every stage on the same run. Without it, later
stages choose the most recent run, which can be a generated production-baseline
run rather than the translator run you intended.

## Related packages

`translate` and the `eval` judge use two sibling packages:

- `platform/tools/translation-service/`: the translation service and its
  OpenAI and Anthropic backends. A private pnpm workspace package.
- `platform/tools/translation-mdx-adapter/`: flattens MDX into the strings the
  service translates and reapplies them afterward.

## Development

```
pnpm test        # vitest
pnpm typecheck   # tsc --noEmit
```
