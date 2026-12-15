/**
 * Translate entrypoint
 *
 * Orchestration only: runs each pipeline stage in order and assembles the
 * response. Request-level failures throw RequestValidationError; after
 * validation, every failure degrades to a per-key error instead of
 * throwing, including a backend throw (mapped to BACKEND_ERROR for every
 * key in that batch so the response shape stays stable).
 */
import type {
  TranslateRequest,
  TranslateResponse,
  TranslationBackend,
  TranslationBatchRequest,
  TranslationBatchResult,
  Usage,
} from "./types.js";
import { validateRequest, RequestValidationError } from "./validation.js";
import { normalize } from "./normalize.js";
import { protectSegments, type ProtectedSegment } from "./protect-segments.js";
import { validateOutput } from "./validate-output.js";
import { buildResponse } from "./build-response.js";
import { BackendError } from "./backends/errors.js";
import { DEFAULT_GLOSSARY, type Glossary } from "./glossary.js";
import { buildTermSheet } from "./term-sheet.js";

/**
 * Most characters (keys plus protected text) one backend call carries. An LLM
 * returns a whole batch in one response, so a large batch outruns the request
 * timeout or the output-token cap: a 41K-character MDX page timed out at 180s.
 * Splitting a page this way did not measurably change quality (DOP-7610 eval).
 */
export const MAX_BATCH_CHARS = 16_000;

export const MAX_PARALLEL_BATCHES = 4;

export interface TranslateOptions {
  backend: TranslationBackend;
  /** Defaults to the bundled glossary.json. Pass a different one to override it. */
  glossary?: Glossary;
  /** Override the generated request id (useful for tracing and tests). */
  requestId?: string | undefined;
  /** Defaults to MAX_BATCH_CHARS. */
  maxBatchChars?: number;
}

/**
 * Splits segments, in order, into batches of at most `maxChars`. A segment
 * larger than `maxChars` gets a batch of its own. An empty list still yields
 * one (empty) batch so the backend reports its provider and model.
 */
export function splitIntoBatches<T extends { key: string; protected_text: string }>(
  segments: T[],
  maxChars: number,
): T[][] {
  const batches: T[][] = [];
  let current: T[] = [];
  let size = 0;
  for (const segment of segments) {
    const segmentSize = segment.key.length + segment.protected_text.length;
    if (current.length > 0 && size + segmentSize > maxChars) {
      batches.push(current);
      current = [];
      size = 0;
    }
    current.push(segment);
    size += segmentSize;
  }
  if (current.length > 0 || batches.length === 0) batches.push(current);
  return batches;
}

async function mapWithLimit<T, R>(
  items: T[],
  limit: number,
  fn: (item: T) => Promise<R>,
): Promise<R[]> {
  const results = new Array<R>(items.length);
  let next = 0;
  const worker = async () => {
    while (next < items.length) {
      const i = next++;
      results[i] = await fn(items[i]!);
    }
  };
  await Promise.all(Array.from({ length: Math.min(limit, items.length) }, worker));
  return results;
}

function sumUsage(usages: Usage[]): Usage {
  const total: Usage = { input: 0, output: 0 };
  for (const u of usages) {
    total.input += u.input;
    total.output += u.output;
    if (u.cache_read !== undefined) total.cache_read = (total.cache_read ?? 0) + u.cache_read;
    if (u.cache_write !== undefined) total.cache_write = (total.cache_write ?? 0) + u.cache_write;
  }
  if (usages.some((u) => u.attempts !== undefined)) {
    total.attempts = usages.reduce((n, u) => n + (u.attempts ?? 1), 0);
  }
  return total;
}

/** One result in batch order; meta comes from the first batch the backend answered. */
function mergeResults(results: TranslationBatchResult[]): TranslationBatchResult {
  if (results.length === 1) return results[0]!;
  const answered = results.find((r) => r.meta.model !== "unknown") ?? results[0]!;
  const usages = results.flatMap((r) => (r.meta.usage ? [r.meta.usage] : []));
  const applied = results.flatMap((r) => r.meta.terminologyApplied ?? []);
  return {
    items: results.flatMap((r) => r.items),
    meta: {
      ...answered.meta,
      ...(results.some((r) => r.meta.terminologyApplied) ? { terminologyApplied: applied } : {}),
      usage: usages.length > 0 ? sumUsage(usages) : undefined,
    },
  };
}

export async function translate(
  request: TranslateRequest,
  options: TranslateOptions,
): Promise<TranslateResponse> {
  const validation = validateRequest(request);
  if (!validation.ok) {
    throw new RequestValidationError(validation.issues);
  }
  const resolved = validation.request;
  const glossary = options.glossary ?? DEFAULT_GLOSSARY;
  const nonTranslatableTerms = [
    ...new Set([...glossary.nonTranslatableTerms, ...resolved.non_translatable_terms]),
  ];
  const segments = protectSegments(normalize(resolved, nonTranslatableTerms));

  // A backend throw fails only the keys of the batch it was translating.
  const translateOne = async (part: ProtectedSegment[]): Promise<TranslationBatchResult> => {
    const batch: TranslationBatchRequest = {
      source_locale: resolved.source_locale,
      target_locale: resolved.target_locale,
      content_type: resolved.content_type,
      items: part.map((segment) => ({
        key: segment.key,
        text: segment.protected_text,
      })),
      term_sheet: buildTermSheet(
        part.map((segment) => segment.source_text),
        glossary.translatableTerms,
        resolved.target_locale,
        nonTranslatableTerms,
      ),
      backend_preferences: resolved.backend_preferences,
    };
    try {
      return await options.backend.translateBatch(batch);
    } catch (cause) {
      const message = cause instanceof Error ? cause.message : String(cause);
      const code =
        cause instanceof BackendError && cause.reason === "provider_timeout"
          ? ("BACKEND_TIMEOUT" as const)
          : ("BACKEND_ERROR" as const);
      return {
        items: part.map((segment) => ({
          key: segment.key,
          status: "error" as const,
          error: {
            code,
            message: `Backend threw: ${message}`,
          },
        })),
        meta: { provider: options.backend.name, model: "unknown" },
      };
    }
  };

  const result = mergeResults(
    await mapWithLimit(
      splitIntoBatches(segments, options.maxBatchChars ?? MAX_BATCH_CHARS),
      MAX_PARALLEL_BATCHES,
      translateOne,
    ),
  );

  const outcomes = validateOutput(segments, result);
  return buildResponse({
    request: resolved,
    segments,
    outcomes,
    backendMeta: result.meta,
    requestId: options.requestId,
  });
}
