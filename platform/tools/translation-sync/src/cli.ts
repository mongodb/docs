import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { isBackendName, BACKEND_NAMES, type BackendName } from '@mongodb-docs/translation-service';
import { headCommit, resolveAsOf, withWorktree } from './as-of.js';
import { resolveTarget } from './locale-targets.js';
import {
  MANIFEST_FILENAME,
  emptyManifest,
  mergeManifests,
  readManifest,
  readManifestStrict,
  writeManifest,
} from './manifest.js';
import { buildAssignment, matrixOf, readAssignment, summaryMarkdown, type PlanOptions } from './plan.js';
import { runToc, type TocRunOptions } from './run-toc.js';
import { buildStatus, statusMarkdown, type ReportContext } from './status.js';
import { runSync, type SyncOptions } from './sync.js';
import { TOC_PATH } from './toc.js';
import type { FileUsage } from './types.js';
import { mergeWarnings } from './merge-warnings.js';

export interface ParsedArgs {
  command: string;
  flags: Record<string, string | boolean>;
}

export function parseArgs(argv: string[]): ParsedArgs {
  const [command = '', ...rest] = argv;
  const flags: Record<string, string | boolean> = {};
  for (let i = 0; i < rest.length; i++) {
    const tok = rest[i]!;
    if (!tok.startsWith('--')) continue;
    const key = tok.slice(2);
    const next = rest[i + 1];
    if (next !== undefined && !next.startsWith('--')) {
      flags[key] = next;
      i++;
    } else {
      flags[key] = true;
    }
  }
  return { command, flags };
}

function str(flags: Record<string, string | boolean>, key: string, fallback: string): string {
  const value = flags[key];
  return typeof value === 'string' ? value : fallback;
}

/**
 * A bare `--key` or an empty value is usually an unset shell variable, not an
 * omission, so it is rejected rather than silently inferred.
 */
function optional(flags: Record<string, string | boolean>, key: string): string | undefined {
  if (!(key in flags)) return undefined;
  const value = flags[key];
  if (typeof value !== 'string' || value === '') throw new Error(`--${key} requires a value`);
  return value;
}

/**
 * A scope must be a relative path under content-mdx/. An absolute path or a
 * `..` segment would escape content-mdx/ and let the remove step delete
 * unrelated files, so reject both.
 */
export function validateScope(scope: string): string {
  const isAbsolute = scope.startsWith('/') || path.isAbsolute(scope) || /^[A-Za-z]:[\\/]/.test(scope);
  const escapes = scope.split(/[\\/]+/).includes('..');
  if (isAbsolute || escapes) {
    throw new Error(`--scope must be a relative path under content-mdx/ without ".."; got "${scope}"`);
  }
  if (scope === '') return scope;
  // `./a`, `a//b` and `a/` name the same directory, and the excluded-directory
  // check reads the string itself, so settle on one spelling here.
  const normalized = path.posix.normalize(scope.replace(/\\/g, '/')).replace(/\/$/, '');
  if (normalized === '.') throw new Error(`--scope "${scope}" is the whole tree; pass --scope "" for that`);
  if (normalized.includes('*') && !/^[^*]+\/\*$/.test(normalized)) {
    throw new Error(`--scope only supports a trailing "/*" (the files directly in a directory); got "${scope}"`);
  }
  return normalized;
}

/**
 * Splits a comma-separated `--scope` value. A blank value means the whole
 * tree, but a value made only of commas is rejected, since it is more likely a
 * typo than a request for everything.
 */
export function parseScopes(raw: string): string[] {
  if (raw.trim() === '') return [];
  const scopes = raw
    .split(',')
    .map((scope) => scope.trim())
    .filter((scope) => scope !== '')
    .map(validateScope);
  if (scopes.length === 0) throw new Error(`--scope has no scopes in it; got "${raw}"`);
  return [...new Set(scopes)];
}

/**
 * Splits a comma-separated directory-name list such as `--exclude`. A name with
 * a path separator is rejected because the match is on one directory name, so
 * `manual/upcoming` would silently match nothing.
 */
function parseDirNames(raw: string, flag: string): string[] {
  const names = raw
    .split(',')
    .map((name) => name.trim())
    .filter((name) => name !== '');
  for (const name of names) {
    if (/[\\/]/.test(name) || name === '.' || name === '..') {
      throw new Error(`--${flag} takes directory names, not paths; got "${name}"`);
    }
  }
  return [...new Set(names)];
}

export const parseExclude = (raw: string): string[] => parseDirNames(raw, 'exclude');

export const parseEnglishOnly = (raw: string): string[] => parseDirNames(raw, 'english-only');

/**
 * No defaults for `--backend` or `--model`: the model name selects the backend
 * and the backend supplies its default model. A default here overrides that
 * routing, which is how a `claude-*` model ended up on the OpenAI path.
 */
function translationOptions(
  flags: Record<string, string | boolean>,
): Pick<SyncOptions, 'mode' | 'backend' | 'model'> {
  const backendRaw = optional(flags, 'backend');
  if (backendRaw !== undefined && !isBackendName(backendRaw)) {
    throw new Error(`--backend must be one of: ${BACKEND_NAMES.join(', ')}; got "${backendRaw}"`);
  }
  const model = optional(flags, 'model');
  const modeRaw = str(flags, 'mode', 'incremental');
  if (modeRaw !== 'incremental' && modeRaw !== 'full') {
    throw new Error(`--mode must be incremental or full; got "${modeRaw}"`);
  }
  return {
    mode: modeRaw,
    ...(backendRaw === undefined ? {} : { backend: backendRaw as BackendName }),
    ...(model === undefined ? {} : { model }),
  };
}

function warningsOption(flags: Record<string, string | boolean>): { warningsOut?: string } {
  const out = optional(flags, 'warnings-out');
  return out === undefined ? {} : { warningsOut: out };
}

/** A shard number, written with or without leading zeros (`7` or `007`). */
export function parseShardIndex(raw: string): number {
  if (!/^\d+$/.test(raw) || Number(raw) < 1) throw new Error(`--shard must be a number from 1; got "${raw}"`);
  return Number(raw);
}

export function syncOptions(flags: Record<string, string | boolean>): SyncOptions {
  const planFile = optional(flags, 'plan');
  const shardRaw = optional(flags, 'shard');
  if ((planFile === undefined) !== (shardRaw === undefined)) {
    throw new Error('--plan and --shard go together: --plan names the assignment file and --shard the shard to run');
  }
  const base: SyncOptions = {
    sourceRoot: str(flags, 'source', ''),
    targetRoot: str(flags, 'target', ''),
    locale: str(flags, 'locale', 'es'),
    scopes: [],
    exclude: [],
    englishOnly: [],
    ...translationOptions(flags),
    sourceRepository: str(flags, 'source-repo', '10gen/docs-mdx-en-us'),
    sourceCommit: str(flags, 'source-commit', '') || null,
    targetCommit: str(flags, 'target-commit', '') || null,
    dryRun: flags['dry-run'] === true,
    ...warningsOption(flags),
  };

  if (planFile === undefined || shardRaw === undefined) {
    return {
      ...base,
      scopes: parseScopes(str(flags, 'scope', 'voyageai')),
      exclude: parseExclude(str(flags, 'exclude', '')),
      englishOnly: parseEnglishOnly(str(flags, 'english-only', 'upcoming')),
    };
  }

  for (const flag of ['scope', 'exclude', 'english-only', 'mode']) {
    if (flag in flags) {
      throw new Error(`--${flag} cannot be used with --plan: the assignment already holds the files to work on`);
    }
  }
  return { ...base, assigned: { assignment: readAssignment(planFile), index: parseShardIndex(shardRaw), file: planFile } };
}

export function planOptions(flags: Record<string, string | boolean>): { options: PlanOptions; outDir: string } {
  // The default scope of `sync` is a small docset. A plan that quietly took a
  // default would plan something nobody asked for, so the scope is required.
  if (!('scope' in flags) || typeof flags.scope !== 'string') {
    throw new Error('--scope is required for plan (use --scope "" for the whole tree)');
  }
  const outDir = optional(flags, 'out-dir');
  if (outDir === undefined) throw new Error('--out-dir is required: the folder to write the plan to');
  return {
    outDir,
    options: {
      sourceRoot: str(flags, 'source', ''),
      targetRoot: str(flags, 'target', ''),
      locale: str(flags, 'locale', 'es'),
      scopes: parseScopes(flags.scope),
      exclude: parseExclude(str(flags, 'exclude', '')),
      englishOnly: parseEnglishOnly(str(flags, 'english-only', 'upcoming')),
      mode: translationOptions(flags).mode,
      sourceRepository: str(flags, 'source-repo', '10gen/docs-mdx-en-us'),
      sourceCommit: str(flags, 'source-commit', '') || null,
      targetCommit: str(flags, 'target-commit', '') || null,
    },
  };
}

export function tocOptions(flags: Record<string, string | boolean>): TocRunOptions {
  return {
    sourceRoot: str(flags, 'source', ''),
    targetRoot: str(flags, 'target', ''),
    locale: str(flags, 'locale', 'es'),
    ...translationOptions(flags),
    dryRun: flags['dry-run'] === true,
    ...warningsOption(flags),
  };
}

const logLine = (line: string): void => {
  process.stdout.write(`${line}\n`);
};

/** Reads nothing but the two clones, so it runs on its own, with no backend or API key. */
export function runStatusCommand(flags: Record<string, string | boolean>): { markdown: string; json: string } {
  const sourceRoot = str(flags, 'source', '');
  const targetRoot = str(flags, 'target', '');
  if (!sourceRoot || !targetRoot) throw new Error('--source and --target are required');
  const locale = str(flags, 'locale', 'es');
  const asOf = optional(flags, 'as-of') ?? null;
  const base = {
    targetRoot,
    locale,
    scopes: parseScopes(str(flags, 'scope', '')),
    exclude: parseExclude(str(flags, 'exclude', 'upcoming')),
    englishOnly: parseEnglishOnly(str(flags, 'english-only', 'upcoming')),
  };
  const head = headCommit(sourceRoot);
  const baselineCommit = asOf === null ? head : resolveAsOf(sourceRoot, asOf);
  const report =
    asOf === null || baselineCommit === head
      ? buildStatus({ ...base, sourceRoot })
      : withWorktree(sourceRoot, baselineCommit!, (dir) => buildStatus({ ...base, sourceRoot: dir, headRoot: sourceRoot }));
  const ctx: ReportContext = {
    sourceRepository: str(flags, 'source-repo', '10gen/docs-mdx-en-us'),
    targetRepository: resolveTarget(locale).repo,
    baselineCommit,
    headCommit: head,
    targetCommit: headCommit(targetRoot),
    asOf,
  };
  return {
    markdown: statusMarkdown(report, ctx),
    json: `${JSON.stringify({ ...ctx, exclude: base.exclude, englishOnly: base.englishOnly, ...report }, null, 2)}\n`,
  };
}

function usageLine(usage: FileUsage): string {
  const dollars = usage.cost_dollars.toFixed(4);
  const cost =
    usage.calls === 0
      ? ''
      : usage.cost_version === null
        ? ' cost=unpriced'
        : usage.unpriced_calls > 0 || usage.calls_with_usage < usage.calls
          ? ` partial_cost=$${dollars}`
          : ` cost=$${dollars}`;
  return (
    `usage: calls=${usage.calls} input=${usage.input} output=${usage.output}` +
    `${usage.attempts !== usage.calls ? ` attempts=${usage.attempts}` : ''}${cost}\n`
  );
}

export async function main(argv: string[]): Promise<number> {
  const { command, flags } = parseArgs(argv);
  if (command === 'resolve-target') {
    process.stdout.write(`${resolveTarget(str(flags, 'locale', 'es')).repo}\n`);
    return 0;
  }
  if (command === 'sync') {
    const options = syncOptions(flags);
    if (!options.sourceRoot || !options.targetRoot) {
      throw new Error('--source and --target are required');
    }
    const summary = await runSync(options, { log: logLine });
    process.stdout.write(
      `translated=${summary.translated.length} copied=${summary.copied.length} ` +
        `removed=${summary.removed.length} failed=${summary.failures.length}\n`,
    );

    if (summary.usage) process.stdout.write(usageLine(summary.usage));
    if (summary.warnings) process.stdout.write(`warnings=${summary.warnings}\n`);

    for (const failure of summary.failures) {
      process.stderr.write(`FAIL ${failure.file}: ${failure.error}\n`);
    }
    return summary.failures.length > 0 ? 1 : 0;
  }
  if (command === 'plan') {
    const { options, outDir } = planOptions(flags);
    if (!options.sourceRoot || !options.targetRoot) {
      throw new Error('--source and --target are required');
    }
    const assignment = buildAssignment(options);
    fs.mkdirSync(outDir, { recursive: true });
    fs.writeFileSync(path.join(outDir, 'assignment.json'), `${JSON.stringify(assignment)}\n`);
    fs.writeFileSync(path.join(outDir, 'matrix.json'), `${JSON.stringify(matrixOf(assignment))}\n`);
    fs.writeFileSync(path.join(outDir, 'summary.md'), summaryMarkdown(assignment));
    const { totals } = assignment;
    process.stdout.write(
      `planned translate=${totals.translate} (${(totals.translateBytes / (1024 * 1024)).toFixed(1)} MB) ` +
        `copy=${totals.copy} remove=${totals.remove} unchanged=${totals.unchanged} shards=${totals.shards}\n`,
    );
    return 0;
  }
  if (command === 'toc') {
    const options = tocOptions(flags);
    if (!options.sourceRoot || !options.targetRoot) {
      throw new Error('--source and --target are required');
    }
    const { toc, failures, usage, warnings } = await runToc(options, { log: logLine });
    if (toc.status === 'synced') {
      process.stdout.write(
        `toc: translated=${toc.translated} reused=${toc.reused} removed=${toc.removed} failed=${toc.failures.length}\n`,
      );
    } else if (failures.length === 0) {
      process.stdout.write(`toc: skipped (the source has no ${TOC_PATH})\n`);
    }
    if (usage) process.stdout.write(usageLine(usage));
    if (warnings > 0) process.stdout.write(`warnings=${warnings}\n`);
    for (const failure of failures) {
      process.stderr.write(`FAIL ${failure.file}: ${failure.error}\n`);
    }
    return failures.length > 0 ? 1 : 0;
  }
  if (command === 'merge-warnings') {
    const target = str(flags, 'target', '');
    const runId = str(flags, 'run-id', '');
    if (!target || !runId) throw new Error('--target and --run-id are required');
    const files = str(flags, 'files', '')
      .split(',')
      .map((file) => file.trim())
      .filter((file) => file !== '');
    const result = mergeWarnings({ files, targetRoot: target, runId, now: new Date() });
    process.stdout.write(result.markdown);
    process.stderr.write(
      (result.written === null ? 'warnings: none' : `warnings: ${result.count} written to ${result.written}`) +
        (result.skipped > 0 ? ` (${result.skipped} unreadable line(s) skipped)` : '') +
        '\n',
    );
    return 0;
  }
  if (command === 'merge-manifest') {
    const target = str(flags, 'target', '');
    const locale = str(flags, 'locale', '');
    const shardFiles = str(flags, 'shards', '')
      .split(',')
      .map((file) => file.trim())
      .filter((file) => file !== '');
    if (!target || !locale || shardFiles.length === 0) {
      throw new Error('--target, --locale and --shards (comma-separated manifest files) are required');
    }
    const shards = shardFiles.map((file) => readManifestStrict(file));
    const first = shards[0]!;
    const manifestPath = path.join(target, MANIFEST_FILENAME);
    const base = readManifest(manifestPath, emptyManifest(locale, first.sourceRepository, first.sourceCommit));
    if (base.targetLocale !== locale) {
      throw new Error(`The manifest in ${target} is for locale "${base.targetLocale}", not "${locale}"`);
    }
    const { manifest, stats } = mergeManifests(base, shards, shardFiles);
    writeManifest(manifestPath, manifest);
    process.stdout.write(
      `merged shards=${shards.length} added=${stats.added} changed=${stats.changed} ` +
        `removed=${stats.removed}${stats.unchanged > 0 ? ` unchanged=${stats.unchanged}` : ''}\n`,
    );
    return 0;
  }
  if (command === 'status') {
    const { markdown, json } = runStatusCommand(flags);
    const outDir = optional(flags, 'out-dir');
    if (outDir !== undefined) {
      fs.mkdirSync(outDir, { recursive: true });
      fs.writeFileSync(path.join(outDir, 'status.md'), markdown);
      fs.writeFileSync(path.join(outDir, 'status.json'), json);
    }
    process.stdout.write(markdown);
    return 0;
  }
  process.stderr.write(
    `Unknown command: "${command}". Commands: sync, plan, toc, merge-manifest, resolve-target, status\n`,
  );
  return 2;
}

const invokedDirectly =
  process.argv[1] !== undefined && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);

if (invokedDirectly) {
  main(process.argv.slice(2))
    .then((code) => process.exit(code))
    .catch((error: unknown) => {
      process.stderr.write(`${error instanceof Error ? error.message : String(error)}\n`);
      process.exit(1);
    });
}
