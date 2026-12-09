import { describe, expect, it } from 'vitest';
import { EMPTY_TOTALS, UsageMeter } from './usage.js';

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
