import { translateMdx, RebuildError, type TranslateFn } from 'translation-mdx-adapter';
import {
  DEFAULT_PRICING,
  costOfUsage,
  translate,
  type CostResult,
  type PricingCard,
  type TranslateResponse,
  type TranslationBackend,
  type TranslationBatchRequest,
  type TranslationBatchResult,
  type TranslationErrorCode,
  type Usage,
} from '@mongodb-docs/translation-service';
import type { WarningsHandler } from './warnings.js';

export function requestTranslation(
  backend: TranslationBackend,
  targetLocale: string,
  payload: Record<string, string>,
  nonTranslatableTerms: string[],
): Promise<TranslateResponse> {
  return translate(
    {
      source_locale: 'en-us',
      target_locale: targetLocale,
      content_type: 'platform_strings',
      payload,
      non_translatable_terms: nonTranslatableTerms,
    },
    { backend },
  );
}

/** What one metered call reported: usage, and its cost against the card. */
export interface MeteredCall {
  usage: Usage | undefined;
  /** Cost of this call's usage; undefined when the backend reported no usage. */
  cost: CostResult | undefined;
}

/**
 * Wraps a backend and records each completed call's usage and cost. The
 * sync's per-file manifest entries and run totals are built from these
 * records; a call whose batch failed whole (backend threw) recorded nothing,
 * so totals count only what the provider actually billed and reported. Costs
 * are priced per call under the backend's reported provider/model, because
 * cache fields only make sense per call. Retry attempts are counted but not priced.
 */
export function meterBackend(
  backend: TranslationBackend,
  onCall: (call: MeteredCall) => void,
  card: PricingCard = DEFAULT_PRICING,
): TranslationBackend {
  return {
    name: backend.name,
    async translateBatch(batch: TranslationBatchRequest): Promise<TranslationBatchResult> {
      const result = await backend.translateBatch(batch);
      // A call that reported no usage records no cost: $0 would read as
      // "billed nothing", which is not known.
      onCall({
        usage: result.meta.usage,
        cost:
          result.meta.usage === undefined
            ? undefined
            : costOfUsage(card, result.meta.provider, result.meta.model, result.meta.usage),
      });
      return result;
    },
  };
}

// A model that skips a key or mangles a protected-term token usually gets it
// right when asked again, so these are worth one more request.
const RETRYABLE_CODES: ReadonlySet<TranslationErrorCode> = new Set([
  'MISSING_RESULT',
  'PLACEHOLDER_RESTORATION_FAILED',
]);

export function makeTranslateFn(
  backend: TranslationBackend,
  targetLocale: string,
  onWarnings?: WarningsHandler,
): TranslateFn {
  return async (payload, nonTranslatableTerms) => {
    const res = await requestTranslation(backend, targetLocale, payload, nonTranslatableTerms);
    const translations = { ...res.translations };
    const errors = { ...res.errors };
    const responses = [res];

    const retryKeys = Object.keys(errors).filter((key) => RETRYABLE_CODES.has(errors[key]!.code));
    if (retryKeys.length > 0) {
      const retryPayload = Object.fromEntries(retryKeys.map((key) => [key, payload[key]!]));
      const retry = await requestTranslation(backend, targetLocale, retryPayload, nonTranslatableTerms);
      responses.push(retry);
      for (const key of retryKeys) {
        const error = retry.errors[key];
        if (error) {
          errors[key] = error;
        } else {
          delete errors[key];
          translations[key] = retry.translations[key] ?? null;
        }
      }
    }

    const failed = Object.entries(errors);
    if (failed.length > 0) {
      const [key, error] = failed[0]!;
      const message =
        `${failed.length} of ${Object.keys(payload).length} keys failed; ` +
        `first: "${key}" ${error.code}: ${error.message}`;
      // A dropped inline placeholder token is recoverable: translateMdx retries
      // the file with the wrapped text split into its own entry, where there is
      // no open/close pair to lose. Signal it with the adapter's retryable error.
      if (failed.some(([, e]) => e.code === 'PLACEHOLDER_RESTORATION_FAILED')) {
        throw new RebuildError(message);
      }
      throw new Error(message);
    }
    // A key that was retried has no warnings in the first response, so the
    // two responses never report the same key.
    for (const response of responses) {
      if (response.warnings !== undefined) onWarnings?.(response.warnings, response.meta);
    }
    return translations;
  };
}

export async function translateMdxFile(
  mdx: string,
  backend: TranslationBackend,
  targetLocale: string,
  onWarnings?: WarningsHandler,
): Promise<string> {
  return translateMdx(mdx, makeTranslateFn(backend, targetLocale, onWarnings));
}
