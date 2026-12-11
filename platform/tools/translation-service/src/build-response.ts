/**
 * Response Builder
 *
 * Restores protected terms in validated translations, rebuilds the flat
 * translations object keyed exactly like the request, attaches per-key
 * errors (failed keys become null), and computes response metadata.
 */
import { randomUUID } from "node:crypto";
import type {
  ResolvedRequest,
  TranslateResponse,
  TranslationWarning,
  Usage,
} from "./types.js";
import type { ProtectedSegment } from "./protect-segments.js";
import type { OutputCheck } from "./validate-output.js";
import { restore } from "./protection-helpers.js";

export interface BuildResponseArgs {
  request: ResolvedRequest;
  segments: ProtectedSegment[];
  outcomes: OutputCheck[];
  backendMeta: {
    provider: string;
    model: string;
    terminology?: string | undefined;
    terminologyApplied?:
      | Array<{ sourceText: string; targetText: string }>
      | undefined;
    usage?: Usage | undefined;
  };
  requestId?: string | undefined;
}

export function buildResponse(args: BuildResponseArgs): TranslateResponse {
  const { request, segments, outcomes, backendMeta } = args;
  const outcomeByKey = new Map(outcomes.map((outcome) => [outcome.key, outcome]));
  // Object.create(null): segment keys are untrusted input; a key literally
  // named "__proto__" would otherwise hit Object.prototype's accessor
  // setter and silently vanish instead of becoming an own property.
  const translations: TranslateResponse["translations"] = Object.create(
    null,
  ) as TranslateResponse["translations"];
  const errors: TranslateResponse["errors"] = Object.create(
    null,
  ) as TranslateResponse["errors"];
  const warnings: Record<string, TranslationWarning[]> = Object.create(null) as Record<
    string,
    TranslationWarning[]
  >;

  for (const segment of segments) {
    const outcome = outcomeByKey.get(segment.key);
    if (outcome === undefined) {
      // Defensive: validateOutput always yields one check per segment.
      translations[segment.key] = null;
      errors[segment.key] = {
        code: "MISSING_RESULT",
        message: "No validated output for this key",
      };
      continue;
    }
    if (outcome.status === "error") {
      translations[segment.key] = null;
      errors[segment.key] = outcome.error;
      continue;
    }
    const restored = restore(outcome.text, segment.placeholders);
    if (!restored.ok) {
      translations[segment.key] = null;
      errors[segment.key] = {
        code: "PLACEHOLDER_RESTORATION_FAILED",
        message: `Missing placeholder token(s): ${restored.missing.join(", ")}`,
      };
      continue;
    }
    translations[segment.key] = restored.text;
    if (outcome.reductions !== undefined) {
      warnings[segment.key] = outcome.reductions.map(({ token, expected, found }) => {
        const term = segment.placeholders[token] ?? token;
        return {
          code: "PLACEHOLDER_COUNT_REDUCED",
          message: `Protected term "${term}" appeared ${found} time(s) in the translation, down from ${expected}`,
          term,
          expected,
          found,
          source: segment.source_text,
          translated: restored.text,
        };
      });
    }
  }

  return {
    source_locale: request.source_locale,
    target_locale: request.target_locale,
    translations,
    errors,
    ...(Object.keys(warnings).length > 0 ? { warnings } : {}),
    meta: {
      provider: backendMeta.provider,
      model: backendMeta.model,
      content_type: request.content_type,
      partial_failure: Object.keys(errors).length > 0,
      request_id: args.requestId ?? `req_${randomUUID()}`,
      ...(backendMeta.terminology !== undefined
        ? { terminology: backendMeta.terminology }
        : {}),
      ...(backendMeta.terminologyApplied !== undefined
        ? {
            terminology_applied: backendMeta.terminologyApplied.map((term) => ({
              source_text: term.sourceText,
              target_text: term.targetText,
            })),
          }
        : {}),
      ...(backendMeta.usage !== undefined ? { usage: backendMeta.usage } : {}),
    },
  };
}
