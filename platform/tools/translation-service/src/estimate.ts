/**
 * Pre-flight cost estimation.
 *
 * Prices a request before sending it, from the exact prompt the backend would
 * build and the exact request body it would POST — no network, no
 * credentials. Input tokens are estimated at the given chars-per-token ratio
 * (default 4); output tokens are estimated by applying an input:output ratio
 * measured from past runs (see translation-evals' translate-usage.jsonl).
 * The output side is where the estimate is roughest: it is capped at the
 * provider's max_tokens when one is known.
 */
import type { TranslationBatchRequest } from "./types.js";
import { buildBatchUserPrompt } from "./backends/llm/batch.js";
import { SYSTEM_PROMPT } from "./backends/llm/prompt.js";
import { TRANSLATION_SCHEMA } from "./backends/llm/translation-schema.js";
import {
  DEFAULT_PRICING,
  costOfUsage,
  type CostResult,
  type PricingCard,
} from "./pricing.js";

/** Rough chars-per-token ratio for English source text with JSON structure. */
export const DEFAULT_CHARS_PER_TOKEN = 4;

export interface EstimateOptions {
  /** Card to price with. Defaults to the bundled card. */
  card?: PricingCard;
  /** Chars per input token. Defaults to 4. */
  charsPerToken?: number;
  /**
   * Output tokens per input token, from measured usage of the same model
   * and locale. Defaults to 1 (output ≈ input), which overestimates a
   * typical translation where output roughly mirrors input.
   */
  outputRatio?: number;
  /** Known output cap, e.g. Anthropic's max_tokens; truncates the estimate. */
  maxOutputTokens?: number;
  /** Provider that will run the request; defaults to "openai". */
  provider?: string;
  /** Model that will run the request. */
  model?: string | null;
}

export interface Estimate {
  /** Estimated input tokens of the exact request body (prompt + schema). */
  inputTokens: number;
  /** Estimated output tokens, after the ratio and any cap. */
  outputTokens: number;
  /** Cost of the estimate, or the reason it is unpriced. */
  cost: CostResult;
}

function estimateTokens(text: string, charsPerToken: number): number {
  return Math.ceil(text.length / charsPerToken);
}

/**
 * Estimate one batch request's usage and cost. The input estimate counts the
 * request body the backend serializes (system prompt, user prompt with the
 * batch JSON, and the response schema), not just the visible text — that is
 * what the provider bills. Retries are not priced: a retry is an
 * exceptional event, not something to budget for by default.
 *
 * This prices one backend call. `translate()` splits a request into batches
 * of at most MAX_BATCH_CHARS and resends the system prompt, schema and term
 * sheet with each, so a caller estimating a large page must split it the
 * same way (`splitIntoBatches`) and sum the per-batch estimates; pricing the
 * whole page as one batch undercounts that repeated overhead.
 */
export function estimateBatch(
  batch: TranslationBatchRequest,
  options: EstimateOptions = {},
): Estimate {
  const {
    card,
    charsPerToken = DEFAULT_CHARS_PER_TOKEN,
    outputRatio = 1,
    maxOutputTokens,
    provider = "openai",
    model = null,
  } = options;

  const userPrompt = buildBatchUserPrompt(batch);
  // The wire bodies carry the schema too (text.format / output_config.format),
  // so its size belongs in the input estimate.
  const schemaJson = JSON.stringify(TRANSLATION_SCHEMA);
  const inputTokens =
    estimateTokens(SYSTEM_PROMPT, charsPerToken) +
    estimateTokens(userPrompt, charsPerToken) +
    estimateTokens(schemaJson, charsPerToken);

  let outputTokens = Math.ceil(inputTokens * outputRatio);
  if (maxOutputTokens !== undefined && outputTokens > maxOutputTokens) {
    outputTokens = maxOutputTokens;
  }

  const cost = costOfUsage(card ?? DEFAULT_PRICING, provider, model, {
    input: inputTokens,
    output: outputTokens,
  });

  return { inputTokens, outputTokens, cost };
}
