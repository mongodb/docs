import type { Usage } from '@mongodb-docs/translation-service';

export interface UsageTotals {
  input: number;
  output: number;
  cache_read: number;
  cache_write: number;
  attempts: number;
  calls: number;
  calls_with_usage: number;
}

export const EMPTY_TOTALS: UsageTotals = {
  input: 0,
  output: 0,
  cache_read: 0,
  cache_write: 0,
  attempts: 0,
  calls: 0,
  calls_with_usage: 0,
};

/**
 * Accumulates provider-reported Usage records across a run. `attempts`
 * defaults to 1 per record so a total over un-retried calls equals the call
 * count; `calls` counts every add() regardless of whether usage was
 * reported, so the ratio of calls_with_usage to calls shows how complete
 * the accounting is.
 */
export class UsageMeter {
  #totals: UsageTotals = { ...EMPTY_TOTALS };

  add(usage: Usage | undefined): void {
    this.#totals.calls++;
    if (usage === undefined) return;
    this.#totals.calls_with_usage++;
    this.#totals.input += usage.input;
    this.#totals.output += usage.output;
    this.#totals.cache_read += usage.cache_read ?? 0;
    this.#totals.cache_write += usage.cache_write ?? 0;
    this.#totals.attempts += usage.attempts ?? 1;
  }

  totals(): UsageTotals {
    return { ...this.#totals };
  }
}

/** Shared meter for the judge calls of one eval process. */
export const judgeUsage = new UsageMeter();
