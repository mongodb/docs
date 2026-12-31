import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { TranslateFn } from 'translation-mdx-adapter';
import { BackendName } from '@mongodb-docs/translation-service';
import * as batch from './batch.js';
import { runSync } from './sync.js';
import { emptyManifest, mergeManifests, readManifest, writeManifest } from './manifest.js';
import { buildAssignment } from './plan.js';
import { TOC_PATH } from './toc.js';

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

  it('writes the manifest after each file, so a later file sees the earlier one recorded', async () => {
    const f = fixture();
    const manifestPath = path.join(f.targetRoot, 'translation-manifest.json');
    const recorded: string[][] = [];
    const watching: TranslateFn = async (payload, terms) => {
      recorded.push(Object.keys(readManifest(manifestPath, emptyManifest('es', 'x', null)).files));
      return esFn(payload, terms);
    };

    const summary = await runSync(opts(f), { translateFn: watching });

    expect(summary.translated).toHaveLength(2);
    expect(recorded[0]).toEqual([]);
    expect(recorded.at(-1)).toEqual([summary.translated[0]]);
  });

  it('logs one line per file as it finishes, with the error of a file that failed', async () => {
    const f = fixture();
    const lines: string[] = [];
    const failsOnHello: TranslateFn = async (payload, terms) => {
      if (Object.values(payload).includes('Hello')) throw new Error('backend down');
      return esFn(payload, terms);
    };

    await runSync({ ...opts(f), dryRun: true }, { translateFn: failsOnHello, log: (line) => lines.push(line) });

    expect(lines).toEqual([
      '[1/2] translated content-mdx/voyageai/_references.json',
      '[2/2] failed content-mdx/voyageai/index.mdx: backend down',
    ]);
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

  it('copies an English-only directory as-is and drops its manifest entries', async () => {
    const f = fixture();
    const write = (root: string, rel: string, body: string) => {
      fs.mkdirSync(path.dirname(path.join(root, rel)), { recursive: true });
      fs.writeFileSync(path.join(root, rel), body);
    };
    const rel = 'content-mdx/voyageai/upcoming/next.mdx';
    write(f.sourceRoot, rel, '# Next');
    write(f.targetRoot, rel, '# Siguiente');
    const manifest = emptyManifest('es', '10gen/docs-mdx-en-us', 'old');
    manifest.files[rel] = { sourceSha256: 'stale', translatedAt: '2026-12-01T00:00:00Z', provider: 'stub', model: null };
    writeManifest(path.join(f.targetRoot, 'translation-manifest.json'), manifest);

    const summary = await runSync({ ...opts(f), englishOnly: ['upcoming'] }, { translateFn: esFn });

    expect(fs.readFileSync(path.join(f.targetRoot, rel), 'utf8')).toBe('# Next');
    expect(summary.copied).toContain(rel);
    expect(summary.translated).not.toContain(rel);
    const written = readManifest(path.join(f.targetRoot, 'translation-manifest.json'), emptyManifest('es', 'x', null));
    expect(Object.keys(written.files).filter((key) => key.includes('/upcoming/'))).toEqual([]);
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
    // The stub is not in the bundled card: dollars stay 0 and the unpriced
    // call count shows the spend was not measured, not free.
    expect(summary.usage!.cost_dollars).toBe(0);
    expect(summary.usage!.cost_version).toBeNull();
    expect(summary.usage!.unpriced_calls).toBe(summary.usage!.calls_with_usage);

    const manifest = readManifest(
      path.join(f.targetRoot, 'translation-manifest.json'),
      emptyManifest('es', 'x', null),
    );
    const entry = manifest.files['content-mdx/voyageai/index.mdx']!;
    expect(entry.usage).toBeDefined();
    expect(entry.usage!.calls).toBeGreaterThan(0);
    expect(entry.usage!.input).toBeGreaterThan(0);
    expect(entry.usage!.unpriced_calls).toBe(entry.usage!.calls_with_usage);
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

  it('leaves the table of contents to the toc command', async () => {
    const f = fixture();
    fs.mkdirSync(path.join(f.sourceRoot, 'table-of-contents'));
    fs.writeFileSync(path.join(f.sourceRoot, TOC_PATH), JSON.stringify([{ label: 'Overview' }]));
    const summary = await runSync(opts(f), { translateFn: esFn });

    expect(summary.translated).toContain('content-mdx/voyageai/index.mdx');
    expect(summary.failures).toEqual([]);
    expect(fs.existsSync(path.join(f.targetRoot, 'table-of-contents'))).toBe(false);
  });

  describe('running the shards of a plan', () => {
    const fixedNow = () => new Date('2026-12-16T00:00:00Z');
    const manifestPath = (root: string) => path.join(root, 'translation-manifest.json');

    function tree(root: string): Record<string, string> {
      const out: Record<string, string> = {};
      const walk = (dir: string) => {
        for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
          const full = path.join(dir, entry.name);
          if (entry.isDirectory()) walk(full);
          else if (entry.name !== 'translation-manifest.json') out[path.relative(root, full)] = fs.readFileSync(full, 'utf8');
        }
      };
      if (fs.existsSync(root)) walk(root);
      return out;
    }

    function manyFiles() {
      const f = fixture();
      for (const [i, dir] of ['guides', 'guides/deep', 'reference', 'images'].entries()) {
        for (let j = 0; j < 3; j++) {
          fs.mkdirSync(path.join(f.sourceRoot, 'content-mdx/voyageai', dir), { recursive: true });
          fs.writeFileSync(path.join(f.sourceRoot, 'content-mdx/voyageai', dir, `page${i}${j}.mdx`), `# Page ${i}${j}\n\n${'text '.repeat(i * 40 + j * 7 + 1)}`);
        }
      }
      fs.writeFileSync(path.join(f.sourceRoot, 'content-mdx/voyageai/guides/logo.png'), 'PNG2');
      return f;
    }

    function copyTarget(from: string): string {
      const to = fs.mkdtempSync(path.join(os.tmpdir(), 'shard-'));
      fs.cpSync(from, to, { recursive: true });
      return to;
    }

    it('together give the same files and manifest as one sync over the same scope', async () => {
      const f = manyFiles();
      const deps = { translateFn: esFn, now: fixedNow };

      const single = copyTarget(f.targetRoot);
      await runSync({ ...opts(f), targetRoot: single }, deps);

      const assignment = buildAssignment({
        sourceRoot: f.sourceRoot,
        targetRoot: f.targetRoot,
        locale: 'es',
        scopes: ['voyageai'],
        exclude: [],
        mode: 'incremental',
        sourceRepository: '10gen/docs-mdx-en-us',
        sourceCommit: 'deadbeef',
        targetCommit: null,
        limits: { targetBytes: 1_000_000, targetFiles: 4, maxShards: 20 },
      });
      expect(assignment.totals.shards).toBeGreaterThan(2);

      const merged = copyTarget(f.targetRoot);
      const base = readManifest(manifestPath(f.targetRoot), emptyManifest('es', 'x', null));
      const shardManifests = [];
      for (const shard of assignment.shards) {
        const dir = copyTarget(f.targetRoot);
        const summary = await runSync(
          { ...opts(f), targetRoot: dir, assigned: { assignment, index: shard.index } },
          deps,
        );
        expect(summary.failures).toEqual([]);
        expect(summary.translated.sort()).toEqual(shard.translate);
        for (const rel of [...summary.translated, ...summary.copied]) {
          fs.mkdirSync(path.dirname(path.join(merged, rel)), { recursive: true });
          fs.copyFileSync(path.join(dir, rel), path.join(merged, rel));
        }
        for (const rel of summary.removed) fs.rmSync(path.join(merged, rel), { force: true });
        shardManifests.push(readManifest(manifestPath(dir), emptyManifest('es', 'x', null)));
      }
      writeManifest(manifestPath(merged), mergeManifests(base, shardManifests).manifest);

      expect(tree(merged)).toEqual(tree(single));
      expect(readManifest(manifestPath(merged), emptyManifest('es', 'x', null)).files).toEqual(
        readManifest(manifestPath(single), emptyManifest('es', 'x', null)).files,
      );
    });

    it('keeps the files a killed shard finished, so the next plan holds only the rest', async () => {
      const f = manyFiles();
      const planOptions = {
        sourceRoot: f.sourceRoot,
        targetRoot: f.targetRoot,
        locale: 'es',
        scopes: ['voyageai'],
        exclude: [],
        mode: 'incremental' as const,
        sourceRepository: '10gen/docs-mdx-en-us',
        sourceCommit: 'deadbeef',
        targetCommit: null,
        limits: { targetBytes: 1_000_000, targetFiles: 4, maxShards: 20 },
      };
      const assignment = buildAssignment(planOptions);
      const shard = assignment.shards[0]!;
      const finished = shard.translate.slice(0, 2);
      const rest = shard.translate.slice(2);
      expect(rest.length).toBeGreaterThan(0);

      // The manifest on disk when the second file is done is what a shard
      // killed during its third file uploads.
      const dir = copyTarget(f.targetRoot);
      const killed = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'killed-')), 'manifest.json');
      await runSync(
        { ...opts(f), targetRoot: dir, assigned: { assignment, index: shard.index } },
        {
          translateFn: esFn,
          now: fixedNow,
          log: (line) => {
            if (line.startsWith('[2/')) fs.copyFileSync(manifestPath(dir), killed);
          },
        },
      );

      const published = copyTarget(f.targetRoot);
      for (const rel of finished) {
        fs.mkdirSync(path.dirname(path.join(published, rel)), { recursive: true });
        fs.copyFileSync(path.join(dir, rel), path.join(published, rel));
      }
      const base = readManifest(manifestPath(f.targetRoot), emptyManifest('es', 'x', null));
      const partial = readManifest(killed, emptyManifest('es', 'x', null));
      const { manifest, stats } = mergeManifests(base, [partial]);
      writeManifest(manifestPath(published), manifest);

      expect(stats).toMatchObject({ added: 2, unchanged: 0 });
      expect(manifest.sourceCommit).toBe('deadbeef');
      const next = buildAssignment({ ...planOptions, targetRoot: published }).shards.flatMap((s) => s.translate);
      expect(next).toEqual(expect.arrayContaining(rest));
      expect(next).not.toEqual(expect.arrayContaining([finished[0]]));
      expect(next).not.toEqual(expect.arrayContaining([finished[1]]));
    });

    it('does not look at the scope, the exclude list or the files outside its shard', async () => {
      const f = manyFiles();
      const assignment = buildAssignment({
        sourceRoot: f.sourceRoot,
        targetRoot: f.targetRoot,
        locale: 'es',
        scopes: ['voyageai'],
        exclude: [],
        mode: 'incremental',
        sourceRepository: '10gen/docs-mdx-en-us',
        sourceCommit: 'deadbeef',
        targetCommit: null,
        limits: { targetBytes: 1_000_000, targetFiles: 4, maxShards: 20 },
      });
      const summary = await runSync(
        { ...opts(f), scopes: ['somewhere-else'], assigned: { assignment, index: 1 } },
        { translateFn: esFn },
      );
      expect(summary.translated.sort()).toEqual(assignment.shards[0]!.translate);
      expect(summary.removed).toEqual(assignment.shards[0]!.remove);
    });

    it('refuses to run when the source is not the commit the plan was made from', async () => {
      const f = manyFiles();
      const assignment = buildAssignment({
        sourceRoot: f.sourceRoot,
        targetRoot: f.targetRoot,
        locale: 'es',
        scopes: ['voyageai'],
        exclude: [],
        mode: 'incremental',
        sourceRepository: '10gen/docs-mdx-en-us',
        sourceCommit: 'deadbeef',
        targetCommit: null,
      });
      await expect(
        runSync({ ...opts(f), sourceCommit: 'other', assigned: { assignment, index: 1 } }, { translateFn: esFn }),
      ).rejects.toThrow(/made from sourceCommit deadbeef, but this run is at other/);
    });
  });

  it('uses translateMdxFile with the selected backend when no translateFn is injected', async () => {
    const f = fixture();
    const summary = await runSync(opts(f));
    expect(vi.mocked(batch.translateMdxFile)).toHaveBeenCalled();
    expect(summary.failures).toEqual([]);
    expect(fs.readFileSync(path.join(f.targetRoot, 'content-mdx/voyageai/index.mdx'), 'utf8')).toContain('[es]');
  });
});
