const MIB = 1024 * 1024;

/**
 * What one shard should aim for. About three hours of work at the measured
 * 0.8 MB or 150 files an hour, well inside the 6 hour job limit.
 */
export interface ShardLimits {
  targetBytes: number;
  targetFiles: number;
  /** The most shards one run may have; the workflow matrix allows 256. */
  maxShards: number;
}

export const DEFAULT_LIMITS: ShardLimits = {
  targetBytes: 2.4 * MIB,
  targetFiles: 400,
  maxShards: 256,
};

/** A file costs its size plus this much, since each one is a separate request. */
export const PER_FILE_COST = 4096;

export interface SizedFile {
  rel: string;
  bytes: number;
}

export interface Shard {
  /** 1-based. */
  index: number;
  translate: string[];
  copy: string[];
  remove: string[];
  /** Source bytes of the files to translate. */
  bytes: number;
}

/**
 * How many shards the files to translate need: one per target size or target
 * file count, whichever asks for more. Copies and removals are cheap, so they
 * never add a shard, but a run with only those still needs one.
 */
export function shardCount(
  translate: SizedFile[],
  other: { copy: number; remove: number },
  limits: ShardLimits = DEFAULT_LIMITS,
): number {
  if (translate.length === 0) return other.copy + other.remove > 0 ? 1 : 0;
  const bytes = translate.reduce((sum, file) => sum + file.bytes, 0);
  const needed = Math.max(Math.ceil(bytes / limits.targetBytes), Math.ceil(translate.length / limits.targetFiles), 1);
  if (needed > limits.maxShards) {
    throw new Error(
      `${translate.length} files (${(bytes / MIB).toFixed(1)} MB) need ${needed} shards, more than the limit of ` +
        `${limits.maxShards}. Plan a narrower scope.`,
    );
  }
  return needed;
}

/**
 * Splits the work into `count` shards. Files to translate go largest first,
 * each to the shard with the least work so far, which keeps the shards close
 * to even and the slowest one as short as it can be. The order depends only on
 * the files, so the same inputs always give the same shards. Copies and
 * removals are cheap and are dealt out in turn.
 */
export function assignShards(
  translate: SizedFile[],
  copy: string[],
  remove: string[],
  count: number,
): Shard[] {
  if (count === 0) return [];
  const shards: Shard[] = Array.from({ length: count }, (_, i) => ({
    index: i + 1,
    translate: [],
    copy: [],
    remove: [],
    bytes: 0,
  }));
  const cost = new Array<number>(count).fill(0);

  const bySize = [...translate].sort((a, b) => b.bytes - a.bytes || (a.rel < b.rel ? -1 : a.rel > b.rel ? 1 : 0));
  for (const file of bySize) {
    let lightest = 0;
    for (let i = 1; i < count; i++) if (cost[i]! < cost[lightest]!) lightest = i;
    const shard = shards[lightest]!;
    shard.translate.push(file.rel);
    shard.bytes += file.bytes;
    cost[lightest]! += file.bytes + PER_FILE_COST;
  }

  [...copy].sort().forEach((rel, i) => shards[i % count]!.copy.push(rel));
  [...remove].sort().forEach((rel, i) => shards[i % count]!.remove.push(rel));
  for (const shard of shards) shard.translate.sort();
  return shards;
}
