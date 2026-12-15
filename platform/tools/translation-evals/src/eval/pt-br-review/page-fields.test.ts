import { describe, it, expect, vi } from 'vitest';
import type { JudgeOptions } from '../judge/judge.js';
import {
  buildPageReviewMetadata,
  formatFinding,
  isReviewablePage,
  getPageReview,
  setPageReviewMetadata,
} from './page-fields.js';
import type { ReviewFinding, ReviewResult } from './judge.js';

const buildFinding = (over: Partial<ReviewFinding> = {}): ReviewFinding => ({
  category: 'missing_article',
  line: 2,
  quote: 'MongoDB aplica',
  suggestion: 'O MongoDB aplica',
  explanation: 'needs article',
  ...over,
});

const buildReview = (findings: ReviewFinding[], over: Partial<ReviewResult> = {}): ReviewResult => ({
  findings,
  dropped: 0,
  totals: [findings.length, findings.length, findings.length],
  lineMap: [1, 5, 9],
  proseChars: 2000,
  rationale: 'r',
  ...over,
});

describe('formatFinding', () => {
  it('reads as line, category, quote and suggestion using the original file line', () => {
    expect(formatFinding(buildFinding(), [1, 5, 9])).toBe(
      'L5 [missing_article] "MongoDB aplica" → "O MongoDB aplica"',
    );
  });

  it('falls back to the reported line when the line map has no entry', () => {
    expect(formatFinding(buildFinding({ line: 40 }), [1, 5, 9])).toMatch(/^L40 /);
  });
});

describe('buildPageReviewMetadata', () => {
  it('reports the counted errors and the rate per 1,000 characters', () => {
    const review = buildReview([
      buildFinding(),
      buildFinding({ category: 'english_word_order', line: 3 }),
    ]);
    const metadata = buildPageReviewMetadata(review);
    expect(metadata.pt_flagged_errors).toBe(2);
    expect(metadata.pt_flagged_errors_per_1000_chars).toBeCloseTo(1);
    expect('pt_length_ratio' in metadata).toBe(false);
  });

  it('summarises counts by combined category in one readable line', () => {
    const review = buildReview([
      buildFinding(),
      buildFinding({ category: 'missing_classifier_noun', line: 3 }),
      buildFinding({ category: 'english_word_order', line: 3, quote: 'x' }),
    ]);
    const { pt_summary } = buildPageReviewMetadata(review);
    expect(pt_summary).toBe('3 flagged errors, 1.50 per 1,000 chars: 2 article/noun, 1 word order');
  });

  it('lists a finding that is not counted without adding it to the total', () => {
    const review = buildReview([
      buildFinding(),
      buildFinding({ category: 'person_inconsistency', line: 3, quote: 'os clientes' }),
    ]);
    const metadata = buildPageReviewMetadata(review);
    expect(metadata.pt_flagged_errors).toBe(1);
    expect(metadata.pt_findings).toHaveLength(2);
    expect(metadata.pt_findings[1]).toContain('not counted');
  });

  it('says so plainly when nothing was flagged', () => {
    const metadata = buildPageReviewMetadata(buildReview([]));
    expect(metadata.pt_summary).toBe('0 flagged errors, 0.00 per 1,000 chars');
    expect(metadata.pt_findings).toEqual([]);
  });
});

describe('isReviewablePage', () => {
  it('accepts a non-empty pt-br page', () => {
    expect(isReviewablePage({ locale: 'pt-br', kind: 'page', output: 'texto' })).toBe(true);
  });

  it.each([
    ['another locale', { locale: 'es', kind: 'page', output: 'texto' }],
    ['an include row', { locale: 'pt-br', kind: 'include', output: 'texto' }],
    ['an empty scrape', { locale: 'pt-br', kind: 'page', output: '  \n ' }],
  ])('skips %s', (_name, args) => {
    expect(isReviewablePage(args)).toBe(false);
  });
});

describe('setPageReviewMetadata', () => {
  const finding = {
    category: 'missing_article',
    line: 1,
    quote: 'MongoDB retorna',
    suggestion: 'O MongoDB retorna',
    explanation: 'needs article',
  };
  const response = { findings: [finding], per_category: {}, rationale: 'r' };
  const buildJudge = (): JudgeOptions => ({
    model: 'judge-model',
    transport: async () => ({ raw: JSON.stringify({ output_text: JSON.stringify(response) }) }),
  });

  it('writes the page summary, rate and findings onto the row metadata for a pt-br page', async () => {
    const metadata: Record<string, unknown> = { slug: 'aggregation', kind: 'page' };
    await setPageReviewMetadata(
      { metadata, input: { target_locale: 'pt-br', source_text: 'The MongoDB returns.' }, output: 'MongoDB retorna dados novos.' },
      buildJudge(),
    );
    expect(metadata).toMatchObject({
      slug: 'aggregation',
      pt_flagged_errors: 1,
      pt_summary: expect.stringContaining('1 flagged error'),
      pt_findings: ['L1 [missing_article] "MongoDB retorna" → "O MongoDB retorna"'],
    });
  });

  it('leaves other locales untouched without calling the judge', async () => {
    const transport = vi.fn();
    const metadata: Record<string, unknown> = { kind: 'page' };
    await setPageReviewMetadata(
      { metadata, input: { target_locale: 'es', source_text: 'S' }, output: 'Texto.' },
      { model: 'judge-model', transport },
    );
    expect(metadata).toEqual({ kind: 'page' });
    expect(transport).not.toHaveBeenCalled();
  });

  it('records the failure on the row and does not throw when the judge fails', async () => {
    const metadata: Record<string, unknown> = { kind: 'page' };
    await expect(
      setPageReviewMetadata(
        { metadata, input: { target_locale: 'pt-br', source_text: 'S' }, output: 'página sem juiz disponível' },
        {
          model: 'judge-model',
          transport: async () => {
            throw new Error('judge unavailable');
          },
        },
      ),
    ).resolves.toBeUndefined();
    expect(metadata['pt_review_error']).toContain('judge unavailable');
  });
});

describe('getPageReview', () => {
  const response = { findings: [], per_category: {}, rationale: 'r' };

  function buildCountingJudge() {
    const transport = vi.fn(async () => ({ raw: JSON.stringify({ output_text: JSON.stringify(response) }) }));
    const options: JudgeOptions = { model: 'judge-model', transport };
    return { transport, options };
  }

  it('makes one set of judge calls when the task and the scorer review the same page', async () => {
    const { transport, options } = buildCountingJudge();
    const page = { source: 'The MongoDB returns data.', output: 'MongoDB retorna dados.' };
    const [fromTask, fromScorer] = await Promise.all([
      getPageReview(page, options),
      getPageReview(page, options),
    ]);
    expect(fromScorer).toBe(fromTask);
    expect(transport).toHaveBeenCalledTimes(3);
  });

  it('reviews a different page separately', async () => {
    const { transport, options } = buildCountingJudge();
    await getPageReview({ source: 'A', output: 'primeira página' }, options);
    await getPageReview({ source: 'A', output: 'segunda página' }, options);
    expect(transport).toHaveBeenCalledTimes(6);
  });

  it('reuses a failed review instead of paying for the judge calls again', async () => {
    const transport = vi.fn(async () => {
      throw new Error('judge unavailable');
    });
    const options: JudgeOptions = { model: 'judge-model', transport };
    const page = { source: 'S', output: 'página que falhou antes' };
    await expect(getPageReview(page, options)).rejects.toThrow('judge unavailable');
    const callsAfterFirstReview = transport.mock.calls.length;
    await expect(getPageReview(page, options)).rejects.toThrow('judge unavailable');
    expect(transport).toHaveBeenCalledTimes(callsAfterFirstReview);
  });
});
