import fs from 'node:fs';
import path from 'node:path';
import { translateMdx, type TranslateFn } from 'translation-mdx-adapter';
import type { BackendName, TranslationBackend } from '@mongodb-docs/translation-service';
import { resolveBackendName, resolveModel, selectBackend } from './backend.js';
import { makeTranslateFn, meterBackend, translateMdxFile } from './batch.js';
import { planSync } from './detect.js';
import { shardPlan, type Assignment } from './plan.js';
import { MANIFEST_FILENAME, emptyManifest, readManifest, sha256File, writeManifest } from './manifest.js';
import { translateReferencesJson } from './references.js';
import type { FileUsage, ManifestEntry, SyncSummary } from './types.js';
import { EMPTY_FILE_USAGE, UsageBucket, mergeFileUsage } from './usage.js';
import { WarningsLog } from './warnings.js';

export interface SyncOptions {
  sourceRoot: string;
  targetRoot: string;
  locale: string;
  /** Directories under content-mdx/ to sync; empty means the whole tree. */
  scopes: string[];
  /** Directory names to skip directly under a docset, such as `upcoming`. */
  exclude: string[];
  /** Directory names, matched like `exclude`, whose files are copied untranslated. */
  englishOnly?: string[];
  mode: 'incremental' | 'full';
  /** Explicit backend. When absent, the model name selects it. */
  backend?: BackendName;
  model?: string;
  sourceRepository: string;
  sourceCommit: string | null;
  /** The commit of the locale repo this run started from, checked against an assignment. */
  targetCommit?: string | null;
  /**
   * One shard of a `plan` assignment. It replaces `scopes`, `exclude` and
   * `mode`: the assignment already holds the files this run works on.
   */
  assigned?: { assignment: Assignment; index: number; file?: string };
  dryRun: boolean;
  /** JSONL file that receives one line per translation warning. */
  warningsOut?: string;
}

type Translator =
  | { kind: 'injected'; fn: TranslateFn }
  | { kind: 'backend'; backend: TranslationBackend };

export interface SyncDeps {
  translateFn?: TranslateFn;
  now?: () => Date;
  /** Receives one line per file as it finishes, and one per new translation warning. */
  log?: (line: string) => void;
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

  const plan = options.assigned
    ? shardPlan(
        options.assigned.assignment,
        options.assigned.index,
        {
          sourceRoot: options.sourceRoot,
          locale: options.locale,
          sourceCommit: options.sourceCommit,
          targetCommit: options.targetCommit ?? null,
        },
        options.assigned.file,
      )
    : planSync({
        sourceRoot: options.sourceRoot,
        targetRoot: options.targetRoot,
        manifest,
        scopes: options.scopes,
        exclude: options.exclude,
        englishOnly: options.englishOnly,
        mode: options.mode,
      });

  // The backend is built once per run, and only when the caller has not
  // injected a translateFn; an injected fn owns its own backend. When we own
  // the backend it is metered so each file's manifest entry and the run
  // summary carry the usage its calls reported.
  const warningsLog = new WarningsLog(options.warningsOut, options.locale, now, deps.log);
  const fileBucket = new UsageBucket();
  const runUsage: FileUsage = { ...EMPTY_FILE_USAGE };
  const recordFileUsage = (): FileUsage => {
    const totals = fileBucket.totals;
    fileBucket.totals = { ...EMPTY_FILE_USAGE };
    return totals;
  };
  const translator: Translator = deps.translateFn
    ? { kind: 'injected', fn: deps.translateFn }
    : {
        kind: 'backend',
        backend: meterBackend(selectBackend(options.model, options.backend), (usage) => fileBucket.add(usage)),
      };
  // Record what actually ran: the backend may come from the model name and the
  // model from the backend's default. With an injected translateFn no backend
  // was built, and the resolver is skipped because it also parses env vars.
  const provider = resolveBackendName(options.model, options.backend);
  const model = translator.kind === 'backend' ? resolveModel(provider, options.model) : (options.model ?? null);

  const translateSource = (rel: string, sourceText: string): Promise<string> => {
    const isReferences = isReferencesJson(rel);
    if (translator.kind === 'injected') {
      return isReferences
        ? translateReferencesJson(sourceText, translator.fn)
        : translateMdx(sourceText, translator.fn);
    }
    const onWarnings = warningsLog.forFile(rel);
    return isReferences
      ? translateReferencesJson(sourceText, makeTranslateFn(translator.backend, options.locale, onWarnings))
      : translateMdxFile(sourceText, translator.backend, options.locale, onWarnings);
  };

  const summary: SyncSummary = { translated: [], copied: [], removed: [], failures: [] };
  // Start from the existing entries so a scoped run preserves the manifest
  // entries of content paths outside its scope.
  const files: Record<string, ManifestEntry> = { ...manifest.files };
  const saveManifest = (): void => {
    if (options.dryRun) return;
    writeManifest(manifestPath, {
      sourceRepository: options.sourceRepository,
      sourceCommit: options.sourceCommit,
      targetLocale: options.locale,
      files,
    });
  };

  // A file whose hash matches but which is missing from the target must be
  // restored, so the mirror never silently loses content.
  const missing = new Set(
    plan.unchanged.filter((rel) => !fs.existsSync(path.join(options.targetRoot, rel))),
  );

  const toTranslate = [...plan.translate, ...missing];
  for (const [i, rel] of toTranslate.entries()) {
    const progress = `[${i + 1}/${toTranslate.length}]`;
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
      const message = error instanceof Error ? error.message : String(error);
      summary.failures.push({ file: rel, error: message });
      const previous = manifest.files[rel];
      if (previous) files[rel] = previous;
      deps.log?.(`${progress} failed ${rel}: ${message}`);
      continue;
    }
    // Saved after every file, so a run that is killed keeps the entries of the
    // files it finished and the next run does not translate them again.
    saveManifest();
    deps.log?.(`${progress} translated ${rel}`);
  }

  for (const rel of plan.copy) {
    delete files[rel];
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

  saveManifest();

  if (runUsage.calls > 0) summary.usage = runUsage;
  summary.warnings = warningsLog.count;
  return summary;
}
