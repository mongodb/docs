/**
 * Pure parser for an OpenAI Responses reply. Locates the structured-output
 * text in the envelope, hands it to the shared payload validator, and reads
 * the envelope's `usage` block when the provider sent one.
 */
import { BackendError } from "../../errors.js";
import { isRecord, parseTranslationPayload } from "../translation-payload.js";
import type { Usage } from "../../../types.js";
import { OPENAI_PROVIDER } from "./config.js";

function invalidShape(message: string): BackendError {
  return new BackendError({
    stage: "parse",
    provider: OPENAI_PROVIDER,
    reason: "provider_invalid_shape",
    message,
  });
}

/**
 * Read the usage block of a Responses envelope. The Responses API reports
 * `input_tokens` and `output_tokens` (plus cached-input detail); older
 * `prompt_tokens`/`completion_tokens` spellings are accepted because the
 * gateway may normalize to them. `input` excludes cache reads and writes, so
 * it means the same as Anthropic's. Returns undefined when the provider sent
 * no recognizable block — usage stays unreported rather than guessed.
 */
export function extractOpenAiUsage(envelope: unknown): Usage | undefined {
  if (!isRecord(envelope)) return undefined;
  const usage = envelope["usage"];
  if (!isRecord(usage)) return undefined;
  const input =
    readCount(usage, "input_tokens") ?? readCount(usage, "prompt_tokens");
  const output =
    readCount(usage, "output_tokens") ?? readCount(usage, "completion_tokens");
  if (input === undefined || output === undefined) return undefined;
  const cacheRead = readCount(usage, "input_tokens_details", "cached_tokens");
  const cacheWrite = readCount(usage, "input_tokens_details", "cache_write_tokens");
  if (cacheRead === undefined && cacheWrite === undefined) return { input, output };
  // OpenAI counts cache reads and writes inside input_tokens; report `input`
  // as the remainder so it means the same as Anthropic's.
  return {
    input: Math.max(0, input - (cacheRead ?? 0) - (cacheWrite ?? 0)),
    output,
    ...(cacheRead !== undefined ? { cache_read: cacheRead } : {}),
    ...(cacheWrite !== undefined ? { cache_write: cacheWrite } : {}),
  };
}

function readCount(
  source: Record<string, unknown>,
  key: string,
  nestedKey?: string,
): number | undefined {
  const value = nestedKey === undefined
    ? source[key]
    : isRecord(source[key]) ? source[key][nestedKey] : undefined;
  return typeof value === "number" && Number.isFinite(value) && value >= 0
    ? value
    : undefined;
}

/**
 * Locate the model's structured-output text within the Responses envelope.
 * Prefer the aggregated `output_text`; otherwise dig into the `message`-type
 * output item's `output_text` content part. Filtering on both `type`s skips
 * reasoning items/parts that reasoning models can interleave in `output[]`.
 * Exported so the evals judge reuses this instead of re-implementing it.
 * If the envelope ever changes, this is the only function to adjust.
 */
export function extractOutputText(envelope: unknown): string {
  // Require a NON-EMPTY output_text; an empty string would otherwise be
  // returned and fail JSON.parse, masking a valid output[] message below.
  if (
    isRecord(envelope) &&
    typeof envelope["output_text"] === "string" &&
    envelope["output_text"] !== ""
  ) {
    return envelope["output_text"];
  }
  if (isRecord(envelope) && Array.isArray(envelope["output"])) {
    for (const message of envelope["output"]) {
      if (
        !isRecord(message) ||
        message["type"] !== "message" ||
        !Array.isArray(message["content"])
      ) {
        continue;
      }
      for (const part of message["content"]) {
        if (
          isRecord(part) &&
          part["type"] === "output_text" &&
          typeof part["text"] === "string"
        ) {
          return part["text"];
        }
      }
    }
  }
  throw invalidShape("OpenAI response envelope contained no output text");
}

export interface OpenAiParsedResponse {
  translations: Map<string, string>;
  /** Usage the provider reported for the call, when it sent a usage block. */
  usage?: Usage | undefined;
}

export function parseOpenAiResponse(raw: string): OpenAiParsedResponse {
  let envelope: unknown;
  try {
    envelope = JSON.parse(raw);
  } catch (cause) {
    throw new BackendError({
      stage: "parse",
      provider: OPENAI_PROVIDER,
      reason: "provider_unparseable",
      message: "OpenAI response body was not valid JSON",
      cause,
    });
  }
  return {
    translations: parseTranslationPayload(extractOutputText(envelope), OPENAI_PROVIDER),
    usage: extractOpenAiUsage(envelope),
  };
}
