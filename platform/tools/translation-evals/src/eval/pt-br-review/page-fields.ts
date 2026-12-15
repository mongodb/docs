import type { JudgeOptions } from '../judge/judge.js';
import {
  UNCOUNTED_CATEGORY,
  evaluatePage,
  scoreReview,
  type ReviewFinding,
  type ReviewResult,
} from './judge.js';

export const REVIEW_LOCALE = 'pt-br';

export interface PageReviewMetadata {
  pt_flagged_errors: number;
  pt_flagged_errors_per_1000_chars: number;
  pt_summary: string;
  pt_findings: string[];
}

const SUMMARY_LABELS: ReadonlyArray<{ label: string; categories: readonly string[] }> = [
  { label: 'article/noun', categories: ['missing_article', 'missing_classifier_noun'] },
  { label: 'word order', categories: ['english_word_order'] },
  { label: 'operator as verb', categories: ['operator_as_verb'] },
  { label: 'over-application', categories: ['over_application'] },
];

export function formatFinding(finding: ReviewFinding, lineMap: readonly number[]): string {
  const line = lineMap[finding.line - 1] ?? finding.line;
  const note = finding.category === UNCOUNTED_CATEGORY ? ' (not counted)' : '';
  return `L${line} [${finding.category}] "${finding.quote}" → "${finding.suggestion}"${note}`;
}

export function buildPageReviewMetadata(review: ReviewResult): PageReviewMetadata {
  const { flaggedErrors, flaggedErrorsPer1000Chars: rate } = scoreReview(review.findings, review.proseChars);
  const parts = SUMMARY_LABELS.map(({ label, categories }) => ({
    label,
    count: review.findings.filter((f) => categories.includes(f.category)).length,
  }))
    .filter(({ count }) => count > 0)
    .map(({ label, count }) => `${count} ${label}`);
  const headline = `${flaggedErrors} flagged ${flaggedErrors === 1 ? 'error' : 'errors'}, ${rate.toFixed(2)} per 1,000 chars`;
  return {
    pt_flagged_errors: flaggedErrors,
    pt_flagged_errors_per_1000_chars: rate,
    pt_summary: parts.length > 0 ? `${headline}: ${parts.join(', ')}` : headline,
    pt_findings: review.findings.map((f) => formatFinding(f, review.lineMap)),
  };
}

export function isReviewablePage(page: { locale: string; kind: string | undefined; output: string }): boolean {
  return page.locale === REVIEW_LOCALE && page.kind !== 'include' && page.output.trim() !== '';
}

export async function setPageReviewMetadata(
  row: {
    metadata: Record<string, unknown>;
    input: { target_locale: string; source_text: string };
    output: string;
  },
  opts: JudgeOptions,
): Promise<void> {
  const kind = typeof row.metadata['kind'] === 'string' ? row.metadata['kind'] : undefined;
  if (!isReviewablePage({ locale: row.input.target_locale, kind, output: row.output })) return;
  try {
    const review = await getPageReview({ source: row.input.source_text, output: row.output }, opts);
    Object.assign(row.metadata, buildPageReviewMetadata(review));
  } catch (error) {
    row.metadata['pt_review_error'] = error instanceof Error ? error.message : String(error);
  }
}

const reviewsInFlight = new Map<string, Promise<ReviewResult>>();

export function getPageReview(
  page: { source: string; output: string },
  opts: JudgeOptions,
): Promise<ReviewResult> {
  const key = [opts.model, page.source, page.output].join('\u0000');
  const existing = reviewsInFlight.get(key);
  if (existing) return existing;
  const review = evaluatePage(page, opts);
  reviewsInFlight.set(key, review);
  return review;
}
