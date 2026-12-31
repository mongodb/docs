import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { parsePricingCard } from '@mongodb-docs/translation-service';
import { loadConfig } from '../config.js';
import { newRunId, writeManifest, readManifest, setStage, setTranslator, mergeTranslatorMeta, readManifestLatest } from './manifest.js';

function tmpCfg() {
  const cfg = loadConfig({});
  cfg.dataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'te-'));
  return cfg;
}

describe('manifest', () => {
  it('round-trips a manifest and tracks stage status', () => {
    const cfg = tmpCfg();
    const id = newRunId();
    writeManifest(cfg, 'atlas', id, {
      project: 'atlas',
      runId: id,
      locales: ['es'],
      pages: [],
      translatable: { pages: [], includes: [], substitutions: [] },
      stages: {},
    });
    setStage(cfg, 'atlas', id, 'resolve', 'done');
    const m = readManifest(cfg, 'atlas', id);
    expect(m.stages.resolve!.status).toBe('done');
    expect(m.stages.resolve!.at).toBeTruthy();
  });

  it('records the translator on the manifest', () => {
    const cfg = tmpCfg();
    writeManifest(cfg, 'atlas', 'r', {
      project: 'atlas',
      runId: 'r',
      locales: ['es'],
      pages: [],
      translatable: { pages: [], includes: [], substitutions: [] },
      stages: {},
    });
    setTranslator(cfg, 'atlas', 'r', { provider: 'stub', model: null });
    expect(readManifest(cfg, 'atlas', 'r').translator).toEqual({
      provider: 'stub',
      model: null,
    });
  });

  it('records usage totals on the manifest when given', () => {
    const cfg = tmpCfg();
    writeManifest(cfg, 'atlas', 'r', {
      project: 'atlas', runId: 'r', locales: ['es'], pages: [],
      translatable: { pages: [], includes: [], substitutions: [] },
      stages: {},
    });
    setTranslator(cfg, 'atlas', 'r', {
      provider: 'openai',
      model: 'gpt-5.5',
      usage: {
        input: 300, output: 100, cache_read: 0, cache_write: 0,
        attempts: 3, calls: 2, calls_with_usage: 2,
      },
      cost: { dollars: 1.25, version: '2026-12-09', failures: [] },
    });
    expect(readManifest(cfg, 'atlas', 'r').translator!.usage).toEqual({
      input: 300, output: 100, cache_read: 0, cache_write: 0,
      attempts: 3, calls: 2, calls_with_usage: 2,
    });
    expect(readManifest(cfg, 'atlas', 'r').translator!.cost).toEqual({
      dollars: 1.25,
      version: '2026-12-09',
      failures: [],
    });
  });
});

describe('mergeTranslatorMeta', () => {
  it('records the provider and model alongside the summed usage', () => {
    expect(mergeTranslatorMeta('stub', null, [{}, {}])).toEqual({
      provider: 'stub',
      model: null,
      usage: { input: 0, output: 0, cache_read: 0, cache_write: 0, attempts: 0, calls: 2, calls_with_usage: 0 },
      cost: { dollars: 0, version: null, failures: [] },
    });
  });

  it('sums reported usage across calls and counts calls without usage', () => {
    const record = mergeTranslatorMeta('openai', 'gpt-5.5', [
      { usage: { input: 100, output: 40 } },
      { usage: { input: 200, output: 60, cache_read: 150, attempts: 2 } },
      {},
    ]);
    expect(record.usage).toEqual({
      input: 300,
      output: 100,
      cache_read: 150,
      cache_write: 0,
      attempts: 3,
      calls: 3,
      calls_with_usage: 2,
    });
  });

  it('prices each call as it merges and records the card version', () => {
    const card = parsePricingCard({
      version: 'test-1',
      source: 'test fixture',
      perMillion: { openai: { 'gpt-priced': { unit: 'tokens', input: 1, output: 2 } } },
    });
    const record = mergeTranslatorMeta('openai', 'gpt-priced', [{ usage: { input: 1_000_000, output: 1_000_000 } }], card);
    expect(record.cost).toEqual({ dollars: 3, version: 'test-1', failures: [] });
  });

  it('prices cache reads in addition to non-cached input and ignores retry attempts', () => {
    const card = parsePricingCard({
      version: 'test-1',
      source: 'test fixture',
      perMillion: { openai: { m: { unit: 'tokens', input: 1, output: 2, cache_read: 0.1, cache_write: 1 } } },
    });
    // One call: 500k non-cached input plus 500k cached, one retry attempt.
    const record = mergeTranslatorMeta('openai', 'm', [
      { usage: { input: 500_000, output: 100_000, cache_read: 500_000, attempts: 2 } },
    ], card);
    // 500k*1 + 500k*0.1 + 100k*2 output = 0.55 + 0.2 = 0.75
    expect(record.cost.dollars).toBeCloseTo(0.75, 10);
  });

  it('records unpriced calls in cost.failures instead of reading as free', () => {
    const record = mergeTranslatorMeta('openai', 'gpt-unknown-model', [
      { usage: { input: 100, output: 40 } },
      { usage: { input: 100, output: 40 } },
    ]);
    expect(record.cost).toEqual({
      dollars: 0,
      version: null,
      failures: [{ kind: 'unpriced', reason: 'model-not-in-card' }],
    });
  });
});

describe('readManifestLatest', () => {
  const manifestAt = (runId: string, at: string) => ({
    project: 'atlas',
    runId,
    locales: [],
    pages: [],
    translatable: { pages: [], includes: [], substitutions: [] },
    stages: { resolve: { status: 'done' as const, at } },
  });

  it('returns the run resolved most recently, regardless of later stage updates', () => {
    const cfg = tmpCfg();
    writeManifest(cfg, 'atlas', 'older', manifestAt('older', '2026-10-01T00:00:00.000Z'));
    writeManifest(cfg, 'atlas', 'newer', manifestAt('newer', '2026-10-02T00:00:00.000Z'));
    setStage(cfg, 'atlas', 'older', 'scrape-prod', 'done');

    expect(readManifestLatest(cfg, 'atlas')).toBe('newer');
  });

  it('throws a helpful error when the project has no runs', () => {
    expect(() => readManifestLatest(tmpCfg(), 'atlas')).toThrow('pnpm resolve --project atlas');
  });
});
