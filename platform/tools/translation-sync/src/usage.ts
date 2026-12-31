import type { MeteredCall } from './batch.js';
import type { FileUsage } from './types.js';

export const EMPTY_FILE_USAGE: FileUsage = {
  input: 0,
  output: 0,
  cache_read: 0,
  cache_write: 0,
  attempts: 0,
  calls: 0,
  calls_with_usage: 0,
  cost_dollars: 0,
  cost_version: null,
  unpriced_calls: 0,
};

/** A bucket that accumulates the usage and cost of calls made while it is current. */
export class UsageBucket {
  totals: FileUsage = { ...EMPTY_FILE_USAGE };

  add(call: MeteredCall): void {
    this.totals.calls++;
    if (call.usage === undefined) return;
    this.totals.calls_with_usage++;
    this.totals.input += call.usage.input;
    this.totals.output += call.usage.output;
    this.totals.cache_read += call.usage.cache_read ?? 0;
    this.totals.cache_write += call.usage.cache_write ?? 0;
    this.totals.attempts += call.usage.attempts ?? 1;
    if (call.cost === undefined) return;
    if (call.cost.ok) {
      this.totals.cost_dollars += call.cost.dollars;
      this.totals.cost_version = call.cost.version;
    } else {
      this.totals.unpriced_calls++;
    }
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
  into.cost_dollars += from.cost_dollars;
  into.cost_version = from.cost_version ?? into.cost_version;
  into.unpriced_calls += from.unpriced_calls;
  return into;
}
