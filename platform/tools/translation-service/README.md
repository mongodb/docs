# Translation Service

In-house translation service for Docs Platform UI strings

Related packages in `platform/tools/`:

- `translation-mdx-adapter/` flattens MDX documents into the `{ key: string }`
  payload this service accepts.
- `translation-evals/` evaluates LLM translations against production
  translations. Its planned `translate` stage will call this service.

## What it does

`translate()` accepts a JSON object of source content to translate, shaped
according to its `content_type`. Only one `content_type` is supported
today, `platform_strings`, whose payload is a flat `{ key: string }` map.
For `platform_strings`, `translate()` protects non-translatable terms
(product names such as `MongoDB`, `Atlas`, `Compass`) with `__PROTn__`
placeholder tokens (`__PROT1__`, `__PROT2__`, … — 1-indexed, no literal
braces), sends the protected text to a pluggable `TranslationBackend`,
validates the output per key, restores the protected terms, and returns a
flat JSON object keyed exactly like the input. Individual keys can fail
without failing the batch: failed keys are `null` in `translations`,
explained in `errors`, and flagged via `meta.partial_failure`.

## Provider usage reporting

`meta.usage` carries what the provider billed for the request, summed across
its batches (see [Pipeline](#pipeline)), so callers can
track spend without extra API traffic. The LLM backends report the token
counts from the provider's `usage` block — `input`, `output`, and
`cache_read`/`cache_write` when the provider reports prompt caching — plus
`attempts` when a call was retried (2 after one retry), since a timed-out
attempt may have billed the provider even though the reported counts cover
only the successful attempt. `StubBackend` reports rough token estimates (~4 chars/token). When a
backend cannot report usage it leaves `meta.usage` absent rather than
guessing.

## Pricing

`src/pricing.ts` converts usage to dollars. The rates live in a versioned
card, `src/pricing.json` (`perMillion` dollars per million tokens,
per provider per model), and every computed cost records the
card version that produced it. `costOfUsage(card, provider, model, usage)`
prices one call; `resolveRates` matches a model exactly or after stripping
a trailing `-YYYYMMDD` or `-YYYY-MM-DD` date suffix
(`claude-sonnet-5-5-20260101` resolves to the `claude-sonnet-5-5` entry).
`usage.input` is the non-cached input: the usage parsers subtract cached
and cache-write tokens for OpenAI, which counts them inside `input_tokens`
(Anthropic already excludes them), and `costOfUsage` bills cache reads at
`cache_read` and cache writes at `cache_write`, each instead of the `input`
rate. OpenAI usage saved before 2026-12-30 did not subtract cached tokens from
`input`, so it is not comparable with newer entries. Retries
(`attempts`) are not priced: most failed attempts are not billed. A model the card
does not list returns `{ ok: false, failure: { kind: "unpriced" } }` —
never zero dollars, so "not known" cannot read as free.

The shipped rates are copied from the AI Gateway model dashboard. The
dashboard may show list price rather than the gateway's actual chargeback
(internal cost allocation), and the legacy Grove gateway's rates are not
covered, so treat dollar figures as estimates until the gateway owners
confirm. To change a rate, update `src/pricing.json` in place and bump its
`version` date.

`estimateBatch(batch, options)` (`src/estimate.ts`) prices a request
*before* sending it: input tokens are estimated from the exact request
body the backend would POST (system prompt, user prompt with the batch
JSON, response schema) at ~4 chars/token, and output tokens from an
input:output ratio you supply from measured usage (`outputRatio`,
default 1) capped at `maxOutputTokens` when known. No network or
credentials are needed. It prices one backend call; `translate()` splits
a request into batches of `MAX_BATCH_CHARS` and resends the system prompt
with each, so for a large page split with `splitIntoBatches` first and
sum the per-batch estimates.

## A note on `content_type`

`content_type` is no longer load-bearing. The original design had the
service itself learn additional payload shapes — Markdown/MDX, nested
objects — and branch on `content_type` to handle each.

That is not the direction taken. MDX is handled outside the service by
`platform/tools/translation-mdx-adapter/`, which flattens a document into
the same flat `{ key: string }` payload this service already accepts, and
reapplies the translated strings to the original document afterwards. The
service therefore stays format-agnostic: it only ever sees flat strings and
never needs to understand markup.

The field is kept because it costs nothing and preserves the option — it is
validated, defaulted, and echoed back in `meta.content_type`, so a payload
shape that genuinely cannot be flattened could still be added later without
a breaking change to the request contract. Until that happens,
`platform_strings` is the only accepted value and there is no reason for a
caller to set it explicitly.

## Usage

```ts
import { translate, StubBackend } from "./src/index.js";

const response = await translate(
  {
    source_locale: "en-us",
    target_locale: "pt-br",
    payload: {
      "actions.ask_mongodb_ai": "Ask MongoDB AI",
      "actions.copy_page": "Copy page",
    },
  },
  { backend: new StubBackend() },
);

// response.source_locale — echoed from the request
// response.target_locale — echoed from the request
// response.translations  — Record<string, string | null>, keys preserved
// response.errors        — per-key { code, message } for failed keys
// response.meta          — provider, model, content_type, partial_failure, request_id, usage
```

`content_type` is optional and defaults to `platform_strings`.

The service applies its glossary (`src/glossary.json`) on its own: it keeps the
glossary's non-translatable words in English, and adds the translatable terms
found in the text, with their allowed options, to the model's prompt.
`non_translatable_terms` is optional and adds extra words to protect. Pass
`glossary` in the options to use a different glossary.

A request may also carry `backend_preferences: { provider, model }`, both
defaulting to `"auto"`. Preferences are validated and passed through to the backend on
the batch request, but no backend reads them yet — routing is currently
decided by whichever backend you hand to `translate()`. `meta.provider` and
`meta.model` report what the backend actually used, not what was requested.

Invalid requests (bad locale tag, unsupported `content_type`, non-string
payload values) throw `RequestValidationError`, which carries every
`ValidationIssue` found.

`src/index.ts` re-exports every module, so pipeline internals
(`validateRequest`, `normalize`, `protectSegments`, `validateOutput`,
`buildResponse`), the protection helpers, the `OpenAiBackend`,
and `AnthropicBackend` classes and their helpers, the
prompt builders (`buildLanguageRules`, `buildUserPrompt`, `GLOSSARY_RULES`),
the per-language rules (`locale-prompts.ts`), and all wire types
are importable. Only `translate()`, the backends, and the error classes are
intended as the stable surface; treat the rest as internal.

## Pipeline

`translate()` → Request Validator (`validation.ts`) → JSON Normalizer
(`normalize.ts`) → Protection Layer (`protect-segments.ts`, built on
`protection-helpers.ts`) → `TranslationBackend.translateBatch()` → Output
Validator (`validate-output.ts`) → Response Builder (`build-response.ts`).

A request whose segments exceed `MAX_BATCH_CHARS` (16K characters, keys
plus protected text) goes to the backend as several batches, in key order,
up to `MAX_PARALLEL_BATCHES` (4) at a time; pass `maxBatchChars` to
`translate()` to change the limit. An LLM returns a whole batch in one
response, so this keeps a long MDX page inside the request timeout and
output-token cap. Each batch gets the glossary terms its own segments
contain, a backend throw fails only that batch's keys, and `meta.usage` is
the sum across batches.

![Translation service pipeline flow](./docs/translate-service-flow.png)

## Backends

The service is provider- and LLM-agnostic: implement the
`TranslationBackend` interface (`src/types.ts`) and pass it to
`translate()`. `StubBackend` (`src/backends/stub-backend.ts`) is a
deterministic development stand-in that prefixes the target locale and
supports fault injection (`errorFor`, `omitKeys`, `corruptTokensFor`) for testing failure paths.

`OpenAiBackend` (`src/backends/llm/openai/backend.ts`) calls the AI Gateway's OpenAI Responses API (`gpt-5.5`) and
implements the same `TranslationBackend` seam. Create one from the
environment with `createOpenAiBackend()`, which reads `AI_GATEWAY_API_KEY`
(required) and the optional `OPENAI_ENDPOINT`, `OPENAI_MODEL`, and
`OPENAI_TIMEOUT_MS` overrides:

```ts
import { translate, createOpenAiBackend } from "./src/index.js";

const response = await translate(request, { backend: createOpenAiBackend() });
```

The key selects the gateway. Both backends default to the AI Gateway and
read `AI_GATEWAY_API_KEY`. Set `GROVE_API_KEY` instead — with
`AI_GATEWAY_API_KEY` unset — to use the legacy Azure Grove gateway, which
environments that cannot reach the corp-only AI Gateway need. When both are
set, the AI Gateway wins, so an environment holding the current key never
switches silently. A key issued for one gateway is rejected by the other
with HTTP 401, which looks like an auth bug rather than a misconfiguration.
`OPENAI_ENDPOINT` / `ANTHROPIC_ENDPOINT` still override the endpoint, and
take precedence over whichever gateway's default is in play.

Whole-request failures (HTTP error, timeout, unparseable or mis-shaped
output) throw `BackendError`; the pipeline degrades them to per-key
errors so the response shape stays stable. A key the model returns more
than once does not fail the request: the copies may differ, so the key is
left out and fails alone with `MISSING_RESULT`, and a `translation
provider duplicate key` line is logged. The transport first
retries a request that failed with a network error, HTTP 408, 429 or 5xx,
or a timeout: up to 4 attempts in all, waiting about 2 s, 4 s, then 8 s
between them, and logging a `translation provider retry` line for each.
The first failure always gets a retry. A later one does only while the
failed attempts have used less than the configured timeout between them,
so a slow failure (a timeout, or a gateway 504 that arrives just before
it) gets one retry and a call takes at most about twice its configured
timeout. The same batch may reach the provider more than once. Other
statuses (400, 401, ...) are not retried.

`AnthropicBackend` (`src/backends/llm/anthropic/backend.ts`) calls the AI
Gateway's Anthropic Messages API (`claude-sonnet-5-5`) and implements the
same `TranslationBackend` seam. Create one from the environment with
`createAnthropicBackend()`, which reads the shared `AI_GATEWAY_API_KEY`
(required) and the optional `ANTHROPIC_ENDPOINT`, `ANTHROPIC_MODEL`,
`ANTHROPIC_TIMEOUT_MS`, and `ANTHROPIC_MAX_TOKENS` overrides:

```ts
import { translate, createAnthropicBackend } from "./src/index.js";

const response = await translate(request, { backend: createAnthropicBackend() });
```

It differs from `OpenAiBackend` in the wire format: it sends an
`anthropic-version: 2023-06-01` header, because the Messages API is
versioned, and it authenticates with `x-api-key` on the AI Gateway or
`api-key` on the legacy gateway (the OpenAI backend sends `api-key` on
both). The request body carries a required `max_tokens` and asks for
structured output through `output_config`.

The Anthropic backend requests structured output via
`output_config.format`. Current Claude models support this; if you select
an older model and a request fails with HTTP 400, check that the model
supports structured outputs.

### Choosing a backend

To let configuration pick the provider instead of importing a specific
factory, use the registry (`src/backends/registry.ts`).
`createBackend(name)` takes a `BackendName` enum member
(`BackendName.OpenAI`, `BackendName.Anthropic`, `BackendName.Stub`).
When the name comes from untyped input such as a CLI flag, check it with
`isBackendName()` first; `BACKEND_NAMES` lists the valid string values
(`openai`, `anthropic`, `stub`) for error messages. The
OpenAI and Anthropic backends read the shared `AI_GATEWAY_API_KEY`, or
`GROVE_API_KEY` for the legacy gateway, plus the optional `OPENAI_*` and
`ANTHROPIC_*` endpoint, model, timeout, and `ANTHROPIC_MAX_TOKENS`
overrides.
Each backend's `name` always matches its enum value, so `meta.provider`
reports what the caller selected.

```ts
import { translate, createBackend, BackendName } from "./src/index.js";

const response = await translate(request, {
  backend: createBackend(BackendName.Anthropic),
});
```

To add a provider, implement `TranslationBackend`, add a `BackendName`
member, and register a factory for it in `registry.ts`.

## Development

This is a private `platform/` pnpm workspace package. It is not published.
Install dependencies once from `platform/`, then run scripts from
`platform/tools/translation-service/`:

```sh
pnpm install       # from platform/
pnpm test          # jest
pnpm test:watch
pnpm typecheck     # tsc --noEmit (src + tests)
pnpm build         # emits dist/ from src only
```

## Live end-to-end test

The jest suite is hermetic (it injects fake backends and never hits the
network). To exercise a real backend, use the e2e script.
It is intentionally kept out of jest so CI stays offline.

```sh
cp .env.example .env              # then edit .env and set AI_GATEWAY_API_KEY
pnpm e2e                          # builds dist/, loads .env, calls OpenAI for real
pnpm e2e --backend anthropic      # calls the Anthropic Messages path for real
pnpm e2e --backend stub           # offline check of the script and pipeline
```

Without `--backend`, the script uses `openai`.

`pnpm e2e` runs `scripts/e2e-translate.mjs`, which translates a few
sample strings (with a protected product name), prints the response and
latency, and asserts the invariants that matter: keys preserved, no
partial failures, protected terms intact, and no leaked `__PROTn__`
tokens. It exits non-zero if any check fails, so it doubles as a smoke
test. Your key comes from `.env` (gitignored); `AI_GATEWAY_API_KEY` is the
shared key for the `openai` and `anthropic` backends — or set
`GROVE_API_KEY` instead to exercise the legacy gateway. The script reads
the same `OPENAI_*` and `ANTHROPIC_*` variables as
`createOpenAiBackend()` and `createAnthropicBackend()`.
