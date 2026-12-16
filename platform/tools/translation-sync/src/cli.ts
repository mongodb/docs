import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { isBackendName, BACKEND_NAMES, type BackendName } from '@mongodb-docs/translation-service';
import { resolveTarget } from './locale-targets.js';
import {
  MANIFEST_FILENAME,
  emptyManifest,
  mergeManifests,
  readManifest,
  readManifestStrict,
  writeManifest,
} from './manifest.js';
import { runToc, type TocRunOptions } from './run-toc.js';
import { runSync, type SyncOptions } from './sync.js';
import { TOC_PATH } from './toc.js';
import type { FileUsage } from './types.js';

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
 * Splits a comma-separated `--exclude` value into directory names. A name with
 * a path separator is rejected because the match is on one directory name, so
 * `manual/upcoming` would silently match nothing.
 */
export function parseExclude(raw: string): string[] {
  const names = raw
    .split(',')
    .map((name) => name.trim())
    .filter((name) => name !== '');
  for (const name of names) {
    if (/[\\/]/.test(name) || name === '.' || name === '..') {
      throw new Error(`--exclude takes directory names, not paths; got "${name}"`);
    }
  }
  return [...new Set(names)];
}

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

export function syncOptions(flags: Record<string, string | boolean>): SyncOptions {
  return {
    sourceRoot: str(flags, 'source', ''),
    targetRoot: str(flags, 'target', ''),
    locale: str(flags, 'locale', 'es'),
    scopes: parseScopes(str(flags, 'scope', 'voyageai')),
    exclude: parseExclude(str(flags, 'exclude', 'upcoming')),
    ...translationOptions(flags),
    sourceRepository: str(flags, 'source-repo', '10gen/docs-mdx-en-us'),
    sourceCommit: str(flags, 'source-commit', '') || null,
    dryRun: flags['dry-run'] === true,
  };
}

export function tocOptions(flags: Record<string, string | boolean>): TocRunOptions {
  return {
    sourceRoot: str(flags, 'source', ''),
    targetRoot: str(flags, 'target', ''),
    locale: str(flags, 'locale', 'es'),
    ...translationOptions(flags),
    dryRun: flags['dry-run'] === true,
  };
}

function usageLine(usage: FileUsage): string {
  return (
    `usage: calls=${usage.calls} input=${usage.input} output=${usage.output}` +
    `${usage.attempts !== usage.calls ? ` attempts=${usage.attempts}` : ''}\n`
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
    const summary = await runSync(options);
    process.stdout.write(
      `translated=${summary.translated.length} copied=${summary.copied.length} ` +
        `removed=${summary.removed.length} failed=${summary.failures.length}\n`,
    );

    if (summary.usage) process.stdout.write(usageLine(summary.usage));

    for (const failure of summary.failures) {
      process.stderr.write(`FAIL ${failure.file}: ${failure.error}\n`);
    }
    return summary.failures.length > 0 ? 1 : 0;
  }
  if (command === 'toc') {
    const options = tocOptions(flags);
    if (!options.sourceRoot || !options.targetRoot) {
      throw new Error('--source and --target are required');
    }
    const { toc, failures, usage } = await runToc(options);
    if (toc.status === 'synced') {
      process.stdout.write(
        `toc: translated=${toc.translated} reused=${toc.reused} removed=${toc.removed} failed=${toc.failures.length}\n`,
      );
    } else if (failures.length === 0) {
      process.stdout.write(`toc: skipped (the source has no ${TOC_PATH})\n`);
    }
    if (usage) process.stdout.write(usageLine(usage));
    for (const failure of failures) {
      process.stderr.write(`FAIL ${failure.file}: ${failure.error}\n`);
    }
    return failures.length > 0 ? 1 : 0;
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
  process.stderr.write(`Unknown command: "${command}". Commands: sync, toc, merge-manifest, resolve-target\n`);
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
