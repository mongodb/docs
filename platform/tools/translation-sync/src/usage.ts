import type { Usage } from '@mongodb-docs/translation-service';
import type { FileUsage } from './types.js';

export const EMPTY_FILE_USAGE: FileUsage = {
  input: 0,
  output: 0,
  cache_read: 0,
  cache_write: 0,
  attempts: 0,
  calls: 0,
  calls_with_usage: 0,
};

/** A bucket that accumulates the usage of calls made while it is current. */
export class UsageBucket {
  totals: FileUsage = { ...EMPTY_FILE_USAGE };

  add(usage: Usage | undefined): void {
    this.totals.calls++;
    if (usage === undefined) return;
    this.totals.calls_with_usage++;
    this.totals.input += usage.input;
    this.totals.output += usage.output;
    this.totals.cache_read += usage.cache_read ?? 0;
    this.totals.cache_write += usage.cache_write ?? 0;
    this.totals.attempts += usage.attempts ?? 1;
  }
}

export function mergeFileUsage(into: FileUsage, from: FileUsage): FileUsage {
  into.calls += from.calls;
  into.calls_with_usage += from.calls_with_usage;
  into.input += from.input;
  into.output += from.output;
  into.cache_read += from.cache_read;
  into.cache_write += from.cache_write;
  into.attempts += from.attempts;
  return into;
}
