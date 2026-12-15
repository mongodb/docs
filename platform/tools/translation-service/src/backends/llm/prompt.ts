/**
 * Prompt assembly shared by the LLM backends: the locale-neutral rule
 * text, the per-locale selection, and the term-sheet rendering. The
 * locale-specific text lives in locale-prompts.ts. The wire shape that
 * carries these strings (Responses `input[]`, Chat `messages[]`, etc.) is
 * the concern of each provider's request builder.
 */
import type { TermSheetEntry } from "../../types.js";
import {
  JAPANESE_LANGUAGE_RULES,
  KOREAN_LANGUAGE_RULES,
  MANDARIN_LANGUAGE_RULES,
  PORTUGUESE_LANGUAGE_RULES,
  SPANISH_LANGUAGE_RULES,
} from "./locale-prompts.js";

/** The locale-neutral base system prompt every locale starts from: the wire contract. */
export const SYSTEM_PROMPT =
  "You are a translation engine for MongoDB Docs platform content. " +
  "Translate each input item's value from the source locale to the " +
  "target locale while preserving structure exactly. Preserve every key " +
  "exactly as provided. Do not add, remove, reorder, merge, or summarize " +
  "items. If placeholder tokens such as __PROT0__ appear in a value, " +
  "preserve them exactly and do not translate or modify them. Return only " +
  "valid JSON that matches the required response schema. Do not include " +
  "markdown, explanations, or surrounding prose.";

export const GLOSSARY_RULES = [
  "Glossary terms",
  "The list below gives the required translation for English terms in this content. For each occurrence:",
  "- Pick the meaning. Read how the English term is used and choose the option whose definition matches. Don't just take the first or most common option.",
  "- Each option is a dictionary form. Adapt it to the sentence as the language requires.",
  "- Keep multi-word options whole.",
  "- Capitalize only at the start of a sentence or heading.",
  "- If no option fits the meaning, use the closest one. Don't invent a different translation.",
  "Adapting a glossary term to fit the sentence is expected and does not break the rule to preserve structure.",
].join("\n");

const LANGUAGE_RULES_BY_LOCALE: Record<string, readonly string[]> = {
  es: SPANISH_LANGUAGE_RULES,
  "pt-br": PORTUGUESE_LANGUAGE_RULES,
  "ja-jp": JAPANESE_LANGUAGE_RULES,
  "ko-kr": KOREAN_LANGUAGE_RULES,
  "zh-cn": MANDARIN_LANGUAGE_RULES,
};

export function buildLanguageRules(targetLocale: string): string {
  return (LANGUAGE_RULES_BY_LOCALE[targetLocale.toLowerCase()] ?? []).join("\n");
}

/** Keeps each term on one line, so a definition can't read as a new entry. */
function singleLine(text: string): string {
  return text.replace(/\s+/g, " ").trim();
}

export function renderTermSheet(sheet: TermSheetEntry[]): string {
  return sheet
    .map(
      ({ term, options }) =>
        `- ${term}: ` +
        options
          .map(({ option, definition }) => `"${singleLine(option)}" (${singleLine(definition)})`)
          .join(" | "),
    )
    .join("\n");
}

export function buildUserPrompt(
  sourceLocale: string,
  targetLocale: string,
  contentJson: string,
  termSheet: TermSheetEntry[] = [],
): string {
  const languageRules = buildLanguageRules(targetLocale);
  const language = languageRules ? `${languageRules}\n\n` : "";
  const glossary =
    termSheet.length > 0
      ? `${GLOSSARY_RULES}\n${renderTermSheet(termSheet)}\n\n`
      : "";
  return (
    language +
    glossary +
    `Translate the following content from ${sourceLocale} to ` +
    `${targetLocale}. Input: ${contentJson}. Return JSON in the form ` +
    `{ "translations": [{ "key": string, "value": string }] }. Each ` +
    `output item must correspond to exactly one input item.`
  );
}
