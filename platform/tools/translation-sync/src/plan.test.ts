import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { emptyManifest, sha256File, writeManifest } from './manifest.js';
import { buildAssignment, matrixOf, readAssignment, shardOf, shardPlan, summaryMarkdown, type PlanOptions } from './plan.js';

function write(root: string, rel: string, body: string): void {
  fs.mkdirSync(path.dirname(path.join(root, rel)), { recursive: true });
  fs.writeFileSync(path.join(root, rel), body);
}

function fixture() {
  const base = fs.mkdtempSync(path.join(os.tmpdir(), 'plan-'));
  const sourceRoot = path.join(base, 'source');
  const targetRoot = path.join(base, 'target');
  write(sourceRoot, 'content-mdx/a/one.mdx', '# One');
  write(sourceRoot, 'content-mdx/a/two.mdx', '# Two, now longer');
  write(sourceRoot, 'content-mdx/a/img.png', 'PNG');
  write(sourceRoot, 'content-mdx/a/upcoming/next.mdx', '# Next');
  write(sourceRoot, 'content-mdx/b/three.mdx', '# Three');
  write(targetRoot, 'content-mdx/a/one.mdx', '# Uno');
  write(targetRoot, 'content-mdx/a/two.mdx', '# Dos');
  write(targetRoot, 'content-mdx/b/gone.mdx', '# Ido');

  const manifest = emptyManifest('es', '10gen/docs-mdx-en-us', 'old');
  const entry = (sha: string) => ({ sourceSha256: sha, translatedAt: '2026-12-01T00:00:00Z', provider: 'stub', model: null });
  manifest.files['content-mdx/a/one.mdx'] = entry(sha256File(path.join(sourceRoot, 'content-mdx/a/one.mdx')));
  manifest.files['content-mdx/a/two.mdx'] = entry('stale');
  writeManifest(path.join(targetRoot, 'translation-manifest.json'), manifest);

  const options: PlanOptions = {
    sourceRoot,
    targetRoot,
    locale: 'es',
    scopes: [],
    exclude: ['upcoming'],
    mode: 'incremental',
    sourceRepository: '10gen/docs-mdx-en-us',
    sourceCommit: 'src123',
    targetCommit: 'tgt456',
  };
  return { base, sourceRoot, targetRoot, options };
}

const all = (shards: { translate: string[] }[]) => shards.flatMap((s) => s.translate).sort();

describe('buildAssignment', () => {
  it('plans what changed, what to copy and what to remove, and leaves the rest', () => {
    const { options } = fixture();
    const plan = buildAssignment(options);

    expect(all(plan.shards)).toEqual(['content-mdx/a/two.mdx', 'content-mdx/b/three.mdx']);
    expect(plan.shards.flatMap((s) => s.copy)).toEqual(['content-mdx/a/img.png']);
    expect(plan.shards.flatMap((s) => s.remove)).toEqual(['content-mdx/b/gone.mdx']);
    expect(plan.totals).toMatchObject({ translate: 2, copy: 1, remove: 1, unchanged: 1, shards: 1 });
    expect(plan.totals.translateBytes).toBe('# Two, now longer'.length + '# Three'.length);
  });

  it('skips the excluded directories on both sides', () => {
    const { options } = fixture();
    expect(all(buildAssignment(options).shards)).not.toContain('content-mdx/a/upcoming/next.mdx');
    expect(all(buildAssignment({ ...options, exclude: [] }).shards)).toContain('content-mdx/a/upcoming/next.mdx');
  });

  it('copies English-only directories instead of translating them', () => {
    const { options } = fixture();
    const plan = buildAssignment({ ...options, exclude: [], englishOnly: ['upcoming'] });
    expect(all(plan.shards)).not.toContain('content-mdx/a/upcoming/next.mdx');
    expect(plan.shards.flatMap((s) => s.copy)).toContain('content-mdx/a/upcoming/next.mdx');
    expect(plan.englishOnly).toEqual(['upcoming']);
    expect(summaryMarkdown(plan)).toContain('Copying `upcoming` in English.');
    expect(summaryMarkdown(buildAssignment(options))).not.toContain('Copying');
  });

  it('plans every file in full mode', () => {
    const { options } = fixture();
    const plan = buildAssignment({ ...options, mode: 'full' });
    expect(all(plan.shards)).toEqual(['content-mdx/a/one.mdx', 'content-mdx/a/two.mdx', 'content-mdx/b/three.mdx']);
    expect(plan.totals.unchanged).toBe(0);
  });

  it('translates a file again when its hash matches but the locale repo lost it', () => {
    const { options, targetRoot } = fixture();
    fs.rmSync(path.join(targetRoot, 'content-mdx/a/one.mdx'));
    const plan = buildAssignment(options);
    expect(all(plan.shards)).toContain('content-mdx/a/one.mdx');
    expect(plan.totals).toMatchObject({ translate: 3, unchanged: 0 });
  });

  it('plans a file once when scopes overlap', () => {
    const { options } = fixture();
    const plan = buildAssignment({ ...options, scopes: ['a', 'a/*', 'a'] });
    expect(all(plan.shards)).toEqual(['content-mdx/a/two.mdx']);
    expect(plan.totals.copy).toBe(1);
  });

  it('keeps to the scope it is given', () => {
    const { options } = fixture();
    const plan = buildAssignment({ ...options, scopes: ['b'] });
    expect(all(plan.shards)).toEqual(['content-mdx/b/three.mdx']);
    expect(plan.shards.flatMap((s) => s.remove)).toEqual(['content-mdx/b/gone.mdx']);
    expect(plan.shards.flatMap((s) => s.copy)).toEqual([]);
  });

  it('splits into as many shards as the limits ask for', () => {
    const { options } = fixture();
    const plan = buildAssignment({
      ...options,
      limits: { targetBytes: 1_000_000, targetFiles: 1, maxShards: 10 },
    });
    expect(plan.totals.shards).toBe(2);
    expect(plan.shards.map((s) => s.translate.length)).toEqual([1, 1]);
  });

  it('has no shards when nothing needs doing', () => {
    const { options, sourceRoot, targetRoot } = fixture();
    fs.rmSync(path.join(sourceRoot, 'content-mdx/a/two.mdx'));
    fs.rmSync(path.join(sourceRoot, 'content-mdx/b'), { recursive: true });
    fs.rmSync(path.join(sourceRoot, 'content-mdx/a/img.png'));
    fs.rmSync(path.join(targetRoot, 'content-mdx/a/two.mdx'));
    fs.rmSync(path.join(targetRoot, 'content-mdx/b'), { recursive: true });
    const plan = buildAssignment({ ...options, scopes: ['a'] });
    expect(plan.shards).toEqual([]);
    expect(plan.totals).toMatchObject({ translate: 0, copy: 0, remove: 0, unchanged: 1, shards: 0 });
  });

  it('records what it was planned from', () => {
    const { options } = fixture();
    expect(buildAssignment({ ...options, scopes: ['a'] })).toMatchObject({
      locale: 'es',
      sourceCommit: 'src123',
      targetCommit: 'tgt456',
      scopes: ['a'],
      exclude: ['upcoming'],
      mode: 'incremental',
    });
  });

  it('refuses a scope that is in neither tree', () => {
    const { options } = fixture();
    expect(() => buildAssignment({ ...options, scopes: ['nope'] })).toThrow(/neither the source nor the target/);
  });
});

describe('readAssignment', () => {
  function saved(mutate?: (value: Record<string, unknown>) => void): string {
    const { options, base } = fixture();
    const value = JSON.parse(JSON.stringify(buildAssignment(options))) as Record<string, unknown>;
    mutate?.(value);
    const file = path.join(base, 'assignment.json');
    fs.writeFileSync(file, JSON.stringify(value));
    return file;
  }

  it('reads back what buildAssignment made', () => {
    const { options, base } = fixture();
    const plan = buildAssignment(options);
    const file = path.join(base, 'assignment.json');
    fs.writeFileSync(file, JSON.stringify(plan));
    expect(readAssignment(file)).toEqual(plan);
  });

  it('names the file when it is not JSON', () => {
    const file = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'plan-')), 'a.json');
    fs.writeFileSync(file, '{"version": ');
    expect(() => readAssignment(file)).toThrow(`${file} is not a readable JSON file`);
  });

  it('names the file when it has no shards list', () => {
    expect(() => readAssignment(saved((v) => { v.shards = 'x'; }))).toThrow(/is not a shard assignment: it has no "shards" list/);
  });

  it('rejects a path that leaves content-mdx, since remove deletes what it names', () => {
    for (const bad of ['../outside.mdx', '/etc/passwd', 'other/a.mdx', 'content-mdx/../x.mdx', 'content-mdx//a.mdx', 'content-mdx\\a.mdx']) {
      const file = saved((v) => { (v.shards as { remove: string[] }[])[0]!.remove = [bad]; });
      expect(() => readAssignment(file), bad).toThrow(/is not a path under content-mdx\//);
    }
  });
});

describe('shardOf and shardPlan', () => {
  function setup() {
    const f = fixture();
    const assignment = buildAssignment({ ...f.options, limits: { targetBytes: 1_000_000, targetFiles: 1, maxShards: 10 } });
    const check = { sourceRoot: f.sourceRoot, locale: 'es', sourceCommit: 'src123', targetCommit: 'tgt456' };
    return { ...f, assignment, check };
  }

  it('hands back a shard by its 1-based number', () => {
    const { assignment } = setup();
    expect(shardOf(assignment, 2).index).toBe(2);
  });

  it('refuses a shard number the assignment does not have', () => {
    const { assignment } = setup();
    expect(() => shardOf(assignment, 3, 'plan.json')).toThrow('plan.json has 2 shards, so there is no shard 3');
    expect(() => shardOf(assignment, 0)).toThrow(/no shard 0/);
  });

  it('turns a shard into a plan with only its files', () => {
    const { assignment, check } = setup();
    const one = shardPlan(assignment, 1, check);
    const two = shardPlan(assignment, 2, check);
    expect([...one.translate, ...two.translate].sort()).toEqual(['content-mdx/a/two.mdx', 'content-mdx/b/three.mdx']);
    expect(one.unchanged).toEqual([]);
  });

  it('refuses a different locale or different commits', () => {
    const { assignment, check } = setup();
    expect(() => shardPlan(assignment, 1, { ...check, locale: 'ja-jp' })).toThrow(/for locale "es", not "ja-jp"/);
    expect(() => shardPlan(assignment, 1, { ...check, sourceCommit: 'other' })).toThrow(
      /made from sourceCommit src123, but this run is at other/,
    );
    expect(() => shardPlan(assignment, 1, { ...check, targetCommit: 'other' })).toThrow(/targetCommit tgt456/);
  });

  it('does not compare a commit that either side does not know', () => {
    const { assignment, check } = setup();
    expect(() => shardPlan(assignment, 1, { ...check, sourceCommit: null, targetCommit: null })).not.toThrow();
    expect(() => shardPlan({ ...assignment, sourceCommit: null }, 1, { ...check, sourceCommit: 'any' })).not.toThrow();
  });

  it('refuses a source clone that lacks files the plan named', () => {
    const { assignment, check, sourceRoot } = setup();
    const shard = assignment.shards[0]!;
    fs.rmSync(path.join(sourceRoot, shard.translate[0]!));
    expect(() => shardPlan(assignment, 1, check)).toThrow(/names 1 files the source does not have/);
  });
});

describe('matrixOf and summaryMarkdown', () => {
  it('makes a matrix entry for each shard, numbered with leading zeros', () => {
    const { options } = fixture();
    const plan = buildAssignment({ ...options, limits: { targetBytes: 1_000_000, targetFiles: 1, maxShards: 10 } });
    const matrix = matrixOf(plan);
    expect(matrix.include.map((m) => m.index)).toEqual(['001', '002']);
    expect(matrix.include[0]!.label).toMatch(/^001 \(1 files, 0\.0 MB\)$/);
  });

  it('gives a run with nothing to do one placeholder, because a matrix cannot be empty', () => {
    const { options } = fixture();
    const empty = { ...buildAssignment(options), shards: [] };
    expect(matrixOf(empty)).toEqual({ include: [{ index: '000', label: 'nothing to do' }] });
  });

  it('summarises the totals and lists every shard', () => {
    const { options } = fixture();
    const text = summaryMarkdown(buildAssignment({ ...options, scopes: ['a', 'b'] }));
    expect(text).toContain('Scope: `a`, `b`, mode `incremental`, skipping `upcoming`.');
    expect(text).toContain('- To translate: 2 files');
    expect(text).toContain('- Shards: 1');
    expect(text).toContain('| 001 | 2 | 0.0 | 1 | 1 |');
  });

  it('says everything for the whole tree and has no table when there is nothing to do', () => {
    const { options } = fixture();
    const empty = { ...buildAssignment(options), shards: [], scopes: [] as string[] };
    const text = summaryMarkdown(empty);
    expect(text).toContain('Scope: everything');
    expect(text).not.toContain('| Shard |');
  });
});
