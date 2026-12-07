import { describe, expect, it } from "@jest/globals";
import {
  SYSTEM_PROMPT,
  buildGlossaryRules,
  buildUserPrompt,
  renderTermSheet,
} from "../../../src/backends/llm/prompt.js";
import type { TermSheetEntry } from "../../../src/types.js";

// Byte pins of the prompt text as it shipped before the locale split.
const LEGACY_SYSTEM_PROMPT =
  "You are a translation engine for MongoDB Docs platform content. " +
  "Translate each input item's value from the source locale to the " +
  "target locale while preserving structure exactly. Preserve every key " +
  "exactly as provided. Do not add, remove, reorder, merge, or summarize " +
  "items. If placeholder tokens such as __PROT0__ appear in a value, " +
  "preserve them exactly and do not translate or modify them. Return only " +
  "valid JSON that matches the required response schema. Do not include " +
  "markdown, explanations, or surrounding prose.";

// Byte pin of the locale-neutral glossary block served to every language
// without rules of its own.
const GENERIC_RULES = [
  "Glossary terms",
  "The list below gives the required translation for English terms in this content. For each occurrence:",
  "- Pick the meaning. Read how the English term is used and choose the option whose definition matches. Don't just take the first or most common option.",
  "- Each option is a dictionary form. Adapt it to the sentence as the language requires.",
  "- Keep multi-word options whole.",
  "- Capitalize only at the start of a sentence or heading.",
  "- If no option fits the meaning, use the closest one. Don't invent a different translation.",
  "Adapting a glossary term to fit the sentence is expected and does not break the rule to preserve structure.",
].join("\n");

// Byte pin of the composed es block: generic frame, Spanish rules, closing line last.
const COMPOSED_ES_RULES = [
  "Glossary terms",
  "The list below gives the required translation for English terms in this content. For each occurrence:",
  "- Pick the meaning. Read how the English term is used and choose the option whose definition matches. Don't just take the first or most common option.",
  "- Each option is a dictionary form. Adapt it to the sentence as the language requires.",
  "- Keep multi-word options whole.",
  "- Capitalize only at the start of a sentence or heading.",
  "- If no option fits the meaning, use the closest one. Don't invent a different translation.",
  "",
  "- Conjugate verbs (acceder → accedió) and make nouns and adjectives agree in number and gender (actualización → actualizaciones, heredado → heredada).",
  "- Make articles agree with the noun (la actualización, los procesos).",
  '- "primario/a" means either gender. Write only the form that agrees, never the slash.',
  "Adapting a glossary term to fit the sentence is expected and does not break the rule to preserve structure.",
].join("\n");

describe("prompt", () => {
  const sheet: TermSheetEntry[] = [
    {
      term: "access",
      options: [
        { option: "acceder", definition: "to connect to a resource" },
        { option: "acceso", definition: "the ability to read or write data" },
      ],
    },
    {
      term: "block",
      options: [{ option: "bloque", definition: "a chunk of a larger whole" }],
    },
  ];

  it("keeps the base system prompt byte-identical to the pre-locale-split constant", () => {
    expect(SYSTEM_PROMPT).toBe(LEGACY_SYSTEM_PROMPT);
  });

  it("instructs the model to preserve placeholder tokens and return JSON only", () => {
    expect(SYSTEM_PROMPT).toContain("__PROT0__");
    expect(SYSTEM_PROMPT).toContain("valid JSON");
  });

  it("serves the generic block byte-identical to locales with no extra rules", () => {
    for (const locale of ["pt-br", "ja-jp", "ko-kr", "zh-cn", "fr", "PT-BR"]) {
      expect(buildGlossaryRules(locale)).toBe(GENERIC_RULES);
    }
  });

  it("composes the es block as the generic frame plus the Spanish rules", () => {
    expect(buildGlossaryRules("es")).toBe(COMPOSED_ES_RULES);
    expect(buildGlossaryRules("ES")).toBe(COMPOSED_ES_RULES);
  });

  it("keeps the old Spanish rules' content, closing line last", () => {
    const rules = buildGlossaryRules("es");
    expect(rules).toContain("accedió");
    expect(rules).toContain("heredada");
    expect(rules).toContain(
      "Make articles agree with the noun (la actualización, los procesos)."
    );
    expect(rules).toContain(
      '"primario/a" means either gender. Write only the form that agrees, never the slash.'
    );
    expect(rules).toContain("- Keep multi-word options whole.");
    expect(rules.indexOf("- Conjugate verbs")).toBeLessThan(
      rules.indexOf("Adapting a glossary term to fit the sentence")
    );
    expect(rules.endsWith("does not break the rule to preserve structure.")).toBe(
      true
    );
  });

  it("matches the repo's canonical locale tags", () => {
    expect(buildGlossaryRules("es")).toBe(COMPOSED_ES_RULES);
    expect(buildGlossaryRules("ES")).toBe(COMPOSED_ES_RULES);
    for (const locale of ["pt-br", "ja-jp", "ko-kr", "zh-cn"]) {
      expect(buildGlossaryRules(locale)).toBe(GENERIC_RULES);
    }
  });

  it("gives a locale it has no rules for the generic block", () => {
    expect(buildGlossaryRules("es-mx")).toBe(GENERIC_RULES);
    expect(buildGlossaryRules("fr")).toBe(GENERIC_RULES);
  });

  it("adds the rules and the term sheet when there are terms", () => {
    const prompt = buildUserPrompt(
      "en",
      "es",
      '[{"key":"a","value":"Hi"}]',
      sheet
    );
    expect(prompt).toContain(buildGlossaryRules("es"));
    expect(prompt).toContain(renderTermSheet(sheet));
    expect(prompt).toContain('[{"key":"a","value":"Hi"}]');
  });

  it("tells the model that adapting a term is allowed", () => {
    expect(buildGlossaryRules("es")).toContain(
      "does not break the rule to preserve structure"
    );
  });

  it("gives locales without their own rules a glossary block without Spanish examples", () => {
    for (const locale of ["pt-br", "ja-jp", "ko-kr", "zh-cn", "fr"]) {
      const rules = buildGlossaryRules(locale);
      expect(rules).not.toContain("acceder");
      expect(rules).not.toContain("primario/a");
      expect(rules).not.toContain("actualización");
      expect(rules).toContain("Keep multi-word options whole");
      expect(rules).toContain("does not break the rule to preserve structure");
    }
  });

  it("composes the generic block into an unknown locale's user prompt with terms", () => {
    const prompt = buildUserPrompt("en", "fr", '[{"key":"a","value":"Hi"}]', sheet);
    expect(prompt).toContain(GENERIC_RULES);
    expect(prompt).not.toContain("primario/a");
  });

  it("renders one line per term with each option and its definition", () => {
    expect(renderTermSheet(sheet)).toBe(
      '- access: "acceder" (to connect to a resource) | "acceso" (the ability to read or write data)\n' +
        '- block: "bloque" (a chunk of a larger whole)'
    );
  });

  it("keeps each term on one line when a definition has line breaks", () => {
    const rendered = renderTermSheet([
      {
        term: "site",
        options: [
          {
            option: "sitio",
            definition: "- A location on the internet.\n- A physical location.",
          },
        ],
      },
    ]);
    expect(rendered).toBe(
      '- site: "sitio" (- A location on the internet. - A physical location.)'
    );
  });

  it("embeds locales and the content JSON in the user prompt", () => {
    const prompt = buildUserPrompt("en", "es", '[{"key":"a","value":"Hi"}]');
    expect(prompt).toContain("from en to es");
    expect(prompt).toContain('[{"key":"a","value":"Hi"}]');
    expect(prompt).toContain('"translations"');
  });
});
