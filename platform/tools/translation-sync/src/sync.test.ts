import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { TranslateFn } from 'translation-mdx-adapter';
import { BackendName } from '@mongodb-docs/translation-service';
import * as batch from './batch.js';
import { runSync } from './sync.js';
import { emptyManifest, readManifest, writeManifest } from './manifest.js';
import { TOC_PATH, type TocTranslateFn } from './toc.js';

vi.mock('./batch.js', async () => {
  const actual = await vi.importActual<typeof batch>('./batch.js');
  return { ...actual, translateMdxFile: vi.fn(actual.translateMdxFile) };
});

function fixture(): { sourceRoot: string; targetRoot: string } {
  const base = fs.mkdtempSync(path.join(os.tmpdir(), 'sync-'));
  const sourceRoot = path.join(base, 'source');
  const targetRoot = path.join(base, 'target');
  const write = (root: string, rel: string, body: string) => {
    const p = path.join(root, rel);
    fs.mkdirSync(path.dirname(p), { recursive: true });
    fs.writeFileSync(p, body);
  };
  write(sourceRoot, 'content-mdx/voyageai/index.mdx', '# Hello');
  write(sourceRoot, 'content-mdx/voyageai/_references.json', '{"substitutions":{"service":"Atlas"},"refs":{}}');
  write(sourceRoot, 'content-mdx/voyageai/_site.json', '{"branch":"main"}');
  write(sourceRoot, 'content-mdx/voyageai/images/a.png', 'PNG');
  write(targetRoot, 'content-mdx/voyageai/gone.mdx', '# Gone');
  return { sourceRoot, targetRoot };
}

const opts = (f: ReturnType<typeof fixture>) => ({
  sourceRoot: f.sourceRoot,
  targetRoot: f.targetRoot,
  locale: 'es',
  scopes: ['voyageai'],
  exclude: [] as string[],
  mode: 'incremental' as const,
  backend: BackendName.Stub,
  sourceRepository: '10gen/docs-mdx-en-us',
  sourceCommit: 'deadbeef',
  dryRun: false,
});

const esFn: TranslateFn = async (payload) =>
  Object.fromEntries(Object.entries(payload).map(([k, v]) => [k, `es:${v}`]));

describe('runSync', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('translates text, copies assets, removes orphans, and writes a manifest', async () => {
    const f = fixture();
    const summary = await runSync(opts(f), { translateFn: esFn });
    expect(summary.translated.sort()).toEqual([
      'content-mdx/voyageai/_references.json',
      'content-mdx/voyageai/index.mdx',
    ]);
    expect(summary.copied).toEqual(['content-mdx/voyageai/_site.json', 'content-mdx/voyageai/images/a.png']);
    expect(summary.removed).toEqual(['content-mdx/voyageai/gone.mdx']);
    expect(summary.failures).toEqual([]);

    expect(fs.readFileSync(path.join(f.targetRoot, 'content-mdx/voyageai/index.mdx'), 'utf8')).toContain('es:Hello');
    expect(fs.existsSync(path.join(f.targetRoot, 'content-mdx/voyageai/gone.mdx'))).toBe(false);
    expect(fs.readFileSync(path.join(f.targetRoot, 'content-mdx/voyageai/_site.json'), 'utf8')).toBe('{"branch":"main"}');

    const manifest = readManifest(
      path.join(f.targetRoot, 'translation-manifest.json'),
      emptyManifest('es', 'x', null),
    );
    expect(Object.keys(manifest.files).sort()).toEqual([
      'content-mdx/voyageai/_references.json',
      'content-mdx/voyageai/index.mdx',
    ]);
    expect(manifest.sourceCommit).toBe('deadbeef');
  });

  it('isolates a failing file and keeps its previous translation', async () => {
    const f = fixture();
    fs.writeFileSync(path.join(f.targetRoot, 'content-mdx/voyageai/index.mdx'), '# Hola previa');
    const failing: TranslateFn = async () => {
      throw new Error('backend down');
    };
    const summary = await runSync(opts(f), { translateFn: failing });
    expect(summary.failures.map((x) => x.file)).toEqual([
      'content-mdx/voyageai/_references.json',
      'content-mdx/voyageai/index.mdx',
    ]);
    expect(fs.readFileSync(path.join(f.targetRoot, 'content-mdx/voyageai/index.mdx'), 'utf8')).toBe('# Hola previa');
  });

  it('writes nothing on a dry run', async () => {
    const f = fixture();
    await runSync({ ...opts(f), dryRun: true }, { translateFn: esFn });
    expect(fs.existsSync(path.join(f.targetRoot, 'content-mdx/voyageai/index.mdx'))).toBe(false);
    expect(fs.existsSync(path.join(f.targetRoot, 'translation-manifest.json'))).toBe(false);
  });

  it('re-translates a file whose target copy is missing even when its hash matches', async () => {
    const f = fixture();
    await runSync(opts(f), { translateFn: esFn });
    const targetIndex = path.join(f.targetRoot, 'content-mdx/voyageai/index.mdx');
    fs.rmSync(targetIndex);
    const summary = await runSync(opts(f), { translateFn: esFn });
    expect(summary.translated).toContain('content-mdx/voyageai/index.mdx');
    expect(fs.readFileSync(targetIndex, 'utf8')).toContain('es:Hello');
  });

  it("keeps a failed file's previous manifest entry so it retries next run", async () => {
    const f = fixture();
    await runSync(opts(f), { translateFn: esFn });
    const manifestPath = path.join(f.targetRoot, 'translation-manifest.json');
    const before = readManifest(manifestPath, emptyManifest('es', 'x', null)).files[
      'content-mdx/voyageai/index.mdx'
    ];
    expect(before).toBeDefined();

    fs.writeFileSync(path.join(f.sourceRoot, 'content-mdx/voyageai/index.mdx'), '# Hello again');
    const failing: TranslateFn = async () => {
      throw new Error('backend down');
    };
    const second = await runSync(opts(f), { translateFn: failing });
    expect(second.failures.map((x) => x.file)).toContain('content-mdx/voyageai/index.mdx');

    const after = readManifest(manifestPath, emptyManifest('es', 'x', null)).files[
      'content-mdx/voyageai/index.mdx'
    ];
    expect(after).toEqual(before);
  });

  it('records the backend the model resolved to when none is given', async () => {
    const f = fixture();
    const { backend: _unused, ...withoutBackend } = opts(f);
    await runSync({ ...withoutBackend, model: 'claude-sonnet-5-5' }, { translateFn: esFn });
    const manifest = readManifest(
      path.join(f.targetRoot, 'translation-manifest.json'),
      emptyManifest('es', 'x', null),
    );
    const entry = manifest.files['content-mdx/voyageai/index.mdx'];
    expect(entry?.provider).toBe('anthropic');
    expect(entry?.model).toBe('claude-sonnet-5-5');
  });

  it('records the backend that ran and no model for a backend without one', async () => {
    const f = fixture();
    await runSync({ ...opts(f), model: 'gpt-5.5' });
    const manifest = readManifest(
      path.join(f.targetRoot, 'translation-manifest.json'),
      emptyManifest('es', 'x', null),
    );
    const entry = manifest.files['content-mdx/voyageai/index.mdx'];
    expect(entry?.provider).toBe('stub');
    expect(entry?.model).toBeNull();
  });

  it('preserves manifest entries outside the synced scope', async () => {
    const f = fixture();
    await runSync(opts(f), { translateFn: esFn });
    const manifestPath = path.join(f.targetRoot, 'translation-manifest.json');
    const seeded = readManifest(manifestPath, emptyManifest('es', 'x', null));
    seeded.files['content-mdx/atlas/index.mdx'] = {
      sourceSha256: 'other',
      translatedAt: '2026-01-01T00:00:00Z',
      provider: 'openai',
      model: 'gpt-5.5',
    };
    writeManifest(manifestPath, seeded);

    fs.writeFileSync(path.join(f.sourceRoot, 'content-mdx/voyageai/index.mdx'), '# Changed');
    await runSync(opts(f), { translateFn: esFn });

    const after = readManifest(manifestPath, emptyManifest('es', 'x', null));
    expect(after.files['content-mdx/atlas/index.mdx']).toBeDefined();
  });

  it('syncs several scopes in one run and records each in the manifest', async () => {
    const f = fixture();
    fs.mkdirSync(path.join(f.sourceRoot, 'content-mdx/atlas'), { recursive: true });
    fs.writeFileSync(path.join(f.sourceRoot, 'content-mdx/atlas/index.mdx'), '# Atlas');
    fs.mkdirSync(path.join(f.sourceRoot, 'content-mdx/search'), { recursive: true });
    fs.writeFileSync(path.join(f.sourceRoot, 'content-mdx/search/index.mdx'), '# Search');

    const summary = await runSync({ ...opts(f), scopes: ['voyageai', 'atlas'] }, { translateFn: esFn });

    expect(summary.translated.sort()).toEqual([
      'content-mdx/atlas/index.mdx',
      'content-mdx/voyageai/_references.json',
      'content-mdx/voyageai/index.mdx',
    ]);
    const manifest = readManifest(
      path.join(f.targetRoot, 'translation-manifest.json'),
      emptyManifest('es', 'x', null),
    );
    expect(Object.keys(manifest.files)).not.toContain('content-mdx/search/index.mdx');
    expect(manifest.files['content-mdx/atlas/index.mdx']).toBeDefined();
  });

  it('syncs only the files directly in a directory for a dir/* scope', async () => {
    const f = fixture();
    fs.mkdirSync(path.join(f.sourceRoot, 'content-mdx/voyageai/guide'), { recursive: true });
    fs.writeFileSync(path.join(f.sourceRoot, 'content-mdx/voyageai/guide/page.mdx'), '# Page');

    const summary = await runSync({ ...opts(f), scopes: ['voyageai/*'] }, { translateFn: esFn });

    expect(summary.translated.sort()).toEqual([
      'content-mdx/voyageai/_references.json',
      'content-mdx/voyageai/index.mdx',
    ]);
    expect(summary.copied).toEqual(['content-mdx/voyageai/_site.json']);
    expect(fs.existsSync(path.join(f.targetRoot, 'content-mdx/voyageai/images/a.png'))).toBe(false);
    expect(fs.existsSync(path.join(f.targetRoot, 'content-mdx/voyageai/guide/page.mdx'))).toBe(false);
    const manifest = readManifest(
      path.join(f.targetRoot, 'translation-manifest.json'),
      emptyManifest('es', 'x', null),
    );
    expect(Object.keys(manifest.files)).not.toContain('content-mdx/voyageai/guide/page.mdx');
  });

  it('leaves an excluded directory out of the run and out of the manifest', async () => {
    const f = fixture();
    const write = (root: string, rel: string, body: string) => {
      fs.mkdirSync(path.dirname(path.join(root, rel)), { recursive: true });
      fs.writeFileSync(path.join(root, rel), body);
    };
    write(f.sourceRoot, 'content-mdx/voyageai/upcoming/next.mdx', '# Next');
    write(f.targetRoot, 'content-mdx/voyageai/upcoming/old.mdx', '# Viejo');

    const summary = await runSync({ ...opts(f), exclude: ['upcoming'] }, { translateFn: esFn });

    expect(summary.translated).not.toContain('content-mdx/voyageai/upcoming/next.mdx');
    expect(fs.existsSync(path.join(f.targetRoot, 'content-mdx/voyageai/upcoming/next.mdx'))).toBe(false);
    expect(fs.existsSync(path.join(f.targetRoot, 'content-mdx/voyageai/upcoming/old.mdx'))).toBe(true);
    const manifest = readManifest(
      path.join(f.targetRoot, 'translation-manifest.json'),
      emptyManifest('es', 'x', null),
    );
    expect(Object.keys(manifest.files).filter((rel) => rel.includes('/upcoming/'))).toEqual([]);
  });

  it('does not call translateMdxFile when a translateFn is injected', async () => {
    const f = fixture();
    await runSync(opts(f), { translateFn: esFn });
    expect(vi.mocked(batch.translateMdxFile)).not.toHaveBeenCalled();
  });

  it('records per-file and run usage when it owns the backend', async () => {
    const f = fixture();
    const options = { ...opts(f), backend: BackendName.Stub, model: undefined };
    const summary = await runSync(options);

    expect(summary.usage).toBeDefined();
    expect(summary.usage!.calls).toBeGreaterThan(0);
    expect(summary.usage!.input).toBeGreaterThan(0);
    expect(summary.usage!.output).toBeGreaterThan(0);

    const manifest = readManifest(
      path.join(f.targetRoot, 'translation-manifest.json'),
      emptyManifest('es', 'x', null),
    );
    const entry = manifest.files['content-mdx/voyageai/index.mdx']!;
    expect(entry.usage).toBeDefined();
    expect(entry.usage!.calls).toBeGreaterThan(0);
    expect(entry.usage!.input).toBeGreaterThan(0);
  });

  it('omits usage from the summary and manifest entries when the translateFn is injected', async () => {
    const f = fixture();
    const summary = await runSync(opts(f), { translateFn: esFn });
    expect(summary.usage).toBeUndefined();
    const manifest = readManifest(
      path.join(f.targetRoot, 'translation-manifest.json'),
      emptyManifest('es', 'x', null),
    );
    for (const entry of Object.values(manifest.files)) {
      expect(entry.usage).toBeUndefined();
    }
  });

  it('translates the TOC alongside the MDX', async () => {
    const f = fixture();
    fs.mkdirSync(path.join(f.sourceRoot, 'table-of-contents'));
    fs.writeFileSync(path.join(f.sourceRoot, TOC_PATH), JSON.stringify([{ label: 'Overview', url: '/docs/x' }]));
    const summary = await runSync(opts(f), { translateFn: esFn });

    expect(summary.toc).toMatchObject({ status: 'synced', translated: 1 });
    expect(summary.failures).toEqual([]);
    expect(JSON.parse(fs.readFileSync(path.join(f.targetRoot, TOC_PATH), 'utf8'))).toEqual([
      { label: 'es:Overview', url: '/docs/x' },
    ]);
  });

  it('reports TOC string failures as one failure entry', async () => {
    const f = fixture();
    fs.mkdirSync(path.join(f.sourceRoot, 'table-of-contents'));
    fs.writeFileSync(
      path.join(f.sourceRoot, TOC_PATH),
      JSON.stringify([{ label: 'Overview' }, { label: 'Get Started' }]),
    );
    const failing: TocTranslateFn = async (payload) => ({
      translations: Object.fromEntries(Object.keys(payload).map((k) => [k, null])),
      errors: Object.fromEntries(Object.keys(payload).map((k) => [k, 'TRANSLATION_FAILED: boom'])),
    });
    const summary = await runSync(opts(f), { translateFn: esFn, tocTranslateFn: failing });

    expect(summary.failures).toEqual([
      { file: TOC_PATH, error: '2 strings failed to translate; first: "Get Started" TRANSLATION_FAILED: boom' },
    ]);
  });

  it('records an unreadable TOC as a failure without affecting the MDX', async () => {
    const f = fixture();
    fs.mkdirSync(path.join(f.sourceRoot, 'table-of-contents'));
    fs.writeFileSync(path.join(f.sourceRoot, TOC_PATH), '{"not": "an array"}');
    const summary = await runSync(opts(f), { translateFn: esFn });

    expect(summary.failures).toEqual([{ file: TOC_PATH, error: `${TOC_PATH} must be a JSON array of TOC items` }]);
    expect(summary.translated).toContain('content-mdx/voyageai/index.mdx');
  });

  it('uses translateMdxFile with the selected backend when no translateFn is injected', async () => {
    const f = fixture();
    const summary = await runSync(opts(f));
    expect(vi.mocked(batch.translateMdxFile)).toHaveBeenCalled();
    expect(summary.failures).toEqual([]);
    expect(fs.readFileSync(path.join(f.targetRoot, 'content-mdx/voyageai/index.mdx'), 'utf8')).toContain('[es]');
  });
});
