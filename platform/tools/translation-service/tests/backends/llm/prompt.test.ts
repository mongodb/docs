import { describe, expect, it } from "@jest/globals";
import {
  GLOSSARY_RULES,
  SYSTEM_PROMPT,
  buildLanguageRules,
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

// Byte pin of the glossary block, the same for every language.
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

const SPANISH_RULES = [
  "Spanish",
  "- Conjugate verbs (acceder → accedió) and make nouns and adjectives agree in number and gender (actualización → actualizaciones, heredado → heredada).",
  "- Make articles agree with the noun (la actualización, los procesos).",
  '- When a glossary option gives both genders with a slash ("primario/a"), write only the form that agrees with the noun, never the slash.',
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

  it("serves one glossary block, byte-identical to the pre-split generic block", () => {
    expect(GLOSSARY_RULES).toBe(GENERIC_RULES);
  });

  it("adds the glossary block and the term sheet when there are terms", () => {
    const prompt = buildUserPrompt("en", "fr", '[{"key":"a","value":"Hi"}]', sheet);
    expect(prompt).toContain(GENERIC_RULES);
    expect(prompt).toContain(renderTermSheet(sheet));
    expect(prompt).toContain('[{"key":"a","value":"Hi"}]');
  });

  describe("Spanish language rules", () => {
    const content = '[{"key":"a","value":"Hi"}]';
    const closing =
      `Translate the following content from en to es. Input: ${content}. Return JSON in the form ` +
      `{ "translations": [{ "key": string, "value": string }] }. Each output item must correspond to exactly one input item.`;

    it("builds the Spanish block, matching the locale tag case-insensitively", () => {
      expect(buildLanguageRules("es")).toBe(SPANISH_RULES);
      expect(buildLanguageRules("ES")).toBe(SPANISH_RULES);
    });

    it("leads the es user prompt with the Spanish block, then the shared glossary block", () => {
      expect(buildUserPrompt("en", "es", content, sheet)).toBe(
        `${SPANISH_RULES}\n\n${GENERIC_RULES}\n${renderTermSheet(sheet)}\n\n${closing}`
      );
    });

    it("still sends the Spanish block when the batch has no glossary terms", () => {
      expect(buildUserPrompt("en", "es", content)).toBe(`${SPANISH_RULES}\n\n${closing}`);
    });

    it("explains the slash rule without relying on the glossary block around it", () => {
      expect(SPANISH_RULES).toContain('When a glossary option gives both genders with a slash ("primario/a")');
      expect(SPANISH_RULES).not.toContain('"primario/a" means either gender');
    });

    it("never reaches another locale's prompt", () => {
      for (const locale of ["pt-br", "ja-jp", "ko-kr", "zh-cn", "fr", "es-mx"]) {
        const prompt = buildUserPrompt("en", locale, content, sheet);
        expect(prompt).not.toContain("accedió");
        expect(prompt).not.toContain("primario/a");
      }
    });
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

  describe("Portuguese language rules", () => {
    const content = '[{"key":"a","value":"Hi"}]';
    const closing =
      `Translate the following content from en to LOCALE. Input: ${content}. Return JSON in the form ` +
      `{ "translations": [{ "key": string, "value": string }] }. Each output item must correspond to exactly one input item.`;

    it("leads the pt-br user prompt with the Portuguese block when there are glossary terms", () => {
      const prompt = buildUserPrompt("en", "pt-br", content, sheet);
      expect(prompt.startsWith(buildLanguageRules("pt-br"))).toBe(true);
      expect(prompt).toContain(GENERIC_RULES);
      expect(prompt.indexOf("Glossary terms")).toBeGreaterThan(
        prompt.indexOf(buildLanguageRules("pt-br"))
      );
    });

    it("still sends the Portuguese block when the batch has no glossary terms", () => {
      const prompt = buildUserPrompt("en", "pt-br", content);
      expect(prompt).toBe(`${buildLanguageRules("pt-br")}\n\n${closing.replace("LOCALE", "pt-br")}`);
      expect(prompt).not.toContain("Glossary terms");
    });

    it("matches the locale tag case-insensitively", () => {
      expect(buildLanguageRules("PT-BR")).toBe(buildLanguageRules("pt-br"));
    });

    it("gives locales with no rules written yet no language block", () => {
      for (const locale of ["ko-kr", "zh-cn", "fr", "es-mx"]) {
        expect(buildLanguageRules(locale)).toBe("");
      }
    });

    it("keeps user prompts byte-identical for locales with no rules written yet", () => {
      for (const locale of ["ko-kr", "zh-cn"]) {
        const translate = closing.replace("LOCALE", locale);
        expect(buildUserPrompt("en", locale, content)).toBe(translate);
        expect(buildUserPrompt("en", locale, content, sheet)).toBe(
          `${GENERIC_RULES}\n${renderTermSheet(sheet)}\n\n${translate}`
        );
      }
    });

    it("tells the model how to treat placeholders, articles, type nouns and word order", () => {
      const rules = buildLanguageRules("pt-br");
      expect(rules).toContain("__PROT1__");
      expect(rules).toContain("O __PROT1__");
      expect(rules).toContain("o estágio __PROT1__");
      expect(rules).toMatch(/do not (add|invent) a type noun/i);
      expect(rules).toContain("de ");
    });

    it("defers to the glossary for compound terms instead of a conflicting example", () => {
      const rules = buildLanguageRules("pt-br");
      expect(rules).toContain("use the glossary form");
      expect(rules).not.toContain("filtro de consulta");
    });

    it("keeps headings bare, with no added article before a placeholder", () => {
      const rules = buildLanguageRules("pt-br");
      expect(rules).toContain("stay bare");
      expect(rules).not.toContain("Usar o __PROT1__");
    });

    it("tells the model to copy placeholders exactly, with no suffix", () => {
      const rules = buildLanguageRules("pt-br");
      expect(rules).toContain("Copy every placeholder exactly");
      expect(rules).toContain('"__PROT1__s" is wrong');
    });

    it("ends with the same licence to adapt as the glossary block", () => {
      expect(
        buildLanguageRules("pt-br").endsWith("does not break the rule to preserve structure.")
      ).toBe(true);
    });
  });

  describe("Japanese language rules", () => {
    const content = '[{"key":"a","value":"Hi"}]';

    it("leads the ja-jp user prompt with the Japanese block", () => {
      const prompt = buildUserPrompt("en", "ja-jp", content, sheet);
      expect(prompt.startsWith(buildLanguageRules("ja-jp"))).toBe(true);
      expect(prompt.indexOf("Glossary terms")).toBeGreaterThan(
        prompt.indexOf(buildLanguageRules("ja-jp"))
      );
    });

    it("still sends the Japanese block when the batch has no glossary terms", () => {
      const prompt = buildUserPrompt("en", "ja-jp", content);
      expect(prompt.startsWith(buildLanguageRules("ja-jp"))).toBe(true);
      expect(prompt).not.toContain("Glossary terms");
    });

    it("covers redundant 内, 専用, word order around kept terms and one spelling per page", () => {
      const rules = buildLanguageRules("ja-jp");
      expect(rules).toContain("内");
      expect(rules).toContain("専用");
      expect(rules).toContain("word order");
      expect(rules).toContain("one spelling");
    });

    it("leaves out the optional からなる preference", () => {
      expect(buildLanguageRules("ja-jp")).not.toContain("からなる");
    });

    it("lets the glossary win over the spelling rule", () => {
      expect(buildLanguageRules("ja-jp")).toContain("glossary option takes precedence");
    });
  });

  it("embeds locales and the content JSON in the user prompt", () => {
    const prompt = buildUserPrompt("en", "es", '[{"key":"a","value":"Hi"}]');
    expect(prompt).toContain("from en to es");
    expect(prompt).toContain('[{"key":"a","value":"Hi"}]');
    expect(prompt).toContain('"translations"');
  });
});
