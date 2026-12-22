import { translateMdx, RebuildError, type TranslateFn } from 'translation-mdx-adapter';
import {
  translate,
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

/**
 * Wraps a backend and records the usage of every completed call. The sync's
 * per-file manifest entries and run totals are built from these records; a
 * call whose batch failed whole (backend threw) recorded nothing, so totals
 * count only what the provider actually billed and reported.
 */
export function meterBackend(
  backend: TranslationBackend,
  onUsage: (usage: Usage | undefined) => void,
): TranslationBackend {
  return {
    name: backend.name,
    async translateBatch(batch: TranslationBatchRequest): Promise<TranslationBatchResult> {
      const result = await backend.translateBatch(batch);
      onUsage(result.meta.usage);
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
