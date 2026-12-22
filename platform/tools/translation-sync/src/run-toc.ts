import type { BackendName } from '@mongodb-docs/translation-service';
import { selectBackend } from './backend.js';
import { meterBackend } from './batch.js';
import { TOC_PATH, makeTocTranslateFn, syncToc, type TocSummary, type TocTranslateFn } from './toc.js';
import type { FileUsage, SyncFailure } from './types.js';
import { UsageBucket } from './usage.js';
import { WarningsLog } from './warnings.js';

export interface TocRunOptions {
  sourceRoot: string;
  targetRoot: string;
  locale: string;
  mode: 'incremental' | 'full';
  backend?: BackendName;
  model?: string;
  dryRun: boolean;
  warningsOut?: string;
}

export interface TocRunDeps {
  tocTranslateFn?: TocTranslateFn;
  log?: (line: string) => void;
}

export interface TocRunSummary {
  toc: TocSummary;
  failures: SyncFailure[];
  usage?: FileUsage;
  warnings: number;
}

/**
 * Translates the table of contents on its own, so a run split into shards
 * translates it once. It is one file for the whole site and almost every entry
 * is shared with a version that is translated, so the few entries that exist
 * only for an excluded path are translated too; a locale site that serves
 * those paths would otherwise link to pages the mirror lacks.
 */
export async function runToc(options: TocRunOptions, deps: TocRunDeps = {}): Promise<TocRunSummary> {
  const bucket = new UsageBucket();
  const warningsLog = new WarningsLog(options.warningsOut, options.locale, undefined, deps.log);
  const translateFn =
    deps.tocTranslateFn ??
    makeTocTranslateFn(
      meterBackend(selectBackend(options.model, options.backend), (usage) => bucket.add(usage)),
      options.locale,
      warningsLog.forFile(TOC_PATH),
    );

  const failures: SyncFailure[] = [];
  let toc: TocSummary = { status: 'skipped', translated: 0, reused: 0, removed: 0, failures: [] };
  try {
    toc = await syncToc(
      {
        sourceRoot: options.sourceRoot,
        targetRoot: options.targetRoot,
        locale: options.locale,
        mode: options.mode,
        dryRun: options.dryRun,
      },
      translateFn,
    );
    const first = toc.failures[0];
    if (first) {
      failures.push({
        file: TOC_PATH,
        error: `${toc.failures.length} strings failed to translate; first: "${first.source}" ${first.error}`,
      });
    }
  } catch (error) {
    failures.push({ file: TOC_PATH, error: error instanceof Error ? error.message : String(error) });
  }

  return { toc, failures, warnings: warningsLog.count, ...(bucket.totals.calls > 0 ? { usage: bucket.totals } : {}) };
}
