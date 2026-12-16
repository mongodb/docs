// src/manifest.test.ts
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  emptyManifest,
  mergeManifests,
  readManifest,
  readManifestStrict,
  sha256File,
  writeManifest,
} from './manifest.js';
import type { Manifest, ManifestEntry } from './types.js';

function tmp(): string {
  return fs.mkdtempSync(path.join(os.tmpdir(), 'translation-sync-'));
}

describe('manifest', () => {
  it('returns the fallback when the file is absent', () => {
    const fallback = emptyManifest('es', '10gen/docs-mdx-en-us', null);
    expect(readManifest(path.join(tmp(), 'missing.json'), fallback)).toEqual(fallback);
  });

  it('round-trips a manifest', () => {
    const dir = tmp();
    const file = path.join(dir, 'translation-manifest.json');
    const manifest = emptyManifest('es', '10gen/docs-mdx-en-us', 'deadbeef');
    manifest.files['content-mdx/voyageai/index.mdx'] = {
      sourceSha256: 'sha',
      translatedAt: '2026-11-03T00:00:00Z',
      provider: 'openai',
      model: 'gpt-5.5',
    };
    writeManifest(file, manifest);
    expect(readManifest(file, emptyManifest('es', 'x', null))).toEqual(manifest);
  });

  it('writes through a temporary file and leaves none behind', () => {
    const dir = tmp();
    const file = path.join(dir, 'translation-manifest.json');
    fs.writeFileSync(`${file}.tmp`, 'half of a manifest from an earlier crash');
    const manifest = emptyManifest('es', '10gen/docs-mdx-en-us', 'abc');
    writeManifest(file, manifest);
    expect(fs.readdirSync(dir)).toEqual(['translation-manifest.json']);
    expect(readManifest(file, emptyManifest('es', 'x', null))).toEqual(manifest);
  });

  it('keeps the old manifest when the new one cannot be written', () => {
    const dir = tmp();
    const file = path.join(dir, 'translation-manifest.json');
    const old = emptyManifest('es', '10gen/docs-mdx-en-us', 'old');
    writeManifest(file, old);
    fs.mkdirSync(`${file}.tmp`);
    expect(() => writeManifest(file, emptyManifest('es', '10gen/docs-mdx-en-us', 'new'))).toThrow();
    expect(readManifest(file, emptyManifest('es', 'x', null))).toEqual(old);
  });

  it('hashes file contents deterministically', () => {
    const dir = tmp();
    const file = path.join(dir, 'a.txt');
    fs.writeFileSync(file, 'hello');
    const helloHash = sha256File(file);
    expect(sha256File(file)).toBe(helloHash);
    fs.writeFileSync(file, 'world');
    expect(sha256File(file)).not.toBe(helloHash);
  });
});

describe('mergeManifests', () => {
  const entry = (sha: string): ManifestEntry => ({
    sourceSha256: sha,
    translatedAt: '2026-12-14T00:00:00Z',
    provider: 'stub',
    model: null,
  });
  const A = 'content-mdx/a/index.mdx';
  const B = 'content-mdx/b/index.mdx';
  const C = 'content-mdx/c/index.mdx';

  function manifest(files: Record<string, ManifestEntry>, commit: string | null = 'abc'): Manifest {
    return { sourceRepository: '10gen/docs-mdx-en-us', sourceCommit: commit, targetLocale: 'es', files };
  }

  it('adds what each shard translated and keeps the rest of the base', () => {
    const base = manifest({ [C]: entry('c1') });
    const shardA = manifest({ [C]: entry('c1'), [A]: entry('a1') });
    const shardB = manifest({ [C]: entry('c1'), [B]: entry('b1') });
    const { manifest: merged, stats } = mergeManifests(base, [shardA, shardB]);
    expect(Object.keys(merged.files).sort()).toEqual([A, B, C]);
    expect(stats).toEqual({ added: 2, changed: 0, removed: 0, unchanged: 0 });
  });

  it('replaces an entry whose source changed', () => {
    const base = manifest({ [A]: entry('a1') });
    const { manifest: merged, stats } = mergeManifests(base, [manifest({ [A]: entry('a2') })]);
    expect(merged.files[A]!.sourceSha256).toBe('a2');
    expect(stats).toEqual({ added: 0, changed: 1, removed: 0, unchanged: 0 });
  });

  it('drops a key a shard removed without dropping keys other shards added', () => {
    const base = manifest({ [A]: entry('a1'), [B]: entry('b1') });
    const shardA = manifest({ [B]: entry('b1') });
    const shardC = manifest({ [A]: entry('a1'), [B]: entry('b1'), [C]: entry('c1') });
    const { manifest: merged, stats } = mergeManifests(base, [shardA, shardC]);
    expect(Object.keys(merged.files).sort()).toEqual([B, C]);
    expect(stats).toEqual({ added: 1, changed: 0, removed: 1, unchanged: 0 });
  });

  describe('a shard whose manifest has no changes (stopped early, or nothing to do)', () => {
    // Its manifest is the one it started from: the old commit and the base's files.
    const stopped = (base: Manifest): Manifest => ({ ...base, files: { ...base.files } });

    it('is ignored, so the finished shards still merge', () => {
      const base = manifest({ [A]: entry('a1') }, 'old');
      const finished = manifest({ [A]: entry('a1'), [B]: entry('b1') }, 'new');
      const { manifest: merged, stats } = mergeManifests(base, [finished, stopped(base)]);
      expect(Object.keys(merged.files).sort()).toEqual([A, B]);
      expect(merged.sourceCommit).toBe('new');
      expect(stats).toEqual({ added: 1, changed: 0, removed: 0, unchanged: 1 });
    });

    it('is ignored when it is listed first, and the merged commit still comes from a finished shard', () => {
      const base = manifest({ [A]: entry('a1') }, 'old');
      const finished = manifest({ [A]: entry('a1'), [C]: entry('c1') }, 'new');
      const { manifest: merged } = mergeManifests(base, [stopped(base), finished]);
      expect(merged.sourceCommit).toBe('new');
      expect(Object.keys(merged.files).sort()).toEqual([A, C]);
    });

    it('does not drop the keys it never reached', () => {
      const base = manifest({ [A]: entry('a1'), [B]: entry('b1') }, 'old');
      const { manifest: merged } = mergeManifests(base, [manifest({ [A]: entry('a1'), [B]: entry('b1'), [C]: entry('c1') }, 'new'), stopped(base)]);
      expect(Object.keys(merged.files).sort()).toEqual([A, B, C]);
    });

    it('leaves the base as it was when every shard stopped', () => {
      const base = manifest({ [A]: entry('a1') }, 'old');
      const { manifest: merged, stats } = mergeManifests(base, [stopped(base), stopped(base)]);
      expect(merged).toEqual(base);
      expect(stats).toEqual({ added: 0, changed: 0, removed: 0, unchanged: 2 });
    });

    it('still fails when two finished shards disagree on the source commit', () => {
      const base = manifest({ [A]: entry('a1') }, 'old');
      expect(() =>
        mergeManifests(base, [manifest({ [A]: entry('a1'), [B]: entry('b1') }, 'one'), manifest({ [A]: entry('a1'), [C]: entry('c1') }, 'two'), stopped(base)]),
      ).toThrow(/different source commits/);
    });
  });

  it('fails, naming both shards, when two shards changed the same key', () => {
    const base = manifest({});
    expect(() =>
      mergeManifests(
        base,
        [manifest({ [A]: entry('first') }), manifest({ [A]: entry('second') })],
        ['a.json', 'b.json'],
      ),
    ).toThrow(/a\.json and b\.json both changed content-mdx\/a\/index\.mdx/);
  });

  it('fails when one shard changed a key and another removed it', () => {
    const base = manifest({ [A]: entry('a1') });
    expect(() =>
      mergeManifests(base, [manifest({ [A]: entry('a2') }), manifest({})], ['a.json', 'b.json']),
    ).toThrow(/both changed/);
  });

  it('fails when two shards both removed the same key', () => {
    const base = manifest({ [A]: entry('a1') });
    expect(() => mergeManifests(base, [manifest({}), manifest({})])).toThrow(/shard 1 and shard 2 both changed/);
  });

  it('counts each key once, since a key two shards touch is an error', () => {
    const base = manifest({ [C]: entry('c1') });
    const { stats } = mergeManifests(base, [
      manifest({ [C]: entry('c1'), [A]: entry('a1') }),
      manifest({ [C]: entry('c1'), [B]: entry('b1') }),
    ]);
    expect(stats).toEqual({ added: 2, changed: 0, removed: 0, unchanged: 0 });
  });

  it('rejects shards from different source repositories', () => {
    const other: Manifest = { ...manifest({}), sourceRepository: '10gen/somewhere-else' };
    expect(() => mergeManifests(manifest({}), [manifest({}), other])).toThrow(/different source repositories/);
  });

  it('takes the source repository and commit from the shards', () => {
    const base = manifest({}, 'old');
    const { manifest: merged } = mergeManifests(base, [manifest({ [A]: entry('a1') }, 'new')]);
    expect(merged.sourceCommit).toBe('new');
    expect(merged.targetLocale).toBe('es');
  });

  it('does not change the base it was given', () => {
    const base = manifest({ [A]: entry('a1') });
    mergeManifests(base, [manifest({})]);
    expect(Object.keys(base.files)).toEqual([A]);
  });

  it('rejects shards from different source commits', () => {
    expect(() =>
      mergeManifests(manifest({}), [manifest({}, 'one'), manifest({}, 'two')]),
    ).toThrow(/different source commits/);
  });

  it('rejects a shard for another locale', () => {
    const other: Manifest = { ...manifest({}), targetLocale: 'ja-jp' };
    expect(() => mergeManifests(manifest({}), [other])).toThrow(/locale "ja-jp"/);
  });

  it('needs at least one shard', () => {
    expect(() => mergeManifests(manifest({}), [])).toThrow(/at least one shard/);
  });
});

describe('readManifestStrict', () => {
  function write(body: string): string {
    const file = path.join(tmp(), 'shard.json');
    fs.writeFileSync(file, body);
    return file;
  }

  it('reads a well-formed manifest', () => {
    const manifest = emptyManifest('es', '10gen/docs-mdx-en-us', 'abc');
    const file = write(JSON.stringify(manifest));
    expect(readManifestStrict(file)).toEqual(manifest);
  });

  it('names the file when it is not JSON', () => {
    const file = write('{"files": ');
    expect(() => readManifestStrict(file)).toThrow(`${file} is not a readable JSON file`);
  });

  it('names the file when the shape is wrong', () => {
    expect(() => readManifestStrict(write('[]'))).toThrow(/not a translation manifest: it is not a JSON object/);
    expect(() => readManifestStrict(write('{"targetLocale":"es"}'))).toThrow(/it has no "files" object/);
    expect(() => readManifestStrict(write('{"files":{},"sourceRepository":"x","sourceCommit":null}'))).toThrow(
      /it has no "targetLocale"/,
    );
    expect(() => readManifestStrict(write('{"files":{},"targetLocale":"es","sourceCommit":null}'))).toThrow(
      /it has no "sourceRepository"/,
    );
    expect(() =>
      readManifestStrict(write('{"files":{},"targetLocale":"es","sourceRepository":"x","sourceCommit":5}')),
    ).toThrow(/"sourceCommit" is not a string or null/);
  });
});
