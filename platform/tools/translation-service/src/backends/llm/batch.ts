/**
 * Batch shaping shared by the LLM backends. The request builders differ
 * only in how they wrap the prompt string; the result mapping is identical.
 */
import type {
  TranslationBatchRequest,
  TranslationBatchResultItem,
  Usage,
} from "../../types.js";
import { buildUserPrompt } from "./prompt.js";

/**
 * Attach the transport's attempt count to a usage record. A retried call
 * reports usage only for its final attempt, so `attempts` makes retries
 * visible without inflating the token counts the provider reported. When
 * the provider sent no usage there is nothing to attach it to: returning a
 * zero record would price the call as a successful $0 one.
 */
export function usageAttempts(
  usage: Usage | undefined,
  attempts: number,
): { usage?: Usage } {
  return usage === undefined ? {} : { usage: { ...usage, attempts } };
}

export function buildBatchUserPrompt(batch: TranslationBatchRequest): string {
  const content = batch.items.map((item) => ({
    key: item.key,
    value: item.text,
  }));
  return buildUserPrompt(
    batch.source_locale,
    batch.target_locale,
    JSON.stringify(content),
    batch.term_sheet,
  );
}

/** Keys the model omits are left out; validate-output flags them as MISSING_RESULT. */
export function toBatchResult(
  batch: TranslationBatchRequest,
  translations: Map<string, string>,
): TranslationBatchResultItem[] {
  const items: TranslationBatchResultItem[] = [];
  for (const item of batch.items) {
    const value = translations.get(item.key);
    if (value === undefined) continue;
    items.push({ key: item.key, status: "ok", text: value });
  }
  return items;
}
