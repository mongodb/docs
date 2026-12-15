import { describe, it, expect } from 'vitest';
import type { JudgeOptions } from '../judge/judge.js';
import { judgeUsage } from '../../usage.js';
import {
  PT_REVIEW_DIVISOR,
  isGrounded,
  prepareForReview,
  evaluatePage,
  scoreReview,
  type ReviewFinding,
} from './judge.js';

const PAGE = [
  'O MongoDB retorna resultados.',
  '```js',
  'db.a.find()',
  'db.b.find()',
  '```',
  'MongoDB não retorna o campo.',
  'Use `$lookup` com o método cursor.',
].join('\n');

const buildFinding = (over: Partial<ReviewFinding> = {}): ReviewFinding => ({
  category: 'missing_article',
  line: 3,
  quote: 'MongoDB não retorna',
  suggestion: 'O MongoDB não retorna',
  explanation: 'needs article',
  ...over,
});

function buildTransport(...payloads: Array<Record<string, unknown>>): JudgeOptions {
  let call = 0;
  return {
    model: 'judge-model',
    transport: async () => {
      const payload = payloads[Math.min(call++, payloads.length - 1)]!;
      return { raw: JSON.stringify({ output_text: JSON.stringify(payload) }) };
    },
  };
}

const buildResponse = (findings: ReviewFinding[]) => ({
  findings,
  per_category: {},
  rationale: 'r',
});

describe('prepareForReview', () => {
  it('elides fenced code bodies and numbers the remaining lines', () => {
    const { numbered, proseChars } = prepareForReview(PAGE);
    expect(numbered.split('\n')).toEqual([
      'L0001| O MongoDB retorna resultados.',
      'L0002| ```js',
      'L0003| [code block: 2 lines elided]',
      'L0004| ```',
      'L0005| MongoDB não retorna o campo.',
      'L0006| Use `$lookup` com o método cursor.',
    ]);
    expect(proseChars).toBe(
      'O MongoDB retorna resultados.'.length +
        'MongoDB não retorna o campo.'.length +
        'Use `$lookup` com o método cursor.'.length,
    );
  });
});

describe('prepareForReview line map', () => {
  it('maps each prepared line back to its original line', () => {
    const { lineMap } = prepareForReview(PAGE);
    expect(lineMap).toEqual([1, 2, 3, 5, 6, 7]);
  });

  it('maps an empty code block to its own closing line, not an earlier block', () => {
    const page = ['a', '```js', 'x', 'y', '```', '```', '```', 'b'].join('\n');
    expect(prepareForReview(page).lineMap).toEqual([1, 2, 3, 5, 6, 7, 7, 8]);
  });
});

describe('isGrounded', () => {
  const lines = ['um', 'dois', 'MongoDB não retorna', 'quatro', 'cinco', 'seis'];
  it('accepts a quote found on the reported line', () => {
    expect(isGrounded(buildFinding({ line: 3 }), lines)).toBe(true);
  });
  it('accepts a quote within two lines of the reported line', () => {
    expect(isGrounded(buildFinding({ line: 5 }), lines)).toBe(true);
  });
  it('rejects a quote more than two lines away', () => {
    expect(isGrounded(buildFinding({ line: 6 }), lines)).toBe(false);
  });
  it('rejects a quote that is nowhere on the page', () => {
    expect(isGrounded(buildFinding({ quote: 'texto inventado' }), lines)).toBe(false);
  });
  it('rejects an empty quote', () => {
    expect(isGrounded(buildFinding({ quote: '' }), lines)).toBe(false);
  });
});

describe('evaluatePage', () => {
  it('drops findings whose quote is not on the page', async () => {
    const opts = buildTransport(
      buildResponse([
        buildFinding({ line: 5, quote: 'MongoDB não retorna' }),
        buildFinding({ line: 5, quote: 'frase inventada' }),
      ]),
    );
    const result = await evaluatePage({ source: 'en', output: PAGE }, opts, 1);
    expect(result.findings).toHaveLength(1);
    expect(result.dropped).toBe(1);
  });

  it('keeps only findings that a majority of repeats report', async () => {
    const seenTwice = buildFinding({ line: 5 });
    const seenOnce = buildFinding({ line: 6, category: 'english_word_order', quote: 'método cursor' });
    const otherOnce = buildFinding({ line: 6, category: 'missing_classifier_noun', quote: '`$lookup`' });
    const opts = buildTransport(
      buildResponse([seenTwice]),
      buildResponse([seenTwice, seenOnce]),
      buildResponse([seenTwice, otherOnce]),
    );
    const result = await evaluatePage({ source: 'en', output: PAGE }, opts, 3);
    expect(result.findings).toEqual([seenTwice]);
    expect(result.totals).toEqual([1, 2, 2]);
  });

  it('counts one finding when repeats label the same span with different categories', async () => {
    const asArticle = buildFinding({ line: 5, category: 'missing_article' });
    const asNoun = buildFinding({ line: 5, category: 'missing_classifier_noun' });
    const opts = buildTransport(
      buildResponse([asArticle]),
      buildResponse([asNoun]),
      buildResponse([asNoun]),
    );
    const result = await evaluatePage({ source: 'en', output: PAGE }, opts, 3);
    expect(result.findings).toHaveLength(1);
    expect(result.findings[0]!.category).toBe('missing_classifier_noun');
  });

  it('matches a span reported one line apart in different repeats', async () => {
    const opts = buildTransport(
      buildResponse([buildFinding({ line: 5 })]),
      buildResponse([buildFinding({ line: 6 })]),
      buildResponse([]),
    );
    const result = await evaluatePage({ source: 'en', output: PAGE }, opts, 3);
    expect(result.findings).toHaveLength(1);
  });

  it('counts the same line and quote once inside a single repeat', async () => {
    const twice = [buildFinding({ line: 5 }), buildFinding({ line: 5 })];
    const result = await evaluatePage(
      { source: 'en', output: PAGE },
      buildTransport(buildResponse(twice)),
      1,
    );
    expect(result.findings).toHaveLength(1);
    expect(result.totals).toEqual([1]);
  });

  it('drops a finding whose line is below 1', async () => {
    const result = await evaluatePage(
      { source: 'en', output: PAGE },
      buildTransport(buildResponse([buildFinding({ line: 0, quote: 'O MongoDB retorna' })])),
      1,
    );
    expect(result.findings).toEqual([]);
    expect(result.dropped).toBe(1);
  });

  it('requires every repeat when there are two', async () => {
    const opts = buildTransport(buildResponse([buildFinding({ line: 5 })]), buildResponse([]));
    const result = await evaluatePage({ source: 'en', output: PAGE }, opts, 2);
    expect(result.findings).toEqual([]);
  });

  it('keeps the median-total finding set the same as a majority vote when repeats nest', async () => {
    const one = buildFinding({ line: 5 });
    const two = buildFinding({ line: 6, category: 'english_word_order', quote: 'método cursor' });
    const three = buildFinding({ line: 6, category: 'missing_classifier_noun', quote: '`$lookup`' });
    const opts = buildTransport(
      buildResponse([one]),
      buildResponse([one, two, three]),
      buildResponse([one, two]),
    );
    const result = await evaluatePage({ source: 'en', output: PAGE }, opts, 3);
    expect(result.findings.map((f) => f.category)).toEqual([
      'missing_article',
      'english_word_order',
    ]);
    expect(result.totals).toEqual([1, 3, 2]);
  });

  it('throws when the response has no findings array', async () => {
    const opts = buildTransport({ per_category: {}, rationale: 'r' });
    await expect(evaluatePage({ source: 'en', output: PAGE }, opts, 1)).rejects.toThrow(
      /no findings array/,
    );
  });

  it('throws on an unknown category instead of counting it', async () => {
    const opts = buildTransport(buildResponse([buildFinding({ category: 'style' as never })]));
    await expect(evaluatePage({ source: 'en', output: PAGE }, opts, 1)).rejects.toThrow(
      /unknown category/,
    );
  });

  const buildFlakyTransport = (failingCalls: number[]): JudgeOptions => {
    let call = 0;
    return {
      model: 'judge-model',
      transport: async () => {
        call += 1;
        if (failingCalls.includes(call)) throw new Error('judge unavailable');
        return { raw: JSON.stringify({ output_text: JSON.stringify(buildResponse([buildFinding()])) }) };
      },
    };
  };

  it('keeps the findings of the repeats that succeeded when one repeat fails', async () => {
    const result = await evaluatePage({ source: 'en', output: PAGE }, buildFlakyTransport([1]));
    expect(result.findings).toHaveLength(1);
  });

  it('fails when fewer than a majority of repeats succeed', async () => {
    await expect(
      evaluatePage({ source: 'en', output: PAGE }, buildFlakyTransport([1, 2])),
    ).rejects.toThrow('judge unavailable');
  });

  it('counts every review call in the shared judge usage', async () => {
    const before = judgeUsage.totals().calls;
    await evaluatePage({ source: 'en', output: PAGE }, buildTransport(buildResponse([])));
    expect(judgeUsage.totals().calls - before).toBe(3);
  });
});

describe('scoreReview', () => {
  it('scores a page with no defects 1', () => {
    const s = scoreReview([], 1000);
    expect(s.pt_review).toBe(1);
    expect(s.flaggedErrorsPer1000Chars).toBe(0);
  });

  it('falls with defects per thousand prose characters', () => {
    const s = scoreReview([buildFinding(), buildFinding({ line: 4 })], 1000);
    expect(s.flaggedErrorsPer1000Chars).toBe(2);
    expect(s.pt_review).toBeCloseTo(1 - 2 / PT_REVIEW_DIVISOR);
    expect(s.pt_review).toBeCloseTo(0.5);
  });

  it('floors at 0', () => {
    const many = Array.from({ length: 50 }, (_, i) => buildFinding({ line: i }));
    expect(scoreReview(many, 1000).pt_review).toBe(0);
  });

  it('gives each scored category its own column and leaves person_inconsistency out of the headline', () => {
    const s = scoreReview(
      [
        buildFinding({ category: 'missing_article' }),
        buildFinding({ category: 'over_application' }),
        buildFinding({ category: 'person_inconsistency' }),
      ],
      1000,
    );
    expect(s.flaggedErrorsPer1000Chars).toBe(2);
    expect(s.byCategory.missing_article_or_noun).toBeLessThan(1);
    expect(s.byCategory.over_application).toBeLessThan(1);
    expect(s.byCategory.english_word_order).toBe(1);
    expect('person_inconsistency' in s.byCategory).toBe(false);
  });

  it('counts missing articles and missing classifier nouns in one combined column', () => {
    const article = scoreReview([buildFinding({ category: 'missing_article' })], 1000);
    const noun = scoreReview([buildFinding({ category: 'missing_classifier_noun' })], 1000);
    const both = scoreReview(
      [buildFinding({ category: 'missing_article' }), buildFinding({ category: 'missing_classifier_noun', line: 4 })],
      1000,
    );
    expect(article.byCategory.missing_article_or_noun).toBeCloseTo(0.75);
    expect(noun.byCategory.missing_article_or_noun).toBeCloseTo(0.75);
    expect(both.byCategory.missing_article_or_noun).toBeCloseTo(0.5);
    expect('missing_article' in both.byCategory).toBe(false);
    expect('missing_classifier_noun' in both.byCategory).toBe(false);
  });

  it('returns null for a page with no prose', () => {
    expect(scoreReview([], 0).pt_review).toBeNull();
  });
});
