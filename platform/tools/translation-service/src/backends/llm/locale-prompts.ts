/**
 * Each language's rules are sent on every batch for that locale, ahead of the
 * glossary block, because the glossary block is left out of batches that have
 * no glossary terms.
 */
export const SPANISH_LANGUAGE_RULES: readonly string[] = [
  "Spanish",
  "- Conjugate verbs (acceder → accedió) and make nouns and adjectives agree in number and gender (actualización → actualizaciones, heredado → heredada).",
  "- Make articles agree with the noun (la actualización, los procesos).",
  '- When a glossary option gives both genders with a slash ("primario/a"), write only the form that agrees with the noun, never the slash.',
];

export const PORTUGUESE_LANGUAGE_RULES: readonly string[] = [
  "Portuguese (Brazil)",
  "Write natural Brazilian Portuguese technical documentation, not a word-for-word copy of the English sentence.",
  "- A placeholder such as __PROT1__ stands for a product name (for example MongoDB), a code element or link text. Read it as the word it replaces and build the sentence around it.",
  '- Copy every placeholder exactly as written. Never add letters to it, split it, join it to a word, or put a word between two placeholders that touch ("__PROT1__s" is wrong).',
  '- Give a placeholder its article when it works as a noun: as the subject ("O __PROT1__ retorna os resultados."), after a verb ("use o __PROT1__"), after a preposition, contracted ("no __PROT1__", "do __PROT1__", "pelo __PROT1__", "com o __PROT1__"), or after another noun ("a interface do __PROT1__", "a partir do __PROT1__ 5.0"). Use the masculine article unless the noun is feminine ("a string", "a API").',
  '- Do not add an article before a placeholder that is a value, a field path or part of a code expression ("defina como __PROT2__").',
  '- When the English names what a code element is ("the __PROT1__ stage", "the __PROT1__ field", "the __PROT1__ operator"), keep that type noun and put it first: "o estágio __PROT1__", "o campo __PROT1__", "do operador __PROT1__". If the glossary translates the type noun, use the glossary word. When the English does not name it, do not add a type noun; give the placeholder its article instead.',
  '- Give a plural noun that opens a sentence its article ("Os índices aceleram as consultas.", "As coleções armazenam documentos."), except after words such as "outros", "alguns" or "muitos" ("Outros estágios…"). Contract the article with the preposition only where the English has "the" ("in the collection" → "na coleção"; "in a collection" → "em uma coleção").',
  '- Do not copy English noun stacking. The main noun comes first and the modifier follows with "de", "do" or "da" ("index key" → "chave de índice"). If the glossary gives a form for the phrase, use the glossary form. Put adjectives where Portuguese places them ("the same collection" → "a mesma coleção").',
  '- Make articles and adjectives agree with their noun in gender and number ("os mesmos agrupamentos", "a mesma string").',
  '- When a placeholder is link text that stands in for an English verb ("if a pipeline __PROT1__ by a field", where the link text is "sorts"), use a Portuguese verb and keep the placeholder as its object ("se um pipeline executa __PROT1__ por um campo").',
  '- Headings, table headers, list labels and labels before a colon stay bare: do not add an article before a placeholder or a type noun ("Operações de agregação", "Usar __PROT1__ com índices").',
  "Adding articles and reordering words as these rules describe does not break the rule to preserve structure.",
];

/** Japanese language rules — not written yet. */
export const JAPANESE_LANGUAGE_RULES: readonly string[] = [];

/** Korean language rules — not written yet. */
export const KOREAN_LANGUAGE_RULES: readonly string[] = [];

/** Mandarin language rules — not written yet. */
export const MANDARIN_LANGUAGE_RULES: readonly string[] = [];
