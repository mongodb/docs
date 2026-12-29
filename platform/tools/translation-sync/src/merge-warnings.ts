import fs from 'node:fs';
import path from 'node:path';
import { describeChange, type WarningLine } from './warnings.js';

export const WARNINGS_DIR = 'warnings';
const SUMMARY_ROW_LIMIT = 100;

export interface MergeWarningsOptions {
  /** Per-shard and TOC JSONL files; missing files are skipped. */
  files: string[];
  targetRoot: string;
  runId: string;
  now: Date;
}

export interface MergeWarningsResult {
  /** Path relative to the target root, or null when there were no warnings. */
  written: string | null;
  count: number;
  /** Lines that were not valid warning records, such as a line cut off by a killed shard. */
  skipped: number;
  markdown: string;
}

/** `2026-12-17T15:30:45.123Z` as `20261217T153045Z`, so names sort by time and hold no colons. */
export function timestampStamp(now: Date): string {
  return now.toISOString().replace(/\.\d+Z$/, 'Z').replace(/[-:]/g, '');
}

function escapeCell(text: string): string {
  return text.replace(/\|/g, '\\|').replace(/\r?\n/g, ' ');
}

function skippedNote(skipped: number): string[] {
  return skipped > 0 ? ['', `${skipped} unreadable line(s) were skipped, probably from a shard that stopped mid-write.`] : [];
}

function parseLine(line: string): WarningLine | undefined {
  try {
    const parsed: unknown = JSON.parse(line);
    return typeof parsed === 'object' && parsed !== null && !Array.isArray(parsed) ? (parsed as WarningLine) : undefined;
  } catch {
    return undefined;
  }
}

export function summarize(lines: WarningLine[], written: string, skipped = 0): string {
  const rows = lines.slice(0, SUMMARY_ROW_LIMIT).map(
    (line) =>
      `| \`${escapeCell(line.file)}\` | \`${escapeCell(line.key)}\` | ${escapeCell(line.term)} | ${escapeCell(describeChange(line))} | ${line.found}/${line.expected} |`,
  );
  const more = lines.length - rows.length;
  return [
    `### Translation warnings (${lines.length})`,
    '',
    `Translations accepted with a protected term used a different number of times than the English, or written out as a word in place of its token. Full detail is in \`${written}\`.`,
    '',
    '| File | Key | Term | Change | Found/expected |',
    '|---|---|---|---|---|',
    ...rows,
    ...(more > 0 ? ['', `${more} more in the file.`] : []),
    ...skippedNote(skipped),
    '',
  ].join('\n');
}

export function mergeWarnings(options: MergeWarningsOptions): MergeWarningsResult {
  const kept: { raw: string; line: WarningLine }[] = [];
  let skipped = 0;
  for (const file of options.files) {
    if (!fs.existsSync(file)) continue;
    for (const raw of fs.readFileSync(file, 'utf8').split('\n')) {
      if (raw.trim() === '') continue;
      const line = parseLine(raw);
      if (line === undefined) skipped++;
      else kept.push({ raw, line });
    }
  }
  if (kept.length === 0) {
    return { written: null, count: 0, skipped, markdown: skipped > 0 ? `${skippedNote(skipped).join('\n').trimStart()}\n` : '' };
  }

  const written = `${WARNINGS_DIR}/${timestampStamp(options.now)}-${options.runId}.jsonl`;
  const dest = path.join(options.targetRoot, written);
  fs.mkdirSync(path.dirname(dest), { recursive: true });
  fs.writeFileSync(dest, `${kept.map(({ raw }) => raw).join('\n')}\n`);
  return {
    written,
    count: kept.length,
    skipped,
    markdown: summarize(
      kept.map(({ line }) => line),
      written,
      skipped,
    ),
  };
}
