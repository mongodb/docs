import {
  ANTHROPIC_DEFAULTS,
  extractAnthropicText,
  extractAnthropicUsage,
  extractOpenAiUsage,
  extractOutputText,
} from '@mongodb-docs/translation-service';
import { judgeFormatFor, type JudgeOptions } from '../judge/judge.js';
import { judgeUsage } from '../../usage.js';
import {
  PT_REVIEW_CATEGORIES,
  PT_REVIEW_RESPONSE_SCHEMA,
  PT_REVIEW_SYSTEM_PROMPT,
  buildReviewPrompt,
  type ReviewCategory,
} from './prompt.js';

export const UNCOUNTED_CATEGORY = 'person_inconsistency';

export type ScoredCategory = Exclude<ReviewCategory, typeof UNCOUNTED_CATEGORY>;

/** The reviewed pages flag about 1 error per 1,000 characters; a divisor of 4 keeps them well above 0. */
export const PT_REVIEW_DIVISOR = 4;

const GROUNDING_WINDOW = 2;
const DEFAULT_REPEATS = 3;

export interface ReviewFinding {
  category: ReviewCategory;
  line: number;
  quote: string;
  suggestion: string;
  explanation: string;
}

export interface ReviewResult {
  findings: ReviewFinding[];
  dropped: number;
  totals: number[];
  lineMap: number[];
  proseChars: number;
  rationale: string;
}

interface PreparedPage {
  numbered: string;
  lines: string[];
  lineMap: number[];
  proseChars: number;
}

function replaceCodeBlocks(text: string): {
  lines: string[];
  lineMap: number[];
  proseChars: number;
} {
  const out: string[] = [];
  const lineMap: number[] = [];
  let proseChars = 0;
  let inFence = false;
  let bodyLines = 0;
  let bodyStart = 0;
  const closeBody = () => {
    out.push(`[code block: ${bodyLines} lines elided]`);
    lineMap.push(bodyStart);
    bodyLines = 0;
  };
  text.split('\n').forEach((line, i) => {
    const originalLine = i + 1;
    const isFence = line.trimStart().startsWith('```');
    if (isFence && !inFence) {
      inFence = true;
      bodyStart = originalLine + 1;
      out.push(line);
      lineMap.push(originalLine);
    } else if (isFence) {
      closeBody();
      inFence = false;
      out.push(line);
      lineMap.push(originalLine);
    } else if (inFence) {
      bodyLines++;
    } else {
      out.push(line);
      lineMap.push(originalLine);
      proseChars += line.length;
    }
  });
  if (inFence) closeBody();
  return { lines: out, lineMap, proseChars };
}

export function prepareForReview(output: string): PreparedPage {
  const { lines, lineMap, proseChars } = replaceCodeBlocks(output);
  const numbered = lines
    .map((line, i) => `L${String(i + 1).padStart(4, '0')}| ${line}`)
    .join('\n');
  return { numbered, lines, lineMap, proseChars };
}

function normalizeQuote(quote: string): string {
  return quote.trim().toLowerCase().replace(/\s+/g, ' ');
}

function dedupeFindings(findings: readonly ReviewFinding[]): ReviewFinding[] {
  const seen = new Set<string>();
  return findings.filter((f) => {
    const key = `${f.line}|${normalizeQuote(f.quote)}`;
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

interface FindingCluster {
  first: ReviewFinding;
  quote: string;
  repeatsSeen: Set<number>;
  categories: Map<ReviewCategory, number>;
}

function selectMajorityFindings(repeatFindings: readonly ReviewFinding[][]): ReviewFinding[] {
  const clusters: FindingCluster[] = [];
  repeatFindings.forEach((findings, repeat) => {
    for (const finding of findings) {
      const quote = normalizeQuote(finding.quote);
      const cluster = clusters.find(
        (c) =>
          c.quote === quote &&
          Math.abs(c.first.line - finding.line) <= 1 &&
          !c.repeatsSeen.has(repeat),
      );
      if (cluster) {
        cluster.repeatsSeen.add(repeat);
        cluster.categories.set(finding.category, (cluster.categories.get(finding.category) ?? 0) + 1);
      } else {
        clusters.push({
          first: finding,
          quote,
          repeatsSeen: new Set([repeat]),
          categories: new Map([[finding.category, 1]]),
        });
      }
    }
  });
  const needed = Math.floor(repeatFindings.length / 2) + 1;
  return clusters
    .filter((c) => c.repeatsSeen.size >= needed)
    .map((c) => {
      let category = c.first.category;
      let best = 0;
      for (const [candidate, count] of c.categories) {
        if (count > best) {
          best = count;
          category = candidate;
        }
      }
      return { ...c.first, category };
    })
    .sort((a, b) => a.line - b.line);
}

export function isGrounded(finding: ReviewFinding, lines: readonly string[]): boolean {
  if (!finding.quote || finding.line < 1) return false;
  const from = Math.max(0, finding.line - 1 - GROUNDING_WINDOW);
  const to = Math.min(lines.length, finding.line + GROUNDING_WINDOW);
  return lines.slice(from, to).some((line) => line.includes(finding.quote));
}

function buildReviewRequest(source: string, numbered: string, opts: JudgeOptions): string {
  const prompt = buildReviewPrompt(replaceCodeBlocks(source).lines.join('\n'), numbered);
  if (judgeFormatFor(opts.model) === 'messages') {
    return JSON.stringify({
      model: opts.model,
      max_tokens: opts.maxTokens ?? ANTHROPIC_DEFAULTS.maxTokens,
      system: PT_REVIEW_SYSTEM_PROMPT,
      messages: [{ role: 'user', content: prompt }],
      output_config: { format: { type: 'json_schema', schema: PT_REVIEW_RESPONSE_SCHEMA } },
    });
  }
  return JSON.stringify({
    model: opts.model,
    input: [
      { role: 'system', content: [{ type: 'input_text', text: PT_REVIEW_SYSTEM_PROMPT }] },
      { role: 'user', content: [{ type: 'input_text', text: prompt }] },
    ],
    text: {
      format: {
        type: 'json_schema',
        name: 'pt_review_response',
        schema: PT_REVIEW_RESPONSE_SCHEMA,
        strict: true,
      },
    },
  });
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}

function parseFindings(value: unknown): ReviewFinding[] {
  if (!Array.isArray(value)) throw new Error('Review output had no findings array');
  return value.map((item, i) => {
    if (!isRecord(item)) throw new Error(`Review finding ${i} was not an object`);
    const category = item['category'];
    if (!(PT_REVIEW_CATEGORIES as readonly unknown[]).includes(category)) {
      throw new Error(`Review finding ${i} had an unknown category: ${String(category)}`);
    }
    const toText = (v: unknown) => (typeof v === 'string' ? v : '');
    return {
      category: category as ReviewCategory,
      line: typeof item['line'] === 'number' ? item['line'] : 0,
      quote: toText(item['quote']),
      suggestion: toText(item['suggestion']),
      explanation: toText(item['explanation']),
    };
  });
}

async function runReviewOnce(
  source: string,
  prepared: PreparedPage,
  opts: JudgeOptions,
): Promise<{ findings: ReviewFinding[]; rationale: string }> {
  const { raw, attempts } = await opts.transport(buildReviewRequest(source, prepared.numbered, opts));
  let envelope: unknown;
  try {
    envelope = JSON.parse(raw);
  } catch {
    throw new Error('Review response body was not valid JSON');
  }
  const isMessages = judgeFormatFor(opts.model) === 'messages';
  const usage = isMessages ? extractAnthropicUsage(envelope) : extractOpenAiUsage(envelope);
  judgeUsage.add(usage !== undefined && attempts !== undefined ? { ...usage, attempts } : usage);
  const outputText = isMessages ? extractAnthropicText(envelope) : extractOutputText(envelope);
  let parsed: unknown;
  try {
    parsed = JSON.parse(outputText);
  } catch {
    throw new Error('Review output text was not valid JSON');
  }
  if (!isRecord(parsed)) throw new Error('Review output was not a JSON object');
  return {
    findings: parseFindings(parsed['findings']),
    rationale: typeof parsed['rationale'] === 'string' ? parsed['rationale'] : '',
  };
}

export async function evaluatePage(
  input: { source: string; output: string },
  opts: JudgeOptions,
  repeats: number = DEFAULT_REPEATS,
): Promise<ReviewResult> {
  const prepared = prepareForReview(input.output);
  const settled = await Promise.allSettled(
    Array.from({ length: repeats }, () => runReviewOnce(input.source, prepared, opts)),
  );
  const runs = settled.flatMap((s) => (s.status === 'fulfilled' ? [s.value] : []));
  const failure = settled.find((s): s is PromiseRejectedResult => s.status === 'rejected');
  if (failure && runs.length < Math.floor(repeats / 2) + 1) throw failure.reason;
  const grounded = runs.map((run) => {
    const kept = run.findings.filter((f) => isGrounded(f, prepared.lines));
    return { findings: dedupeFindings(kept), ungrounded: run.findings.length - kept.length };
  });
  const ungroundedTotal = grounded.reduce((sum, g) => sum + g.ungrounded, 0);
  return {
    findings: selectMajorityFindings(grounded.map((g) => g.findings)),
    dropped: Math.round(ungroundedTotal / runs.length),
    totals: grounded.map((g) => g.findings.length),
    lineMap: prepared.lineMap,
    proseChars: prepared.proseChars,
    rationale: runs[0]?.rationale ?? '',
  };
}

const REPORTED_CATEGORIES = {
  missing_article_or_noun: ['missing_article', 'missing_classifier_noun'],
  english_word_order: ['english_word_order'],
  operator_as_verb: ['operator_as_verb'],
  over_application: ['over_application'],
} satisfies Record<string, readonly ScoredCategory[]>;

export type ReportedCategory = keyof typeof REPORTED_CATEGORIES;

export interface ReviewScores {
  pt_review: number | null;
  flaggedErrors: number;
  flaggedErrorsPer1000Chars: number;
  byCategory: Record<ReportedCategory, number>;
}

const SCORED_CATEGORIES = PT_REVIEW_CATEGORIES.filter(
  (c): c is ScoredCategory => c !== UNCOUNTED_CATEGORY,
);

function toScore(flaggedErrorsPer1000Chars: number): number {
  return Math.max(0, 1 - flaggedErrorsPer1000Chars / PT_REVIEW_DIVISOR);
}

export function scoreReview(findings: readonly ReviewFinding[], proseChars: number): ReviewScores {
  const kchars = proseChars / 1000;
  const toDensity = (count: number) => (kchars > 0 ? count / kchars : 0);
  const count = (c: ScoredCategory) => findings.filter((f) => f.category === c).length;
  const flaggedErrors = SCORED_CATEGORIES.reduce((sum, c) => sum + count(c), 0);
  const flaggedErrorsPer1000Chars = toDensity(flaggedErrors);
  return {
    pt_review: proseChars > 0 ? toScore(flaggedErrorsPer1000Chars) : null,
    flaggedErrors,
    flaggedErrorsPer1000Chars,
    byCategory: Object.fromEntries(
      Object.entries(REPORTED_CATEGORIES).map(([reported, members]) => [
        reported,
        toScore(toDensity(members.reduce((sum, c) => sum + count(c), 0))),
      ]),
    ) as Record<ReportedCategory, number>,
  };
}
