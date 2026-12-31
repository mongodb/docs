import fs from 'node:fs';
import path from 'node:path';
import type { TranslateFn } from 'translation-mdx-adapter';
import type { TranslateResponse, TranslationWarning } from '@mongodb-docs/translation-service';
import type { Config } from '../config.js';
import {
  mergeTranslatorMeta,
  readManifest,
  runDir,
  setStage,
  setTranslator,
  type TranslatorMetaView,
} from '../run/manifest.js';
import { clip, logLine } from '../suite/log.js';
import { UsageMeter, type CostTotals } from '../usage.js';
import { makeTranslateFn, translateMdxFile } from './batch.js';
import { backendHasModel, resolveBackendName } from './backend.js';
import { translateSubstitutions, type SubValue } from './references.js';
import { writeOverlay } from './overlay.js';

export interface TranslateFailure {
  file: string;
  error: string;
}

export interface TranslateSummary {
  translated: number;
  failures: Record<string, TranslateFailure[]>;
}

const REFERENCES_FILE = '_references.json';
const FAILURES_FILE = 'translate-failures.json';
const USAGE_FILE = 'translate-usage.jsonl';
const WARNINGS_FILE = 'translate-warnings.jsonl';

function describe(err: unknown): string {
  return err instanceof Error ? err.message : String(err);
}

export function keyCount(message: string): string | undefined {
  const m = /(\d+) of (\d+) keys failed/.exec(message);
  return m ? `${m[1]} of ${m[2]} failed` : undefined;
}

export async function translateRun(
  cfg: Config,
  project: string,
  runId: string,
  locales?: string[],
  translateFn?: TranslateFn,
): Promise<TranslateSummary> {
  const m = readManifest(cfg, project, runId);
  const targets = locales ?? m.locales;
  const projectDir = path.join(cfg.contentMdxDir, project);
  const dir = runDir(cfg, project, runId);
  const summary: TranslateSummary = { translated: 0, failures: {} };

  const metas: TranslatorMetaView[] = [];
  const scope = process.env.SUITE_SCOPE;
  const usagePath = path.join(dir, USAGE_FILE);
  const usageMeter = new UsageMeter();
  const onMeta = (meta: TranslateResponse['meta']): void => {
    metas.push(meta);
    usageMeter.add(meta.usage);
    fs.appendFileSync(
      usagePath,
      `${JSON.stringify({
        at: new Date().toISOString(),
        locale: currentLocale,
        ...meta,
      })}\n`,
    );
  };
  const warningsPath = path.join(dir, WARNINGS_FILE);
  const onWarnings = (
    warnings: Record<string, TranslationWarning[]>,
    meta: TranslateResponse['meta'],
  ): void => {
    const at = new Date().toISOString();
    for (const [key, entries] of Object.entries(warnings)) {
      for (const warning of entries) {
        fs.appendFileSync(
          warningsPath,
          `${JSON.stringify({
            at,
            runId,
            locale: currentLocale,
            provider: meta.provider,
            model: meta.model,
            file: currentFile,
            key,
            ...warning,
          })}\n`,
        );
        logLine({
          scope,
          event: 'warn',
          subject:
            warning.code === 'PLACEHOLDER_COUNT_INCREASED'
              ? 'translate placeholder count increased'
              : 'translate placeholder count reduced',
          attrs: {
            file: currentFile,
            key,
            term: warning.term,
            count: `${warning.found}/${warning.expected}`,
          },
        });
      }
    }
  };
  let currentLocale = '';
  let currentFile = '';
  const logTranslateFailure = (file: string, msg: string, keys?: string) =>
    logLine({
      scope,
      event: 'warn',
      subject: 'translate',
      attrs: { file, err: clip(msg), keys },
    });

  for (const locale of targets) {
    currentLocale = locale;
    const localeUsageStart = usageMeter.totals();
    // A caller-supplied translateFn reports no meta, so the record honestly
    // shows usage as unobserved rather than defaulting it.
    const fn = translateFn ?? makeTranslateFn(cfg, locale, undefined, onMeta, onWarnings);
    const files: Record<string, string> = {};
    const failures: TranslateFailure[] = [];
    let rebuilt = 0;

    for (const rel of [...m.translatable.pages, ...m.translatable.includes]) {
      currentFile = rel;
      try {
        const src = fs.readFileSync(path.join(projectDir, rel), 'utf8');
        files[rel] = await translateMdxFile(src, cfg, locale, fn, (info) => {
          rebuilt++;
          logLine({
            scope,
            event: 'warn',
            subject: 'translate rebuilding',
            attrs: { file: rel, reason: info.reason },
          });
        });
      } catch (err) {
        const msg = describe(err);
        failures.push({ file: rel, error: msg });
        logTranslateFailure(rel, msg, keyCount(msg));
      }
    }

    const total = m.translatable.pages.length + m.translatable.includes.length;
    const after = usageMeter.totals();
    logLine({
      scope,
      event: 'info',
      subject: 'stage=translate',
      attrs: {
        locale,
        files: `${Object.keys(files).length}/${total}`,
        rebuilt: rebuilt || undefined,
        tokens_in: after.input - localeUsageStart.input || undefined,
        tokens_out: after.output - localeUsageStart.output || undefined,
      },
    });

    const refsPath = path.join(projectDir, REFERENCES_FILE);
    if (fs.existsSync(refsPath)) {
      currentFile = REFERENCES_FILE;
      try {
        const refs = JSON.parse(fs.readFileSync(refsPath, 'utf8')) as {
          substitutions?: Record<string, SubValue>;
        };
        refs.substitutions = await translateSubstitutions(
          refs.substitutions ?? {},
          m.translatable.substitutions,
          cfg,
          locale,
          fn,
        );
        files[REFERENCES_FILE] = JSON.stringify(refs, null, 2);
      } catch (err) {
        const msg = describe(err);
        failures.push({ file: REFERENCES_FILE, error: msg });
        logTranslateFailure(REFERENCES_FILE, msg);
      }
    }

    writeOverlay(dir, locale, files);
    summary.translated += Object.keys(files).length;
    summary.failures[locale] = failures;
  }

  const failuresPath = path.join(dir, FAILURES_FILE);
  const previous = fs.existsSync(failuresPath)
    ? (JSON.parse(fs.readFileSync(failuresPath, 'utf8')) as Record<string, TranslateFailure[]>)
    : {};
  fs.writeFileSync(failuresPath, JSON.stringify({ ...previous, ...summary.failures }, null, 2));
  const provider = resolveBackendName(cfg.translatorModel, cfg.translatorBackend);
  // A backend with no model records none, rather than the configured LLM
  // model name — otherwise a stub run reads as a gpt-* run. With no model
  // configured the backend used its default, which its responses report;
  // failed batches report "unknown", which prices nothing.
  const model = !backendHasModel(provider)
    ? null
    : (cfg.translatorModel ??
      metas.find((meta) => meta.model !== undefined && meta.model !== 'unknown')?.model ??
      null);
  const record = mergeTranslatorMeta(provider, model, metas);
  setTranslator(cfg, project, runId, record);
  setStage(cfg, project, runId, 'translate', 'done');
  if (record.usage.calls > 0) {
    logLine({
      scope,
      event: 'info',
      subject: 'stage=translate usage',
      attrs: {
        calls: record.usage.calls,
        tokens_in: record.usage.input || undefined,
        tokens_out: record.usage.output || undefined,
        cost: costAttr(record.cost, record.usage.calls_with_usage < record.usage.calls),
      },
    });
  }
  return summary;
}

/** "$1.2345" when every call priced; honest labels otherwise. */
function costAttr(cost: CostTotals, missingUsage: boolean): string {
  if (cost.version === null) return 'unpriced';
  if (cost.failures.length > 0 || missingUsage) return `partial ($${cost.dollars.toFixed(4)})`;
  return `$${cost.dollars.toFixed(4)}`;
}
