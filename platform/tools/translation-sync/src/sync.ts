import fs from 'node:fs';
import path from 'node:path';
import { translateMdx, type TranslateFn } from 'translation-mdx-adapter';
import type { BackendName, TranslationBackend, Usage } from '@mongodb-docs/translation-service';
import { resolveBackendName, resolveModel, selectBackend } from './backend.js';
import { makeTranslateFn, meterBackend, translateMdxFile } from './batch.js';
import { planSync } from './detect.js';
import { MANIFEST_FILENAME, emptyManifest, readManifest, sha256File, writeManifest } from './manifest.js';
import { translateReferencesJson } from './references.js';
import { TOC_PATH, makeTocTranslateFn, syncToc, tocTranslateFnFrom, type TocTranslateFn } from './toc.js';
import type { FileUsage, ManifestEntry, SyncSummary } from './types.js';

const EMPTY_FILE_USAGE: FileUsage = {
  input: 0,
  output: 0,
  cache_read: 0,
  cache_write: 0,
  attempts: 0,
  calls: 0,
  calls_with_usage: 0,
};

/** A bucket that accumulates the usage of calls made while it is current. */
class UsageBucket {
  totals: FileUsage = { ...EMPTY_FILE_USAGE };

  add(usage: Usage | undefined): void {
    this.totals.calls++;
    if (usage === undefined) return;
    this.totals.calls_with_usage++;
    this.totals.input += usage.input;
    this.totals.output += usage.output;
    this.totals.cache_read += usage.cache_read ?? 0;
    this.totals.cache_write += usage.cache_write ?? 0;
    this.totals.attempts += usage.attempts ?? 1;
  }
}

function mergeFileUsage(into: FileUsage, from: FileUsage): FileUsage {
  into.calls += from.calls;
  into.calls_with_usage += from.calls_with_usage;
  into.input += from.input;
  into.output += from.output;
  into.cache_read += from.cache_read;
  into.cache_write += from.cache_write;
  into.attempts += from.attempts;
  return into;
}

export interface SyncOptions {
  sourceRoot: string;
  targetRoot: string;
  locale: string;
  /** Directories under content-mdx/ to sync; empty means the whole tree. */
  scopes: string[];
  /** Directory names to skip directly under a docset, such as `upcoming`. */
  exclude: string[];
  mode: 'incremental' | 'full';
  /** Explicit backend. When absent, the model name selects it. */
  backend?: BackendName;
  model?: string;
  sourceRepository: string;
  sourceCommit: string | null;
  dryRun: boolean;
}

export interface SyncDeps {
  translateFn?: TranslateFn;
  tocTranslateFn?: TocTranslateFn;
  now?: () => Date;
}

function isReferencesJson(rel: string): boolean {
  return path.posix.basename(rel) === '_references.json';
}

function writeFile(dest: string, body: string): void {
  fs.mkdirSync(path.dirname(dest), { recursive: true });
  fs.writeFileSync(dest, body);
}

export async function runSync(options: SyncOptions, deps: SyncDeps = {}): Promise<SyncSummary> {
  const now = deps.now ?? (() => new Date());
  const manifestPath = path.join(options.targetRoot, MANIFEST_FILENAME);
  const manifest = readManifest(
    manifestPath,
    emptyManifest(options.locale, options.sourceRepository, options.sourceCommit),
  );

  const plan = planSync({
    sourceRoot: options.sourceRoot,
    targetRoot: options.targetRoot,
    manifest,
    scopes: options.scopes,
    exclude: options.exclude,
    mode: options.mode,
  });

  // The backend is built once per run, and only when the caller has not
  // injected a translateFn; an injected fn owns its own backend. When we own
  // the backend it is metered so each file's manifest entry and the run
  // summary carry the usage its calls reported.
  let backend: TranslationBackend | undefined;
  let translateFn: TranslateFn;
  const fileBucket = new UsageBucket();
  const runUsage: FileUsage = { ...EMPTY_FILE_USAGE };
  const recordFileUsage = (): FileUsage => {
    const totals = fileBucket.totals;
    fileBucket.totals = { ...EMPTY_FILE_USAGE };
    return totals;
  };
  if (deps.translateFn) {
    translateFn = deps.translateFn;
  } else {
    const selected = selectBackend(options.model, options.backend);
    backend = meterBackend(selected, (usage) => fileBucket.add(usage));
    translateFn = makeTranslateFn(backend, options.locale);
  }
  // Record what actually ran: the backend may come from the model name and the
  // model from the backend's default. With an injected translateFn no backend
  // was built, and the resolver is skipped because it also parses env vars.
  const provider = resolveBackendName(options.model, options.backend);
  const model = backend ? resolveModel(provider, options.model) : (options.model ?? null);

  const translateSource = (rel: string, sourceText: string): Promise<string> => {
    if (isReferencesJson(rel)) return translateReferencesJson(sourceText, translateFn);
    return backend
      ? translateMdxFile(sourceText, backend, options.locale)
      : translateMdx(sourceText, translateFn);
  };

  const summary: SyncSummary = { translated: [], copied: [], removed: [], failures: [] };
  // Start from the existing entries so a scoped run preserves the manifest
  // entries of content paths outside its scope.
  const files: Record<string, ManifestEntry> = { ...manifest.files };

  // A file whose hash matches but which is missing from the target must be
  // restored, so the mirror never silently loses content.
  const missing = new Set(
    plan.unchanged.filter((rel) => !fs.existsSync(path.join(options.targetRoot, rel))),
  );

  for (const rel of [...plan.translate, ...missing]) {
    const source = path.join(options.sourceRoot, rel);
    try {
      const sourceText = fs.readFileSync(source, 'utf8');
      fileBucket.totals = { ...EMPTY_FILE_USAGE };
      const output = await translateSource(rel, sourceText);
      const usage = recordFileUsage();

      if (!options.dryRun) writeFile(path.join(options.targetRoot, rel), output);
      files[rel] = {
        sourceSha256: sha256File(source),
        translatedAt: now().toISOString(),
        provider,
        model,
        ...(usage.calls > 0 ? { usage } : {}),
      };
      mergeFileUsage(runUsage, usage);
      summary.translated.push(rel);
    } catch (error) {
      // A failed file's partial usage still counted against the run.
      mergeFileUsage(runUsage, recordFileUsage());
      summary.failures.push({ file: rel, error: error instanceof Error ? error.message : String(error) });
      const previous = manifest.files[rel];
      if (previous) files[rel] = previous;
    }
  }

  for (const rel of plan.copy) {
    if (!options.dryRun) {
      const dest = path.join(options.targetRoot, rel);
      fs.mkdirSync(path.dirname(dest), { recursive: true });
      fs.copyFileSync(path.join(options.sourceRoot, rel), dest);
    }
    summary.copied.push(rel);
  }

  for (const rel of plan.remove) {
    if (!options.dryRun) fs.rmSync(path.join(options.targetRoot, rel), { force: true });
    delete files[rel];
    summary.removed.push(rel);
  }

  // `exclude` deliberately does not reach the TOC. It is one file for the whole
  // site and almost every entry is shared with a version we do translate, so
  // the few entries that exist only for an excluded path are translated too.
  // A locale site that serves those paths would link to pages the mirror lacks.
  const tocTranslateFn =
    deps.tocTranslateFn ?? (backend ? makeTocTranslateFn(backend, options.locale) : tocTranslateFnFrom(translateFn));
  try {
    fileBucket.totals = { ...EMPTY_FILE_USAGE };
    summary.toc = await syncToc(
      {
        sourceRoot: options.sourceRoot,
        targetRoot: options.targetRoot,
        locale: options.locale,
        mode: options.mode,
        dryRun: options.dryRun,
      },
      tocTranslateFn,
    );
    mergeFileUsage(runUsage, recordFileUsage());
    const failed = summary.toc.failures;
    if (failed.length > 0) {
      const first = failed[0]!;
      summary.failures.push({
        file: TOC_PATH,
        error: `${failed.length} strings failed to translate; first: "${first.source}" ${first.error}`,
      });
    }
  } catch (error) {
    mergeFileUsage(runUsage, recordFileUsage());
    summary.failures.push({ file: TOC_PATH, error: error instanceof Error ? error.message : String(error) });
  }

  if (!options.dryRun) {
    writeManifest(manifestPath, {
      sourceRepository: options.sourceRepository,
      sourceCommit: options.sourceCommit,
      targetLocale: options.locale,
      files,
    });
  }

  if (runUsage.calls > 0) summary.usage = runUsage;
  return summary;
}
