export const PT_REVIEW_CATEGORIES = [
  'missing_article',
  'missing_classifier_noun',
  'english_word_order',
  'operator_as_verb',
  'over_application',
  'person_inconsistency',
] as const;
export type ReviewCategory = (typeof PT_REVIEW_CATEGORIES)[number];

export const PT_REVIEW_SYSTEM_PROMPT = [
  'You are a Brazilian Portuguese documentation reviewer for MongoDB product documentation.',
  'You report only the defect categories you are given, which a native reviewer flagged on past machine-translated pages.',
  'You are not judging meaning fidelity, terminology, or general style.',
  'Precision matters more than recall: flag what a careful native reviewer would flag, not every conceivable improvement.',
  'Every finding must quote the page line it appears on.',
].join('\n');

export function buildReviewPrompt(source: string, numberedOutput: string): string {
  return [
    'Below is an English source page and its Brazilian Portuguese translation. Each OUTPUT line is prefixed with its line number (LNNNN|). Review the OUTPUT for exactly six defect categories. Work top to bottom, once per category, in this order; do not skip a category.',
    '',
    'CATEGORIES',
    '',
    '1. missing_article — Portuguese requires a definite article (o, a, os, as) where the OUTPUT has a bare noun. Typical cases: a product name as subject or object ("MongoDB não retorna..." → "O MongoDB não retorna..."); a generic plural noun opening a sentence ("Índices aceleram consultas..." → "Os índices aceleram as consultas..."); a specific or named noun ("em uma coleção `songs`" → "na coleção `songs`"); a noun whose referent was already mentioned ("com base em expressões de entrada" → "com base nas expressões de entrada"). English has no article there; that does NOT make it optional in Portuguese. Headings, table-cell labels, titles and enumeration entries may stay bare; when unsure whether a bare noun needs one, do not flag.',
    '',
    '2. missing_classifier_noun — a `$` stage or operator name, or a field name, standing alone where Portuguese documentation names what it is: "o estágio `$match`", "o operador `$in`", "o campo `status`". Flag only two cases: (a) a bare `$` name used as the subject, or as the object of a verb such as "usar", "aplicar", "executar" or "aceitar" ("O `$skip` ignora os primeiros documentos."); (b) a bare field name after "por", "pelo", "no", "do" or "com" that names what is grouped, sorted, matched, indexed or compared ("agrupa os documentos por `status`" → "pelo campo `status`"). Do NOT flag: method or function calls ("chame `limit()`"); `_id` or another field as the subject of a condition ("em que `_id` é igual"); lists of values ("valores `sku`"); a token that already follows a classifier noun; table headers; elided code blocks. A bare token that is only missing an article is category 1, not category 2 ("com `$match`" → "com o `$match`").',
    '',
    '3. english_word_order — English noun stacks carried over as adjective-first compounds: "método cursor" → "método de cursor", "índice parcial filtro" → "filtro de índice parcial". Also literal calques: misplaced emphasis ("no banco de dados *mesmo*" → "no *mesmo* banco de dados") and chains Portuguese cannot parse ("entre e incluindo X e Y" → "entre X até Y (inclusive)").',
    '',
    '4. operator_as_verb — an operator name used as a verb over its objects: "um estágio pode `$sort` documentos" → "um estágio pode aplicar a operação `$sort` aos documentos". An operator name used as a NOUN is category 2.',
    '',
    '5. over_application — the opposite error: an article or classifier noun added where Portuguese documentation would not use one. Typical cases: a heading or table label given an article; a product or tool name that is normally written alone given a classifier ("MongoDB Shell" → "Shell do MongoDB"); a variable or placeholder such as `$a` or `$$IDX` given a noun it does not need. When unsure, do not flag.',
    '',
    '6. person_inconsistency — the page addresses the reader as "você" but switches to third person ("os clientes", "o usuário") for the same actor. Flag only when the referent is the reader, not a technical client application.',
    '',
    'RULES',
    '',
    '- Judge only the OUTPUT. For each finding give: the line number, the shortest verbatim span of that line showing the defect (copy it exactly, without the LNNNN| prefix), a corrected rewrite in `suggestion` (keep MongoDB terms in backticks exactly as the OUTPUT has them), and a one-sentence explanation.',
    '- One finding per defect occurrence. Do not report the same span twice, and do not report one span under two categories.',
    '- Do NOT report meaning changes, omissions, additions, mistranslations, glossary problems, register issues, or awkwardness outside the six categories. Do not flag unless you can quote the span.',
    '- After the six sweeps, fill per_category with the number of findings per category; it must equal the number of findings you list.',
    '',
    'SOURCE (English):',
    source,
    '',
    'OUTPUT (pt-BR, line-numbered):',
    numberedOutput,
    '',
    'Respond as JSON matching the schema.',
  ].join('\n');
}

export const PT_REVIEW_RESPONSE_SCHEMA = {
  type: 'object',
  properties: {
    findings: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          category: { type: 'string', enum: [...PT_REVIEW_CATEGORIES] },
          line: { type: 'integer' },
          quote: { type: 'string' },
          suggestion: { type: 'string' },
          explanation: { type: 'string' },
        },
        required: ['category', 'line', 'quote', 'suggestion', 'explanation'],
        additionalProperties: false,
      },
    },
    per_category: {
      type: 'object',
      properties: Object.fromEntries(PT_REVIEW_CATEGORIES.map((c) => [c, { type: 'integer' }])),
      required: [...PT_REVIEW_CATEGORIES],
      additionalProperties: false,
    },
    rationale: { type: 'string' },
  },
  required: ['findings', 'per_category', 'rationale'],
  additionalProperties: false,
} as const;
