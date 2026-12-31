import { describe, expect, it } from 'vitest';
import { parsePricingCard } from '@mongodb-docs/translation-service';
import { EMPTY_TOTALS, UsageMeter } from './usage.js';

const card = parsePricingCard({
  version: 'test-1',
  source: 'test fixture',
  perMillion: { openai: { m: { unit: 'tokens', input: 1, output: 2 } } },
});

describe('UsageMeter', () => {
  it('accumulates input/output/cache tokens and default attempts', () => {
    const meter = new UsageMeter();
    meter.add({ input: 100, output: 40 });
    meter.add({ input: 200, output: 60, cache_read: 150, cache_write: 25, attempts: 2 });
    expect(meter.totals()).toEqual({
      input: 300,
      output: 100,
      cache_read: 150,
      cache_write: 25,
      attempts: 3,
      calls: 2,
      calls_with_usage: 2,
    });
  });

  it('counts calls without usage separately from accounted calls', () => {
    const meter = new UsageMeter();
    meter.add({ input: 10, output: 5 });
    meter.add(undefined);
    expect(meter.totals()).toEqual({
      ...EMPTY_TOTALS,
      input: 10,
      output: 5,
      attempts: 1,
      calls: 2,
      calls_with_usage: 1,
    });
  });

  it('returns independent copies so callers cannot mutate the running totals', () => {
    const meter = new UsageMeter();
    meter.add({ input: 10, output: 5 });
    const totals = meter.totals();
    totals.input = 999;
    expect(meter.totals().input).toBe(10);
  });
});

describe('UsageMeter pricing', () => {
  it('prices calls when configured and accumulates dollars with the card version', () => {
    const meter = new UsageMeter({ card, provider: 'openai', model: 'm' });
    meter.add({ input: 1_000_000, output: 1_000_000 });
    meter.add({ input: 500_000, output: 0 });
    expect(meter.cost()).toEqual({ dollars: 3 + 0.5, version: 'test-1', failures: [] });
  });

  it('reports unpriced calls in cost failures instead of free dollars', () => {
    const meter = new UsageMeter({ card, provider: 'openai', model: 'other' });
    meter.add({ input: 10, output: 5 });
    expect(meter.cost()).toEqual({
      dollars: 0,
      version: null,
      failures: [{ kind: 'unpriced', reason: 'model-not-in-card' }],
    });
  });

  it('mixes priced dollars with a visible failure when only some calls priced', () => {
    const meter = new UsageMeter({ card, provider: 'openai', model: 'm' });
    meter.add({ input: 1_000_000, output: 0 });
    // Reconfigure mid-run, as a model swap would: further calls are unpriced.
    meter.configure({ card, provider: 'openai', model: 'other' });
    meter.add({ input: 10, output: 5 });
    const cost = meter.cost();
    expect(cost.dollars).toBe(1);
    expect(cost.version).toBe('test-1');
    expect(cost.failures).toEqual([{ kind: 'unpriced', reason: 'model-not-in-card' }]);
  });

  it('carries no cost when never configured to price', () => {
    const meter = new UsageMeter();
    meter.add({ input: 10, output: 5 });
    expect(meter.cost()).toEqual({ dollars: 0, version: null, failures: [] });
  });
});
