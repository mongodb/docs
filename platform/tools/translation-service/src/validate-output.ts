/**
 * Output Validator
 *
 * The backend's output is untrusted: placeholder tokens may have been
 * translated, dropped, duplicated, or invented, and items may be missing
 * or malformed. Validates per segment — never only per batch — because
 * the response contract supports per-key failures.
 */
import type { TranslationBatchResult, TranslationError } from "./types.js";
import type { ProtectedSegment } from "./protect-segments.js";
import { excerpt } from "./excerpt.js";
import { findWrittenTerm } from "./protection-helpers.js";

/** A token whose count changed in translation, but is still usable. */
export interface TokenCountChange {
  token: string;
  expected: number;
  found: number;
}

/** A token that came back fewer times than sent, but at least once. */
export type TokenCountReduction = TokenCountChange;

/** A token that came back more times than sent, having been sent at least once. */
export type TokenCountIncrease = TokenCountChange;

/** A token that did not come back, whose term the translation spells out instead. */
export interface TokenWrittenOut extends TokenCountChange {
  /** The term as the translation spells it, which may differ in case or number. */
  written: string;
}

export type OutputCheck =
  | {
      key: string;
      status: "ok";
      text: string;
      reductions?: TokenCountReduction[];
      increases?: TokenCountIncrease[];
      writtenOut?: TokenWrittenOut[];
    }
  | { key: string; status: "error"; error: TranslationError };

const TOKEN_PATTERN = /__PROT\d+__/g;

function countOccurrences(text: string, token: string): number {
  return text.split(token).length - 1;
}

function fail(key: string, error: TranslationError): OutputCheck {
  return { key, status: "error", error };
}

export function validateOutput(
  segments: ProtectedSegment[],
  result: TranslationBatchResult,
): OutputCheck[] {
  return segments.map((segment) => {
    const matches = result.items.filter((item) => item.key === segment.key);
    const item = matches[0];
    if (item === undefined) {
      return fail(segment.key, {
        code: "MISSING_RESULT",
        message: "Backend returned no result for this key",
      });
    }
    if (matches.length > 1) {
      return fail(segment.key, {
        code: "INVALID_OUTPUT",
        message: "Backend returned duplicate results for this key",
      });
    }
    if (item.status === "error") {
      return fail(segment.key, item.error);
    }
    if (typeof item.text !== "string") {
      return fail(segment.key, {
        code: "INVALID_OUTPUT",
        message: "Backend returned a non-string value for this key",
      });
    }

    // Compare counts for every __PROTn__-shaped token seen in either side,
    // not just the ones we inserted: source text may already contain a
    // look-alike substring unrelated to protection (e.g. text describing
    // this placeholder scheme itself). A token that appears the same
    // number of times before and after translation was left alone.
    //
    // Fewer occurrences is tolerated as long as one remains: a translator
    // may fold a repeated name into a pronoun or drop it ("Atlas ... in
    // Atlas"), which restore() handles fine. The same holds for more
    // occurrences than were sent: a translator that rephrases may name the
    // term once more, and restore() replaces every occurrence.
    //
    // A token that is gone entirely is tolerated only when the translation
    // spells the term out in its place: a language that reorders or inflects
    // a generic protected word ("connection string" -> "string de conexão",
    // "Empty strings" -> "Strings vazias") tends to write the word and drop
    // the token, and the term survived either way. Dropping the term as well,
    // or emitting a token that was never sent (which restore() cannot
    // resolve), is still a failure. Every tolerated change is reported so the
    // caller can surface it.
    const seenTokens = new Set([
      ...(segment.protected_text.match(TOKEN_PATTERN) ?? []),
      ...(item.text.match(TOKEN_PATTERN) ?? []),
    ]);
    const reductions: TokenCountReduction[] = [];
    const increases: TokenCountIncrease[] = [];
    const writtenOut: TokenWrittenOut[] = [];
    for (const token of seenTokens) {
      const expected = countOccurrences(segment.protected_text, token);
      const found = countOccurrences(item.text, token);
      const term = segment.placeholders[token];
      const written = found === 0 && term !== undefined ? findWrittenTerm(item.text, term) : undefined;
      if (written !== undefined) {
        writtenOut.push({ token, expected, found, written });
        continue;
      }
      if (found === 0 || expected === 0) {
        return fail(segment.key, {
          code: "PLACEHOLDER_RESTORATION_FAILED",
          message: `Protected term token ${token} was modified during translation (expected ${expected}, found ${found}) in ${excerpt(item.text)}`,
        });
      }
      if (found < expected) reductions.push({ token, expected, found });
      else if (found > expected) increases.push({ token, expected, found });
    }

    return {
      key: segment.key,
      status: "ok",
      text: item.text,
      ...(reductions.length > 0 ? { reductions } : {}),
      ...(increases.length > 0 ? { increases } : {}),
      ...(writtenOut.length > 0 ? { writtenOut } : {}),
    };
  });
}
