import fs from 'node:fs';
import path from 'node:path';
import type { TranslateResponse, TranslationWarning } from '@mongodb-docs/translation-service';

export type WarningsHandler = (
  warnings: Record<string, TranslationWarning[]>,
  meta: TranslateResponse['meta'],
) => void;

export interface WarningLine extends TranslationWarning {
  at: string;
  locale: string;
  provider: string;
  model: string;
  file: string;
  key: string;
  direction: 'reduced' | 'increased' | 'written out';
}

const DIRECTIONS: Record<TranslationWarning['code'], WarningLine['direction']> = {
  PLACEHOLDER_COUNT_REDUCED: 'reduced',
  PLACEHOLDER_COUNT_INCREASED: 'increased',
  PLACEHOLDER_WRITTEN_OUT: 'written out',
};

/** The change in words; a written-out term carries the spelling the translator used. */
export function describeChange(line: Pick<WarningLine, 'direction' | 'written'>): string {
  return line.written === undefined ? line.direction : `${line.direction} as "${line.written}"`;
}

/**
 * Appends each warning as one JSON line, as it happens, so a run that later
 * crashes keeps what it found. A file is retried as a whole when a paragraph
 * fails, so within one run identical lines are written once. A later run that
 * translates the file again is a new observation and records it again.
 */
export class WarningsLog {
  count = 0;
  private readonly seen = new Set<string>();
  private reportedFailure = false;

  constructor(
    private readonly filePath: string | undefined,
    private readonly locale: string,
    private readonly now: () => Date = () => new Date(),
    private readonly log?: (line: string) => void,
  ) {}

  /** A handler that attributes every warning it receives to `file`. */
  forFile(file: string): WarningsHandler {
    return (warnings, meta) => {
      for (const [key, entries] of Object.entries(warnings)) {
        for (const warning of entries) this.add(file, key, warning, meta);
      }
    };
  }

  private add(
    file: string,
    key: string,
    warning: TranslationWarning,
    meta: TranslateResponse['meta'],
  ): void {
    const identity = JSON.stringify([file, key, warning.code, warning.term, warning.source, warning.translated]);
    if (this.seen.has(identity)) return;
    this.seen.add(identity);
    this.count++;
    const direction = DIRECTIONS[warning.code];
    try {
      this.log?.(`WARN ${file} ${key}: "${warning.term}" ${warning.found}/${warning.expected} (${describeChange({ ...warning, direction })})`);
      this.write({
        at: this.now().toISOString(),
        locale: this.locale,
        provider: meta.provider,
        model: meta.model,
        file,
        key,
        direction,
        ...warning,
      });
    } catch (error) {
      this.reportFailureOnce(error);
    }
  }

  private write(line: WarningLine): void {
    if (this.filePath === undefined) return;
    fs.mkdirSync(path.dirname(this.filePath), { recursive: true });
    fs.appendFileSync(this.filePath, `${JSON.stringify(line)}\n`);
  }

  /** Recording a warning must never fail the translation it describes. */
  private reportFailureOnce(error: unknown): void {
    if (this.reportedFailure) return;
    this.reportedFailure = true;
    const reason = error instanceof Error ? error.message : String(error);
    process.stderr.write(`warnings: could not record a translation warning, later ones may be lost: ${reason}\n`);
  }
}
