import { describe, expect, it } from "@jest/globals";
import { estimateBatch, DEFAULT_CHARS_PER_TOKEN } from "../src/estimate.js";
import { parsePricingCard, type PricingCard } from "../src/pricing.js";
import type { TranslationBatchRequest } from "../src/types.js";

const card: PricingCard = parsePricingCard({
  version: "test-1",
  source: "test fixture",
  perMillion: {
    openai: { "gpt-test": { unit: "tokens", input: 1, output: 2 } },
  },
});

function batch(items: Array<{ key: string; text: string }>): TranslationBatchRequest {
  return {
    source_locale: "en",
    target_locale: "es",
    content_type: "platform_strings",
    items,
    term_sheet: [],
    backend_preferences: { provider: "auto", model: "auto" },
  };
}

describe("estimateBatch", () => {
  it("estimates input tokens from the exact prompt the backend would send", () => {
    const estimate = estimateBatch(batch([{ key: "a", text: "Hello" }]), { card });
    // The user prompt contains the batch JSON; the estimate must exceed the
    // raw text's own tokens.
    expect(estimate.inputTokens).toBeGreaterThan(1);
    // Adding 50x more text grows the estimate well past the fixed overhead.
    const bigger = estimateBatch(batch([{ key: "a", text: "Hello".repeat(50) }]), { card });
    expect(bigger.inputTokens).toBeGreaterThan(estimate.inputTokens + 50);
  });

  it("applies the measured output ratio", () => {
    const one = estimateBatch(batch([{ key: "a", text: "Hello world, how are you?" }]), {
      card,
      outputRatio: 0.5,
    });
    expect(one.outputTokens).toBe(Math.ceil(one.inputTokens * 0.5));
  });

  it("caps the output estimate at maxOutputTokens", () => {
    const estimate = estimateBatch(batch([{ key: "a", text: "Hello" }]), {
      card,
      outputRatio: 5,
      maxOutputTokens: 100,
    });
    expect(estimate.outputTokens).toBe(100);
  });

  it("prices the estimate with the given card and model", () => {
    const estimate = estimateBatch(batch([{ key: "a", text: "Hello" }]), {
      card,
      provider: "openai",
      model: "gpt-test",
    });
    expect(estimate.cost.ok).toBe(true);
    if (estimate.cost.ok) {
      // input*1 + output*2 per million, both estimated at ratio 1.
      const perMillion = estimate.inputTokens * 1 + estimate.outputTokens * 2;
      expect(estimate.cost.dollars).toBeCloseTo(perMillion / 1_000_000, 10);
    }
  });

  it("reports unpriced when the model is not in the card", () => {
    const estimate = estimateBatch(batch([{ key: "a", text: "Hello" }]), {
      card,
      provider: "openai",
      model: "gpt-other",
    });
    expect(estimate.cost).toEqual({
      ok: false,
      failure: { kind: "unpriced", reason: "model-not-in-card" },
    });
  });

  it("uses the bundled card and openai defaults when no options are given", () => {
    const estimate = estimateBatch(batch([{ key: "a", text: "Hello" }]));
    expect(estimate.inputTokens).toBe(
      estimateBatch(batch([{ key: "a", text: "Hello" }]), {
        charsPerToken: DEFAULT_CHARS_PER_TOKEN,
      }).inputTokens,
    );
    expect(estimate.cost.ok).toBe(false); // model defaults to null: unpriced
  });

  it("counts the term sheet in the input estimate", () => {
    const withTerms = estimateBatch(
      {
        ...batch([{ key: "a", text: "Access the cluster." }]),
        term_sheet: [
          {
            term: "access",
            options: [
              { option: "acceder", definition: "to connect to a resource" },
            ],
          },
        ],
      },
      { card },
    );
    const without = estimateBatch(
      { ...batch([{ key: "a", text: "Access the cluster." }]), term_sheet: [] },
      { card },
    );
    expect(withTerms.inputTokens).toBeGreaterThan(without.inputTokens);
  });
});
