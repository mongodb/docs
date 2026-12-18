import { describe, expect, it } from 'vitest';
import { DEFAULT_LIMITS, PER_FILE_COST, assignShards, shardCount, type SizedFile } from './shards.js';

const MIB = 1024 * 1024;
const limits = { targetBytes: 10_000, targetFiles: 4, maxShards: 8 };
const files = (...sizes: number[]): SizedFile[] => sizes.map((bytes, i) => ({ rel: `content-mdx/d/f${i}.mdx`, bytes }));

describe('shardCount', () => {
  it('is 0 when there is nothing to do and 1 when only copies or removals are left', () => {
    expect(shardCount([], { copy: 0, remove: 0 }, limits)).toBe(0);
    expect(shardCount([], { copy: 3, remove: 0 }, limits)).toBe(1);
    expect(shardCount([], { copy: 0, remove: 2 }, limits)).toBe(1);
  });

  it('uses the larger of the size count and the file count', () => {
    expect(shardCount(files(1, 1, 1, 1), { copy: 0, remove: 0 }, limits)).toBe(1);
    expect(shardCount(files(1, 1, 1, 1, 1), { copy: 0, remove: 0 }, limits)).toBe(2);
    expect(shardCount(files(9_000, 9_000), { copy: 0, remove: 0 }, limits)).toBe(2);
    expect(shardCount(files(25_000), { copy: 0, remove: 0 }, limits)).toBe(3);
  });

  it('refuses a run that needs more shards than the limit, naming the size', () => {
    expect(() => shardCount(files(...new Array<number>(40).fill(1)), { copy: 0, remove: 0 }, limits)).toThrow(
      /40 files .* need 10 shards, more than the limit of 8\. Plan a narrower scope/,
    );
  });

  it('has defaults of about 2.4 MB, 400 files and the 256-job matrix', () => {
    expect(DEFAULT_LIMITS.targetBytes).toBeCloseTo(2.4 * MIB);
    expect(DEFAULT_LIMITS.targetFiles).toBe(400);
    expect(DEFAULT_LIMITS.maxShards).toBe(256);
  });
});

describe('assignShards', () => {
  it('returns no shards for a count of 0', () => {
    expect(assignShards([], [], [], 0)).toEqual([]);
  });

  it('puts every file in exactly one shard', () => {
    const sized = files(500, 400, 300, 200, 100, 50, 25);
    const shards = assignShards(sized, ['content-mdx/d/a.png', 'content-mdx/d/b.png'], ['content-mdx/d/old.mdx'], 3);
    const translated = shards.flatMap((s) => s.translate).sort();
    expect(translated).toEqual(sized.map((f) => f.rel).sort());
    expect(shards.flatMap((s) => s.copy).sort()).toEqual(['content-mdx/d/a.png', 'content-mdx/d/b.png']);
    expect(shards.flatMap((s) => s.remove)).toEqual(['content-mdx/d/old.mdx']);
    expect(shards.map((s) => s.index)).toEqual([1, 2, 3]);
  });

  it('balances the shards, largest files first', () => {
    const shards = assignShards(files(9, 8, 7, 6, 5, 4, 3, 2, 1), [], [], 3);
    const bytes = shards.map((s) => s.bytes);
    expect(bytes.reduce((a, b) => a + b, 0)).toBe(45);
    expect(Math.max(...bytes) - Math.min(...bytes)).toBeLessThanOrEqual(2);
    expect(shards.map((s) => s.translate.length)).toEqual([3, 3, 3]);
  });

  it('counts a per-file cost, so many tiny files do not pile into one shard', () => {
    const tiny = files(...new Array<number>(20).fill(1));
    const big = [{ rel: 'content-mdx/d/big.mdx', bytes: PER_FILE_COST * 5 }];
    const shards = assignShards([...big, ...tiny], [], [], 2);
    expect(shards.map((s) => s.translate.length).sort((a, b) => a - b)).toEqual([8, 13]);
  });

  it('gives a file bigger than the rest a shard to itself and spreads the others', () => {
    const shards = assignShards(files(1_000_000, 10, 10, 10, 10), [], [], 3);
    expect(shards[0]!.translate).toHaveLength(1);
    expect(shards[1]!.translate.length + shards[2]!.translate.length).toBe(4);
  });

  it('gives the same shards for the same files whatever order they come in', () => {
    const sized = files(500, 500, 400, 400, 300, 100, 100, 100);
    const a = assignShards(sized, ['content-mdx/d/c.png', 'content-mdx/d/a.png'], [], 3);
    const b = assignShards([...sized].reverse(), ['content-mdx/d/a.png', 'content-mdx/d/c.png'], [], 3);
    expect(b).toEqual(a);
  });

  it('breaks ties by path, so equal sizes still give one answer', () => {
    const equal: SizedFile[] = ['z', 'a', 'm', 'b'].map((n) => ({ rel: `content-mdx/d/${n}.mdx`, bytes: 100 }));
    const shards = assignShards(equal, [], [], 2);
    expect(shards[0]!.translate).toEqual(['content-mdx/d/a.mdx', 'content-mdx/d/m.mdx']);
    expect(shards[1]!.translate).toEqual(['content-mdx/d/b.mdx', 'content-mdx/d/z.mdx']);
  });

  it('deals copies and removals out in turn, and sorts what each shard translates', () => {
    const shards = assignShards(files(3, 2, 1), ['content-mdx/d/3.png', 'content-mdx/d/1.png', 'content-mdx/d/2.png'], [], 2);
    expect(shards[0]!.copy).toEqual(['content-mdx/d/1.png', 'content-mdx/d/3.png']);
    expect(shards[1]!.copy).toEqual(['content-mdx/d/2.png']);
    for (const shard of shards) expect(shard.translate).toEqual([...shard.translate].sort());
  });

  it('can make a shard that only copies and removes', () => {
    const shards = assignShards([], ['content-mdx/d/a.png'], ['content-mdx/d/gone.mdx'], 1);
    expect(shards).toEqual([
      { index: 1, translate: [], copy: ['content-mdx/d/a.png'], remove: ['content-mdx/d/gone.mdx'], bytes: 0 },
    ]);
  });
});
