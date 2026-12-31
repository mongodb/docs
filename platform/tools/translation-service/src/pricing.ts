/**
 * Pricing card and cost math.
 *
 * Converts the usage a backend reported (tokens) into dollars.
 * The card is a versioned JSON file so a rate change is a reviewed edit, not
 * a code change; every computed cost records which version priced it. Rates
 * are copied from the AI Gateway model dashboard — see the README's Pricing
 * section for what that does and does not confirm.
 */
import bundled from "./pricing.json" with { type: "json" };

/** Price in dollars per million units. `usage.input` excludes cached tokens, so each token is billed at exactly one of the input, cache-read or cache-write rates. */
export interface UsageRates {
  unit: "tokens";
  input: number;
  output: number;
  /** $/1M cache-read units; billed for cache-read tokens, which are not in `input`. Falls back to `input`. */
  cache_read?: number;
  /** $/1M cache-write units; billed for cache-write tokens, which are not in `input`. Falls back to `input`. */
  cache_write?: number;
}

/** One provider's model -> rates. */
export type ProviderRates = Record<string, UsageRates>;

/** The pricing card: a version, a source note, and rates per provider/model. */
export interface PricingCard {
  version: string;
  source: string;
  perMillion: Record<string, ProviderRates>;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function parseRates(value: unknown, at: string): UsageRates {
  if (!isRecord(value)) throw new Error(`${at} must be an object`);
  if (value.unit !== "tokens") throw new Error(`${at}.unit must be "tokens"`);
  const rate = (key: string): number => {
    const raw = value[key];
    if (typeof raw !== "number" || !Number.isFinite(raw) || raw < 0) {
      throw new Error(`${at}.${key} must be a non-negative number`);
    }
    return raw;
  };
  const optionalRate = (key: string): number | undefined => {
    const raw = value[key];
    return raw === undefined ? undefined : rate(key);
  };
  const cacheRead = optionalRate("cache_read");
  const cacheWrite = optionalRate("cache_write");
  return {
    unit: "tokens",
    input: rate("input"),
    output: rate("output"),
    ...(cacheRead !== undefined ? { cache_read: cacheRead } : {}),
    ...(cacheWrite !== undefined ? { cache_write: cacheWrite } : {}),
  };
}

/**
 * Validate an untrusted card. Throws on the first structural problem found;
 * unknown extra fields are ignored so the file can grow without breaking
 * older readers.
 */
export function parsePricingCard(value: unknown, at = "pricing card"): PricingCard {
  if (!isRecord(value)) throw new Error(`${at} must be an object`);
  if (typeof value.version !== "string" || value.version.trim() === "") {
    throw new Error(`${at}.version must be a non-empty string`);
  }
  if (typeof value.source !== "string" || value.source.trim() === "") {
    throw new Error(`${at}.source must be a non-empty string`);
  }
  if (!isRecord(value.perMillion)) {
    throw new Error(`${at}.perMillion must be an object`);
  }
  const perMillion: Record<string, ProviderRates> = {};
  for (const [provider, models] of Object.entries(value.perMillion)) {
    if (!isRecord(models)) throw new Error(`${at}.perMillion.${provider} must be an object`);
    const rates: ProviderRates = {};
    for (const [model, entry] of Object.entries(models)) {
      rates[model] = parseRates(entry, `${at}.perMillion.${provider}.${model}`);
    }
    perMillion[provider] = rates;
  }
  return { version: value.version, source: value.source, perMillion };
}

/** The card bundled with the service. */
export const DEFAULT_PRICING: PricingCard = parsePricingCard(bundled, "pricing.json");

const DATE_SUFFIX = /-(?:\d{8}|\d{4}-\d{2}-\d{2})$/;

/**
 * Look up a model's rates. The provider must match the backend's `name`
 * (the `meta.provider` a run recorded), and the model must match exactly or
 * after stripping a trailing date suffix (`-YYYYMMDD` or `-YYYY-MM-DD`):
 * `claude-sonnet-5-5-20260101` resolves to the `claude-sonnet-5-5` entry.
 * Unpriced models return undefined so callers report "unpriced" rather than
 * free.
 */
export function resolveRates(
  card: PricingCard,
  provider: string,
  model: string | null,
): UsageRates | undefined {
  if (model === null) return undefined;
  const models = card.perMillion[provider];
  if (models === undefined) return undefined;
  if (models[model] !== undefined) return models[model];
  return models[model.replace(DATE_SUFFIX, "")];
}

/**
 * Why a cost could not be computed. An unpriced model reads as "not known",
 * never as free.
 */
export type CostFailure = {
  kind: "unpriced";
  reason: "model-not-in-card" | "provider-not-in-card";
};

/**
 * Cost of one call's usage: `ok` holds the dollars and the pricing version,
 * `failed` explains why no dollar figure exists. `usage.input` is the
 * non-cached input: cache reads are billed at `cache_read` and cache writes
 * at `cache_write`, both in addition to it, so each backend's usage parser
 * must exclude cached tokens from `input`. Retries are not priced: a retried
 * call reports usage only for its final attempt, and most failed attempts
 * (429s, 5xxs, network errors) are not billed.
 */
export type CostResult =
  | { ok: true; dollars: number; version: string }
  | { ok: false; failure: CostFailure };

export function costOfUsage(
  card: PricingCard,
  provider: string,
  model: string | null,
  usage: { input: number; output: number; cache_read?: number; cache_write?: number },
): CostResult {
  const rates = resolveRates(card, provider, model);
  if (rates === undefined) {
    return {
      ok: false,
      failure: {
        kind: "unpriced",
        reason: card.perMillion[provider] === undefined ? "provider-not-in-card" : "model-not-in-card",
      },
    };
  }

  const inputDollars = usage.input * rates.input;
  const readDollars = (usage.cache_read ?? 0) * (rates.cache_read ?? rates.input);
  const writeDollars = (usage.cache_write ?? 0) * (rates.cache_write ?? rates.input);
  const outputDollars = usage.output * rates.output;
  return {
    ok: true,
    dollars: (inputDollars + readDollars + writeDollars + outputDollars) / 1_000_000,
    version: card.version,
  };
}
