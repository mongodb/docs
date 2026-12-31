import { describe, expect, it } from "@jest/globals";
import {
  DEFAULT_PRICING,
  costOfUsage,
  parsePricingCard,
  resolveRates,
  type PricingCard,
} from "../src/pricing.js";

const card: PricingCard = parsePricingCard({
  version: "test-1",
  source: "test fixture",
  perMillion: {
    openai: {
      "gpt-test": { unit: "tokens", input: 1, output: 2, cache_read: 0.1, cache_write: 1.25 },
    },
    anthropic: {
      "claude-test": { unit: "tokens", input: 3, output: 15 },
    },
  },
});

describe("parsePricingCard", () => {
  it("validates the bundled card", () => {
    expect(DEFAULT_PRICING.version).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    // The card is sourced from the gateway price cards; the source note must
    // say where it came from (and flag any rate that is still unconfirmed).
    expect(DEFAULT_PRICING.source).toContain("AI Gateway");
    for (const provider of ["openai", "anthropic"]) {
      for (const rates of Object.values(DEFAULT_PRICING.perMillion[provider] ?? {})) {
        expect(rates.input).toBeGreaterThan(0);
        expect(rates.output).toBeGreaterThanOrEqual(0);
      }
    }
  });

  it("rejects a card with a negative rate", () => {
    expect(() =>
      parsePricingCard({
        version: "v",
        source: "s",
        perMillion: { openai: { m: { unit: "tokens", input: -1, output: 2 } } },
      }),
    ).toThrow("input must be a non-negative number");
  });

  it("rejects a wrong unit and a missing output rate", () => {
    expect(() =>
      parsePricingCard({
        version: "v",
        source: "s",
        perMillion: { openai: { m: { unit: "words", input: 1, output: 2 } } },
      }),
    ).toThrow('unit must be "tokens"');
    expect(() =>
      parsePricingCard({
        version: "v",
        source: "s",
        perMillion: { openai: { m: { unit: "tokens", input: 1 } } },
      }),
    ).toThrow("output must be a non-negative number");
  });

  it("rejects a missing version or source", () => {
    expect(() => parsePricingCard({ source: "s", perMillion: {} })).toThrow("version");
    expect(() => parsePricingCard({ version: "v", perMillion: {} })).toThrow("source");
    expect(() => parsePricingCard("nope")).toThrow("must be an object");
  });

  it("ignores unknown extra fields so the card can grow", () => {
    const parsed = parsePricingCard({
      version: "v",
      source: "s",
      perMillion: { openai: { m: { unit: "tokens", input: 1, output: 2, future: true } } },
    });
    expect(parsed.perMillion.openai?.m?.input).toBe(1);
  });
});

describe("resolveRates", () => {
  it("matches a model exactly", () => {
    expect(resolveRates(card, "openai", "gpt-test")?.input).toBe(1);
  });

  it("matches a dated variant by stripping a trailing date suffix", () => {
    expect(resolveRates(card, "openai", "gpt-test-20260101")?.input).toBe(1);
    expect(resolveRates(card, "anthropic", "claude-test-2026-01-01")?.input).toBe(3);
  });

  it("does not match by prefix", () => {
    expect(resolveRates(card, "openai", "gpt-test.1-sol")).toBeUndefined();
    expect(resolveRates(card, "openai", "gpt-test-mini")).toBeUndefined();
    expect(resolveRates(card, "openai", "gpt-test-2026")).toBeUndefined();
  });

  it("returns undefined for an unknown provider, model, or null model", () => {
    expect(resolveRates(card, "nope", "gpt-test")).toBeUndefined();
    expect(resolveRates(card, "openai", "gpt-other")).toBeUndefined();
    expect(resolveRates(card, "openai", null)).toBeUndefined();
  });
});

describe("costOfUsage", () => {
  it("prices token usage without cache fields", () => {
    const result = costOfUsage(card, "openai", "gpt-test", { input: 1_000_000, output: 500_000 });
    expect(result).toEqual({ ok: true, dollars: 1 + 2 * 0.5, version: "test-1" });
  });

  it("bills cached reads at the cache rate in addition to non-cached input", () => {
    // 800k non-cached at $1/M + 200k cached at $0.1/M, output 0.
    const result = costOfUsage(card, "openai", "gpt-test", {
      input: 800_000,
      output: 0,
      cache_read: 200_000,
    });
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.dollars).toBeCloseTo(0.8 + 0.02, 10);
      expect(result.version).toBe("test-1");
    }
  });

  it("bills cache writes in addition to input", () => {
    const result = costOfUsage(card, "openai", "gpt-test", {
      input: 1_000_000,
      output: 0,
      cache_write: 100_000,
    });
    expect(result).toEqual({ ok: true, dollars: 1 + 0.125, version: "test-1" });
  });

  it("falls back to the input rate when the card lists no cache rates", () => {
    const result = costOfUsage(card, "anthropic", "claude-test", {
      input: 1_000_000,
      output: 0,
      cache_read: 400_000,
      cache_write: 100_000,
    });
    // Reads and writes fall back to the $3/M input rate: 1.5M tokens in all.
    expect(result).toEqual({ ok: true, dollars: 3 + 1.2 + 0.3, version: "test-1" });
  });

  it("does not multiply input for retry attempts", () => {
    const result = costOfUsage(card, "openai", "gpt-test", {
      input: 1_000_000,
      output: 500_000,
      attempts: 2,
    } as Parameters<typeof costOfUsage>[3]);
    expect(result).toEqual({ ok: true, dollars: 1 + 1, version: "test-1" });
  });

  it("reports unpriced instead of free for a missing model or provider", () => {
    const missingModel = costOfUsage(card, "openai", "gpt-other", { input: 10, output: 10 });
    expect(missingModel).toEqual({
      ok: false,
      failure: { kind: "unpriced", reason: "model-not-in-card" },
    });
    const missingProvider = costOfUsage(card, "stub", "stub-v1", { input: 10, output: 10 });
    expect(missingProvider).toEqual({
      ok: false,
      failure: { kind: "unpriced", reason: "provider-not-in-card" },
    });
  });
});
