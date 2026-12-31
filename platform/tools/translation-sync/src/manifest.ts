import { createHash } from 'node:crypto';
import fs from 'node:fs';
import { isDeepStrictEqual } from 'node:util';
import type { Manifest } from './types.js';

export const MANIFEST_FILENAME = 'translation-manifest.json';

export function emptyManifest(
  targetLocale: string,
  sourceRepository: string,
  sourceCommit: string | null,
): Manifest {
  return { sourceRepository, sourceCommit, targetLocale, files: {} };
}

export function readManifest(file: string, fallback: Manifest): Manifest {
  if (!fs.existsSync(file)) return fallback;
  return JSON.parse(fs.readFileSync(file, 'utf8')) as Manifest;
}

/**
 * Writes to a temporary file and renames it over the manifest, so a process
 * killed mid-write leaves the old manifest or the whole new one, never half of it.
 */
export function writeManifest(file: string, manifest: Manifest): void {
  const tmp = `${file}.tmp`;
  fs.writeFileSync(tmp, `${JSON.stringify(manifest, null, 2)}\n`);
  fs.renameSync(tmp, file);
}

export interface MergeStats {
  added: number;
  changed: number;
  removed: number;
  /** Shards whose manifest is exactly the base: they stopped early or had nothing to do. */
  unchanged: number;
}

/**
 * Reads a manifest that someone else produced, such as a shard's copy, and
 * rejects anything that is not one with an error that names the file, instead
 * of a `TypeError` later on.
 */
export function readManifestStrict(file: string): Manifest {
  let parsed: unknown;
  try {
    parsed = JSON.parse(fs.readFileSync(file, 'utf8'));
  } catch (error) {
    throw new Error(`${file} is not a readable JSON file: ${error instanceof Error ? error.message : String(error)}`);
  }
  const m = parsed as Partial<Manifest> | null;
  const problem =
    typeof m !== 'object' || m === null || Array.isArray(m)
      ? 'it is not a JSON object'
      : typeof m.files !== 'object' || m.files === null || Array.isArray(m.files)
        ? 'it has no "files" object'
        : typeof m.targetLocale !== 'string'
          ? 'it has no "targetLocale"'
          : typeof m.sourceRepository !== 'string'
            ? 'it has no "sourceRepository"'
            : m.sourceCommit !== null && typeof m.sourceCommit !== 'string'
              ? 'its "sourceCommit" is not a string or null'
              : null;
  if (problem) throw new Error(`${file} is not a translation manifest: ${problem}`);
  return m as Manifest;
}

/**
 * Folds the manifests of parallel shards into one. `base` must be the manifest
 * every shard started from: what a shard did is its difference from it, so an
 * entry that is new or different was translated, and a key the shard no longer
 * has was removed. A key that `base` gained after the shards started would
 * look removed, so the caller has to merge against the target the shards
 * cloned.
 *
 * Shards must cover different files. If two of them changed or removed the
 * same key (scopes that overlap), the merge fails and names both, because
 * either choice would silently keep one shard's work and drop the other's.
 * `names` labels the shards in that error.
 */
export function mergeManifests(
  base: Manifest,
  shards: Manifest[],
  names: string[] = shards.map((_, i) => `shard ${i + 1}`),
): { manifest: Manifest; stats: MergeStats } {
  if (shards.length === 0) throw new Error('merge-manifest needs at least one shard manifest');
  for (const [i, shard] of shards.entries()) {
    if (shard.targetLocale !== base.targetLocale) {
      throw new Error(
        `${names[i]} is for locale "${shard.targetLocale}", but the target is "${base.targetLocale}"`,
      );
    }
    if (shard.sourceRepository !== shards[0]!.sourceRepository) {
      throw new Error(
        `Shards synced from different source repositories (${shards[0]!.sourceRepository} and ${shard.sourceRepository})`,
      );
    }
  }

  // A sync writes its manifest after each file it translates, so a shard that
  // was killed or crashed before its first one uploads the manifest it started
  // from. It carries the old source commit and would fail the commit check
  // below, which would stop every other shard from being published. A shard
  // that finished with nothing to change (a retry at the same source commit)
  // writes the same manifest, so the two cannot be told apart here. Skipping
  // either is right, since neither adds anything; the publish table shows
  // which shards printed no summary.
  const hasNoChanges = (shard: Manifest): boolean =>
    shard.sourceRepository === base.sourceRepository &&
    shard.sourceCommit === base.sourceCommit &&
    isDeepStrictEqual(shard.files, base.files);
  const finished = shards.map((shard, i) => ({ shard, i })).filter(({ shard }) => !hasNoChanges(shard));
  const unchanged = shards.length - finished.length;

  const first = finished[0]?.shard;
  if (!first) {
    return {
      manifest: { ...base, files: { ...base.files } },
      stats: { added: 0, changed: 0, removed: 0, unchanged },
    };
  }
  for (const { shard } of finished) {
    if (shard.sourceCommit !== first.sourceCommit) {
      throw new Error(
        `Shards synced from different source commits (${first.sourceCommit} and ${shard.sourceCommit}); ` +
          'pin one source commit for the whole run',
      );
    }
  }

  const files = { ...base.files };
  const stats: MergeStats = { added: 0, changed: 0, removed: 0, unchanged };
  const touchedBy = new Map<string, number>();
  const touch = (rel: string, shard: number): void => {
    const other = touchedBy.get(rel);
    if (other !== undefined) {
      throw new Error(
        `${names[other]} and ${names[shard]} both changed ${rel}. ` +
          'Shards must cover different files; check their scopes for overlap.',
      );
    }
    touchedBy.set(rel, shard);
  };

  for (const { shard, i } of finished) {
    for (const [rel, entry] of Object.entries(shard.files)) {
      const before = base.files[rel];
      if (before !== undefined && isDeepStrictEqual(before, entry)) continue;
      touch(rel, i);
      if (before === undefined) stats.added++;
      else stats.changed++;
      files[rel] = entry;
    }
    for (const rel of Object.keys(base.files)) {
      if (rel in shard.files) continue;
      touch(rel, i);
      stats.removed++;
      delete files[rel];
    }
  }

  return {
    manifest: {
      sourceRepository: first.sourceRepository,
      sourceCommit: first.sourceCommit,
      targetLocale: base.targetLocale,
      files,
    },
    stats,
  };
}

export function sha256File(file: string): string {
  return createHash('sha256').update(fs.readFileSync(file)).digest('hex');
}
