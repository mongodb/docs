/**
 * Translation Service — public contract and core types.
 *
 * Plain TypeScript types only. Runtime validation lives in validation.ts.
 */

/** supports flat platform strings only. Add members as new types ship. */
export type ContentType = "platform_strings";

export const DEFAULT_CONTENT_TYPE: ContentType = "platform_strings";

/** Stable error identifiers callers can branch on; messages are free text. */
export type TranslationErrorCode =
  | "VALIDATION_FAILED"
  | "UNSUPPORTED_LOCALE"
  | "TRANSLATION_FAILED"
  | "PLACEHOLDER_RESTORATION_FAILED"
  | "INVALID_OUTPUT"
  | "MISSING_RESULT"
  | "BACKEND_TIMEOUT"
  | "BACKEND_ERROR";

export interface TranslationError {
  code: TranslationErrorCode;
  message: string;
}

/** Stable identifiers for non-fatal findings on a key that still translated. */
export type TranslationWarningCode = "PLACEHOLDER_COUNT_REDUCED";

export interface TranslationWarning {
  code: TranslationWarningCode;
  message: string;
  /** The protected term whose repeat mentions were collapsed. */
  term: string;
  expected: number;
  found: number;
  /** Full source text of the key, so the drop can be reviewed in context. */
  source: string;
  /** Full translated text of the key, with protected terms restored. */
  translated: string;
}

/** Caller hints for backend selection. "auto" lets the orchestrator decide. */
export interface BackendPreferences {
  provider: string;
  model: string;
}

// --- Wire contract: POST /v1/translate -------------------------------------

export interface TranslateRequest {
  source_locale: string;
  target_locale: string;
  /** Defaults to "platform_strings" when omitted. */
  content_type?: ContentType;
  /** Flat map; keys are preserved verbatim, only values are translated. */
  payload: Record<string, string>;
  /** Extra terms that must survive translation unchanged, added to the glossary's list. Defaults to empty. */
  non_translatable_terms?: string[];
  backend_preferences?: BackendPreferences;
}

/** A request after validation, with all optional fields defaulted. */
export interface ResolvedRequest {
  source_locale: string;
  target_locale: string;
  content_type: ContentType;
  payload: Record<string, string>;
  non_translatable_terms: string[];
  backend_preferences: BackendPreferences;
}

/** Token/character counts the provider reported for one completed call. */
export interface Usage {
  /** Billed input tokens, or characters for character-billed providers. */
  input: number;
  /** Billed output tokens, or characters for character-billed providers. */
  output: number;
  /** Long-lived prompt-cache read tokens, when the provider reports them. */
  cache_read?: number | undefined;
  /** Long-lived prompt-cache write tokens, when the provider reports them. */
  cache_write?: number | undefined;
  /** Network calls the provider billed: 1 per batch, plus 1 per timeout retry. */
  attempts?: number | undefined;
}

export interface TranslateResponse {
  source_locale: string;
  target_locale: string;
  /** `null` marks a failed key; its entry appears in `errors`. */
  translations: Record<string, string | null>;
  /** Per-key errors, keyed by the original input key. Empty when none. */
  errors: Record<string, TranslationError>;
  /** Per-key warnings for keys that translated; omitted when there are none. */
  warnings?: Record<string, TranslationWarning[]> | undefined;
  meta: {
    provider: string;
    model: string;
    content_type: ContentType;
    partial_failure: boolean;
    request_id: string;
    /** Custom terminology applied by the backend, when one was configured. */
    terminology?: string | undefined;
    /** Glossary terms AWS enforced on this request's strings, deduplicated; may be empty. */
    terminology_applied?:
      | Array<{ source_text: string; target_text: string }>
      | undefined;
    /** Provider-reported usage for the completed call, when the backend reports it. */
    usage?: Usage | undefined;
  };
}

/** A single problem found during request validation. */
export interface ValidationIssue {
  /** Dotted path to the offending field, e.g. "payload.docs_home". */
  path: string;
  message: string;
}

// --- Internal model --------------------------------------------------------

/** One key/value unit produced by the JSON Normalizer. */
export interface Segment {
  key: string;
  source_text: string;
  source_locale: string;
  target_locale: string;
  content_type: ContentType;
  protected_terms: string[];
}

/** A translatable term found in the request, with its allowed options. */
export interface TermSheetEntry {
  /** The English source term, e.g. "access". */
  term: string;
  /** The options for the target locale, in glossary order. */
  options: Array<{ option: string; definition: string }>;
}

// --- Backend adapter seam --------------------------------------------------

/** `text` is the protected form (placeholders already substituted in). */
export interface TranslationBatchItem {
  key: string;
  text: string;
}

export interface TranslationBatchRequest {
  source_locale: string;
  target_locale: string;
  content_type: ContentType;
  items: TranslationBatchItem[];
  /** Translatable terms found in the items, with their allowed options. Empty when none. */
  term_sheet: TermSheetEntry[];
  backend_preferences: BackendPreferences;
}

/** Discriminated on `status` so failures stay isolated per key. */
export type TranslationBatchResultItem =
  | { key: string; status: "ok"; text: string }
  | { key: string; status: "error"; error: TranslationError };

export interface TranslationBatchResult {
  items: TranslationBatchResultItem[];
  meta: {
    provider: string;
    model: string;
    terminology?: string | undefined;
    terminologyApplied?:
      | Array<{ sourceText: string; targetText: string }>
      | undefined;
    /** Provider-reported usage for the completed call, when the backend reports it. */
    usage?: Usage | undefined;
  };
}

/**
 * The single seam every backend implements. The orchestrator depends
 * only on this, keeping the service provider- and LLM-agnostic.
 */
export interface TranslationBackend {
  readonly name: string;
  translateBatch(
    request: TranslationBatchRequest,
  ): Promise<TranslationBatchResult>;
}
