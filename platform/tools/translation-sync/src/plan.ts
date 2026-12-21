import fs from 'node:fs';
import path from 'node:path';
import { planSync } from './detect.js';
import { MANIFEST_FILENAME, emptyManifest, readManifest } from './manifest.js';
import { DEFAULT_LIMITS, assignShards, shardCount, type Shard, type ShardLimits } from './shards.js';
import type { FilePlan } from './types.js';

const MIB = 1024 * 1024;

export interface PlanOptions {
  sourceRoot: string;
  targetRoot: string;
  locale: string;
  /** Empty means the whole content-mdx/ tree. */
  scopes: string[];
  exclude: string[];
  englishOnly?: string[];
  mode: 'incremental' | 'full';
  sourceRepository: string;
  sourceCommit: string | null;
  targetCommit: string | null;
  limits?: ShardLimits;
}

export interface AssignmentTotals {
  translate: number;
  translateBytes: number;
  copy: number;
  remove: number;
  unchanged: number;
  shards: number;
}

/** The whole run's work, split into shards. Every shard of a run reads the same file. */
export interface Assignment {
  locale: string;
  sourceCommit: string | null;
  targetCommit: string | null;
  scopes: string[];
  exclude: string[];
  englishOnly: string[];
  mode: 'incremental' | 'full';
  totals: AssignmentTotals;
  shards: Shard[];
}

/**
 * Works out which files need translating, copying or removing, the same way
 * `sync` does, and splits them into shards by size, whatever directory they are
 * in. A file that two scopes both name is planned once.
 */
export function buildAssignment(options: PlanOptions): Assignment {
  const manifest = readManifest(
    path.join(options.targetRoot, MANIFEST_FILENAME),
    emptyManifest(options.locale, options.sourceRepository, options.sourceCommit),
  );
  const plan = planSync({
    sourceRoot: options.sourceRoot,
    targetRoot: options.targetRoot,
    manifest,
    scopes: options.scopes,
    exclude: options.exclude,
    englishOnly: options.englishOnly,
    mode: options.mode,
  });

  // A file whose hash matches but which is missing from the target is restored,
  // so it is translated again like a changed one.
  const missing = plan.unchanged.filter((rel) => !fs.existsSync(path.join(options.targetRoot, rel)));
  const translate = [...new Set([...plan.translate, ...missing])].sort().map((rel) => ({
    rel,
    bytes: fs.statSync(path.join(options.sourceRoot, rel)).size,
  }));

  const limits = options.limits ?? DEFAULT_LIMITS;
  const count = shardCount(translate, { copy: plan.copy.length, remove: plan.remove.length }, limits);
  return {
    locale: options.locale,
    sourceCommit: options.sourceCommit,
    targetCommit: options.targetCommit,
    scopes: options.scopes,
    exclude: options.exclude,
    englishOnly: options.englishOnly ?? [],
    mode: options.mode,
    totals: {
      translate: translate.length,
      translateBytes: translate.reduce((sum, file) => sum + file.bytes, 0),
      copy: plan.copy.length,
      remove: plan.remove.length,
      unchanged: plan.unchanged.length - missing.length,
      shards: count,
    },
    shards: assignShards(translate, plan.copy, plan.remove, count),
  };
}

/**
 * Reads an assignment. `plan` wrote it earlier in the same run, so the only
 * check is the one that matters for safety: `remove` deletes whatever it
 * names, so a path that leaves content-mdx/ is rejected.
 */
export function readAssignment(file: string): Assignment {
  let assignment: Assignment;
  try {
    assignment = JSON.parse(fs.readFileSync(file, 'utf8')) as Assignment;
  } catch (error) {
    throw new Error(`${file} is not a readable JSON file: ${error instanceof Error ? error.message : String(error)}`);
  }
  if (!Array.isArray(assignment?.shards)) throw new Error(`${file} is not a shard assignment: it has no "shards" list`);
  for (const shard of assignment.shards) {
    for (const rel of [...shard.translate, ...shard.copy, ...shard.remove]) {
      const parts = rel.split('/');
      if (parts[0] !== 'content-mdx' || parts.length < 2 || parts.includes('..') || parts.includes('') || rel.includes('\\')) {
        throw new Error(`${file} is not a shard assignment: "${rel}" is not a path under content-mdx/`);
      }
    }
  }
  return assignment;
}

/** One shard of an assignment, by its 1-based number. */
export function shardOf(assignment: Assignment, index: number, file = 'the assignment'): Shard {
  const shard = assignment.shards[index - 1];
  if (!Number.isInteger(index) || !shard) {
    throw new Error(`${file} has ${assignment.shards.length} shards, so there is no shard ${index}`);
  }
  return shard;
}

/**
 * The files one shard works on, as a plan `sync` can run. The assignment is only
 * valid for the commits it was made from, so a shard whose clones are at other
 * commits would translate the wrong files or skip some; both are refused.
 */
export function shardPlan(
  assignment: Assignment,
  index: number,
  check: { sourceRoot: string; locale: string; sourceCommit: string | null; targetCommit: string | null },
  file = 'the assignment',
): FilePlan {
  const shard = shardOf(assignment, index, file);
  if (assignment.locale !== check.locale) {
    throw new Error(`${file} is for locale "${assignment.locale}", not "${check.locale}"`);
  }
  for (const key of ['sourceCommit', 'targetCommit'] as const) {
    if (check[key] !== null && assignment[key] !== null && check[key] !== assignment[key]) {
      throw new Error(`${file} was made from ${key} ${assignment[key]}, but this run is at ${check[key]}`);
    }
  }
  const absent = [...shard.translate, ...shard.copy].filter((rel) => !fs.existsSync(path.join(check.sourceRoot, rel)));
  if (absent.length > 0) {
    throw new Error(
      `${file} names ${absent.length} files the source does not have (first: ${absent[0]}); ` +
        'the source clone is not the commit the plan was made from',
    );
  }
  return { translate: shard.translate, copy: shard.copy, remove: shard.remove, unchanged: [] };
}

/** The shards as a GitHub Actions matrix: a number and a label for the job name. */
export function matrixOf(assignment: Assignment): { include: { index: string; label: string }[] } {
  // A matrix cannot be empty, so a run with nothing to do gets one placeholder
  // that the workflow skips by checking the shard count.
  if (assignment.shards.length === 0) return { include: [{ index: '000', label: 'nothing to do' }] };
  return {
    include: assignment.shards.map((shard) => {
      const index = String(shard.index).padStart(3, '0');
      return { index, label: `${index} (${shard.translate.length} files, ${(shard.bytes / MIB).toFixed(1)} MB)` };
    }),
  };
}

/** What a run is going to do, for the job summary of the plan. */
export function summaryMarkdown(assignment: Assignment): string {
  const { totals } = assignment;
  const scope = assignment.scopes.length > 0 ? assignment.scopes.map((s) => `\`${s}\``).join(', ') : 'everything';
  const lines = [
    '## Plan',
    '',
    `Scope: ${scope}, mode \`${assignment.mode}\`, skipping ${assignment.exclude.map((e) => `\`${e}\``).join(', ') || 'nothing'}.` +
      (assignment.englishOnly.length > 0
        ? ` Copying ${assignment.englishOnly.map((e) => `\`${e}\``).join(', ')} in English.`
        : ''),
    '',
    `- To translate: ${totals.translate} files (${(totals.translateBytes / MIB).toFixed(1)} MB)`,
    `- To copy: ${totals.copy}, to remove: ${totals.remove}, unchanged: ${totals.unchanged}`,
    `- Shards: ${totals.shards}`,
    '',
  ];
  if (assignment.shards.length > 0) {
    lines.push('| Shard | Files | MB | Copy | Remove |', '|---|---|---|---|---|');
    for (const shard of assignment.shards) {
      lines.push(
        `| ${String(shard.index).padStart(3, '0')} | ${shard.translate.length} | ${(shard.bytes / MIB).toFixed(1)} | ${shard.copy.length} | ${shard.remove.length} |`,
      );
    }
    lines.push('');
  }
  return lines.join('\n');
}
