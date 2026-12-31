import {
  costOfUsage,
  type CostFailure,
  type PricingCard,
  type Usage,
} from '@mongodb-docs/translation-service';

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
 * the accounting is. Pricing is configured per provider+model and applies
 * to every add() from then on; each record is priced per-call because cache
 * fields only make sense per call. Retry attempts are counted but not priced.
 */
export class UsageMeter {
  #totals: UsageTotals = { ...EMPTY_TOTALS };
  #cost: CostTotals = { dollars: 0, version: null, failures: [] };
  #pricing: { card: PricingCard; provider: string; model: string | null } | undefined;

  constructor(pricing?: { card: PricingCard; provider: string; model: string | null }) {
    this.#pricing = pricing;
  }

  configure(pricing: { card: PricingCard; provider: string; model: string | null }): void {
    this.#pricing = pricing;
  }

  add(usage: Usage | undefined): void {
    this.#totals.calls++;
    if (usage === undefined) return;
    this.#totals.calls_with_usage++;
    this.#totals.input += usage.input;
    this.#totals.output += usage.output;
    this.#totals.cache_read += usage.cache_read ?? 0;
    this.#totals.cache_write += usage.cache_write ?? 0;
    this.#totals.attempts += usage.attempts ?? 1;
    if (this.#pricing !== undefined) {
      const cost = costOfUsage(this.#pricing.card, this.#pricing.provider, this.#pricing.model, usage);
      if (cost.ok) {
        this.#cost.dollars += cost.dollars;
        this.#cost.version = cost.version;
      } else if (
        !this.#cost.failures.some((f) => f.kind === cost.failure.kind && f.reason === cost.failure.reason)
      ) {
        this.#cost.failures.push(cost.failure);
      }
    }
  }

  totals(): UsageTotals {
    return { ...this.#totals };
  }

  cost(): CostTotals {
    return { ...this.#cost, failures: [...this.#cost.failures] };
  }
}

/** Shared meter for the judge calls of one eval process. */
export const judgeUsage = new UsageMeter();

/** Measured spend: priced dollars when a model is in the card, and why not otherwise. */
export interface CostTotals {
  dollars: number;
  /** Pricing card version that produced the dollars; null when nothing priced. */
  version: string | null;
  /** Calls whose usage could not be priced, deduplicated by kind+reason. */
  failures: CostFailure[];
}
