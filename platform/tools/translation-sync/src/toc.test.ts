import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { StubBackend } from '@mongodb-docs/translation-service';
import {
  TOC_MEMORY_PATH,
  TOC_PATH,
  makeTocTranslateFn,
  syncToc,
  type TocItem,
  type TocMemory,
  type TocSyncOptions,
  type TocTranslateFn,
} from './toc.js';

interface TocNode extends TocItem {
  url?: string;
  contentSite?: string;
  isExternal?: boolean;
  versions?: { includes: string[] };
  items?: TocNode[];
}

const TOC: TocNode[] = [
  {
    label: 'Get Started',
    contentSite: 'landing',
    url: '/docs/get-started',
    items: [
      { label: 'Quick Start', contentSite: 'landing', url: '/docs/get-started' },
      { label: 'Reduce $lookup Operations', url: '/docs/lookup', versions: { includes: ['v8.0'] } },
      { label: 'db.killOp', url: '/docs/killop' },
      { label: 'Quick Start', url: '/docs/other-quick-start' },
    ],
  },
  { label: 'Download', subTitle: 'Offline docs', url: '/docs/download', isExternal: true },
];

function fixture(toc: TocNode[] = TOC): { sourceRoot: string; targetRoot: string } {
  const base = fs.mkdtempSync(path.join(os.tmpdir(), 'toc-'));
  const sourceRoot = path.join(base, 'source');
  const targetRoot = path.join(base, 'target');
  fs.mkdirSync(path.join(sourceRoot, 'table-of-contents'), { recursive: true });
  fs.mkdirSync(targetRoot, { recursive: true });
  fs.writeFileSync(path.join(sourceRoot, TOC_PATH), JSON.stringify(toc));
  return { sourceRoot, targetRoot };
}

const opts = (f: ReturnType<typeof fixture>): TocSyncOptions => ({
  sourceRoot: f.sourceRoot,
  targetRoot: f.targetRoot,
  locale: 'es',
  mode: 'incremental',
  dryRun: false,
});

function recorder(fail: string[] = []) {
  const calls: { payload: Record<string, string>; terms: string[] }[] = [];
  const fn: TocTranslateFn = async (payload, terms) => {
    calls.push({ payload, terms });
    const translations: Record<string, string | null> = {};
    const errors: Record<string, string> = {};
    for (const [key, value] of Object.entries(payload)) {
      if (fail.includes(value)) {
        translations[key] = null;
        errors[key] = 'TRANSLATION_FAILED: boom';
      } else {
        translations[key] = `es:${value}`;
      }
    }
    return { translations, errors };
  };
  const sent = () => calls.flatMap((c) => Object.values(c.payload)).sort();
  return { fn, calls, sent };
}

const readJson = <T>(root: string, rel: string): T =>
  JSON.parse(fs.readFileSync(path.join(root, rel), 'utf8')) as T;

describe('syncToc', () => {
  it('creates toc.json and toc-strings.json on the first run', async () => {
    const f = fixture();
    const { fn, sent } = recorder();
    const summary = await syncToc(opts(f), fn);

    expect(sent()).toEqual(['Download', 'Get Started', 'Offline docs', 'Quick Start', 'Reduce $lookup Operations']);
    expect(summary).toMatchObject({ status: 'synced', translated: 5, removed: 0 });

    expect(fs.existsSync(path.join(f.targetRoot, TOC_PATH))).toBe(true);
    expect(fs.existsSync(path.join(f.targetRoot, TOC_MEMORY_PATH))).toBe(true);
  });

  it('writes the memory as sorted, deduplicated English-to-translation pairs without identifiers', async () => {
    const f = fixture();
    await syncToc(opts(f), recorder().fn);

    expect(fs.readFileSync(path.join(f.targetRoot, TOC_MEMORY_PATH), 'utf8')).toBe(
      `${JSON.stringify(
        {
          Download: 'es:Download',
          'Get Started': 'es:Get Started',
          'Offline docs': 'es:Offline docs',
          'Quick Start': 'es:Quick Start',
          'Reduce $lookup Operations': 'es:Reduce $lookup Operations',
        },
        null,
        2,
      )}\n`,
    );
  });

  it('keeps the tree structure and every other field, translating only label and subTitle', async () => {
    const f = fixture();
    await syncToc(opts(f), recorder().fn);

    expect(readJson<TocNode[]>(f.targetRoot, TOC_PATH)).toEqual([
      {
        label: 'es:Get Started',
        contentSite: 'landing',
        url: '/docs/get-started',
        items: [
          { label: 'es:Quick Start', contentSite: 'landing', url: '/docs/get-started' },
          { label: 'es:Reduce $lookup Operations', url: '/docs/lookup', versions: { includes: ['v8.0'] } },
          { label: 'db.killOp', url: '/docs/killop' },
          { label: 'es:Quick Start', url: '/docs/other-quick-start' },
        ],
      },
      { label: 'es:Download', subTitle: 'es:Offline docs', url: '/docs/download', isExternal: true },
    ]);
  });

  it('leaves identifier-only labels in English and protects identifiers inside labels', async () => {
    const f = fixture();
    const { fn, calls, sent } = recorder();
    await syncToc(opts(f), fn);

    expect(sent()).not.toContain('db.killOp');
    expect(readJson<TocNode[]>(f.targetRoot, TOC_PATH)[0]!.items![2]!.label).toBe('db.killOp');
    expect(calls[0]!.terms).toEqual(['$lookup']);
  });

  it('makes no translation calls when the TOC is unchanged', async () => {
    const f = fixture();
    await syncToc(opts(f), recorder().fn);
    const second = recorder();
    const summary = await syncToc(opts(f), second.fn);

    expect(second.calls).toHaveLength(0);
    expect(summary).toMatchObject({ translated: 0, reused: 5, removed: 0 });
  });

  it('retranslates only an edited label and drops the old one from the memory', async () => {
    const f = fixture();
    await syncToc(opts(f), recorder().fn);

    const edited = structuredClone(TOC);
    edited[0]!.label = 'Start Here';
    fs.writeFileSync(path.join(f.sourceRoot, TOC_PATH), JSON.stringify(edited));
    const second = recorder();
    const summary = await syncToc(opts(f), second.fn);

    expect(second.sent()).toEqual(['Start Here']);
    expect(summary).toMatchObject({ translated: 1, removed: 1 });
    const memory = readJson<TocMemory>(f.targetRoot, TOC_MEMORY_PATH);
    expect(memory['Get Started']).toBeUndefined();
    expect(memory['Start Here']).toBe('es:Start Here');
  });

  it('drops removed labels from the memory', async () => {
    const f = fixture();
    await syncToc(opts(f), recorder().fn);

    fs.writeFileSync(path.join(f.sourceRoot, TOC_PATH), JSON.stringify([TOC[0]]));
    const summary = await syncToc(opts(f), recorder().fn);

    expect(summary.removed).toBe(2);
    const memory = readJson<TocMemory>(f.targetRoot, TOC_MEMORY_PATH);
    expect(Object.keys(memory)).toEqual(['Get Started', 'Quick Start', 'Reduce $lookup Operations']);
  });

  it('falls back to English for failed strings and retries them on the next run', async () => {
    const f = fixture();
    const first = await syncToc(opts(f), recorder(['Quick Start']).fn);

    expect(first.failures).toEqual([{ source: 'Quick Start', error: 'TRANSLATION_FAILED: boom' }]);
    expect(readJson<TocNode[]>(f.targetRoot, TOC_PATH)[0]!.items![0]!.label).toBe('Quick Start');
    expect(readJson<TocMemory>(f.targetRoot, TOC_MEMORY_PATH)['Quick Start']).toBeUndefined();

    const retry = recorder();
    await syncToc(opts(f), retry.fn);
    expect(retry.sent()).toEqual(['Quick Start']);
    expect(readJson<TocNode[]>(f.targetRoot, TOC_PATH)[0]!.items![0]!.label).toBe('es:Quick Start');
  });

  it('records every string in a batch as failed when the call throws', async () => {
    const f = fixture();
    const summary = await syncToc(opts(f), async () => {
      throw new Error('gateway down');
    });

    expect(summary.failures.map((failure) => failure.source)).toEqual([
      'Download',
      'Get Started',
      'Offline docs',
      'Quick Start',
      'Reduce $lookup Operations',
    ]);
    expect(summary.failures.every((failure) => failure.error === 'gateway down')).toBe(true);
    expect(summary.translated).toBe(0);
    expect(readJson<TocNode[]>(f.targetRoot, TOC_PATH)).toEqual(TOC);
    expect(readJson<TocMemory>(f.targetRoot, TOC_MEMORY_PATH)).toEqual({});
  });

  it('retranslates every string in full mode', async () => {
    const f = fixture();
    await syncToc(opts(f), recorder().fn);
    const full = recorder();
    const summary = await syncToc({ ...opts(f), mode: 'full' }, full.fn);

    expect(full.sent()).toEqual(['Download', 'Get Started', 'Offline docs', 'Quick Start', 'Reduce $lookup Operations']);
    expect(summary).toMatchObject({ translated: 5, reused: 0 });
  });

  it('keeps the previous translation when a full-mode retranslation fails', async () => {
    const f = fixture();
    await syncToc(opts(f), recorder().fn);
    const summary = await syncToc({ ...opts(f), mode: 'full' }, recorder(['Quick Start']).fn);

    expect(summary.failures.map((x) => x.source)).toEqual(['Quick Start']);
    expect(readJson<TocMemory>(f.targetRoot, TOC_MEMORY_PATH)['Quick Start']).toBe('es:Quick Start');
    expect(readJson<TocNode[]>(f.targetRoot, TOC_PATH)[0]!.items![0]!.label).toBe('es:Quick Start');
  });

  it('shares one translation between labels that differ only in surrounding spaces', async () => {
    const f = fixture([
      { label: 'Access', url: '/a' },
      { label: ' Access', url: '/b' },
      { label: 'Access ', url: '/c' },
    ]);
    const { fn, sent } = recorder();
    await syncToc(opts(f), fn);

    expect(sent()).toEqual(['Access']);
    expect(Object.keys(readJson<TocMemory>(f.targetRoot, TOC_MEMORY_PATH))).toEqual(['Access']);
    expect(readJson<TocNode[]>(f.targetRoot, TOC_PATH).map((n) => n.label)).toEqual([
      'es:Access',
      ' es:Access',
      'es:Access ',
    ]);
  });

  it('carries an item without a label through unchanged', async () => {
    const f = fixture([{ url: '/a', items: [{ label: 'Overview', url: '/b' }] }]);
    await syncToc(opts(f), recorder().fn);

    expect(readJson<TocNode[]>(f.targetRoot, TOC_PATH)).toEqual([
      { url: '/a', items: [{ label: 'es:Overview', url: '/b' }] },
    ]);
  });

  it('handles labels that match Object.prototype property names', async () => {
    const f = fixture([
      { label: 'constructor', url: '/a' },
      { label: 'toString', url: '/b' },
      { label: 'Constructor', url: '/c' },
    ]);
    await syncToc(opts(f), recorder().fn);

    expect(readJson<TocNode[]>(f.targetRoot, TOC_PATH).map((n) => n.label)).toEqual([
      'constructor',
      'toString',
      'es:Constructor',
    ]);
    expect(readJson<TocMemory>(f.targetRoot, TOC_MEMORY_PATH)).toEqual({ Constructor: 'es:Constructor' });
  });

  it('trims whitespace the backend adds and keeps the source label padding after translation', async () => {
    const f = fixture([
      { label: 'Overview', url: '/a' },
      { label: ' Overview ', url: '/b' },
    ]);
    await syncToc(opts(f), async () => ({ translations: { s0: '  Descripción general\n' }, errors: {} }));

    expect(readJson<TocNode[]>(f.targetRoot, TOC_PATH).map((n) => n.label)).toEqual([
      'Descripción general',
      ' Descripción general ',
    ]);
    expect(readJson<TocMemory>(f.targetRoot, TOC_MEMORY_PATH)).toEqual({ Overview: 'Descripción general' });
  });

  it('splits missing strings into batches', async () => {
    const f = fixture();
    const { fn, calls } = recorder();
    await syncToc({ ...opts(f), batchSize: 2 }, fn);

    expect(calls.map((c) => Object.keys(c.payload).length)).toEqual([2, 2, 1]);
  });

  it('skips when the source has no toc.json and writes nothing on a dry run', async () => {
    const f = fixture();
    fs.rmSync(path.join(f.sourceRoot, TOC_PATH));
    expect((await syncToc(opts(f), recorder().fn)).status).toBe('skipped');

    const g = fixture();
    await syncToc({ ...opts(g), dryRun: true }, recorder().fn);
    expect(fs.existsSync(path.join(g.targetRoot, TOC_PATH))).toBe(false);
    expect(fs.existsSync(path.join(g.targetRoot, TOC_MEMORY_PATH))).toBe(false);
  });
});

describe('makeTocTranslateFn', () => {
  it('reports per-key failures instead of throwing', async () => {
    const backend = new StubBackend({ errorFor: { s1: { code: 'TRANSLATION_FAILED', message: 'boom' } } });
    const result = await makeTocTranslateFn(backend, 'es')({ s0: 'Get Started', s1: 'Quick Start' }, []);

    expect(result.translations.s0).toBe('[es] Get Started');
    expect(result.translations.s1).toBeNull();
    expect(result.errors.s1).toBe('TRANSLATION_FAILED: boom');
  });

  it('fails a string whose protected identifier does not survive', async () => {
    const backend = new StubBackend({ corruptTokensFor: ['s0'] });
    const result = await makeTocTranslateFn(backend, 'es')({ s0: 'Reduce $lookup Operations' }, ['$lookup']);

    expect(result.translations.s0).toBeNull();
    expect(result.errors.s0).toMatch(/PLACEHOLDER_RESTORATION_FAILED/);
  });
});
