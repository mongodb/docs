import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import type { Usage } from '@mongodb-docs/translation-service';
import type { Config } from '../config.js';
import type { RunManifest } from '../types.js';
import { EMPTY_TOTALS, type UsageTotals } from '../usage.js';

export function newRunId(): string {
  const d = new Date().toISOString().slice(0, 10);
  return `${d}-${crypto.randomBytes(3).toString('hex')}`;
}

export function runDir(cfg: Config, project: string, runId: string): string {
  return path.join(cfg.dataDir, project, runId);
}

function manifestPath(cfg: Config, project: string, runId: string): string {
  return path.join(runDir(cfg, project, runId), 'manifest.json');
}

export function readManifestLatest(cfg: Config, project: string): string {
  const projectDir = path.join(cfg.dataDir, project);
  const runs = fs.existsSync(projectDir)
    ? fs
        .readdirSync(projectDir)
        .filter((id) => fs.existsSync(manifestPath(cfg, project, id)))
        .map((id) => ({ id, resolvedAt: readManifest(cfg, project, id).stages.resolve?.at ?? '' }))
        .sort((a, b) => b.resolvedAt.localeCompare(a.resolvedAt))
    : [];
  if (!runs[0]) throw new Error(`no runs found for "${project}" — run: pnpm resolve --project ${project}`);
  return runs[0].id;
}

export function readManifest(cfg: Config, project: string, runId: string): RunManifest {
  return JSON.parse(fs.readFileSync(manifestPath(cfg, project, runId), 'utf8')) as RunManifest;
}

export function writeManifest(cfg: Config, project: string, runId: string, m: RunManifest): void {
  const p = manifestPath(cfg, project, runId);
  fs.mkdirSync(path.dirname(p), { recursive: true });
  fs.writeFileSync(p, JSON.stringify(m, null, 2));
}

export function setStage(
  cfg: Config,
  project: string,
  runId: string,
  stage: string,
  status: 'pending' | 'done' | 'failed',
): void {
  const m = readManifest(cfg, project, runId);
  m.stages[stage] = { status, at: new Date().toISOString() };
  writeManifest(cfg, project, runId, m);
}

/** What one backend response reported about the custom terminology and usage. */
export interface TranslatorMetaView {
  terminology?: string | undefined;
  terminology_applied?:
    | ReadonlyArray<{ source_text: string; target_text: string }>
    | undefined;
  usage?: Readonly<Usage> | undefined;
}

/**
 * One translator record: the configured terminology plus the term pairs the
 * backend reported enforcing, plus the usage totals across all calls. The
 * terminology is configuration, so the first non-null wins; the applied terms
 * are output, so they union across locales rather than letting whichever
 * locale ran last overwrite the others. Usage sums across every reported
 * call; calls where the backend threw or reported no usage are counted in
 * calls without counts, so the totals never overstate what was measured.
 */
export function mergeTranslatorMeta(
  provider: string,
  model: string | null,
  metas: readonly TranslatorMetaView[],
): {
  provider: string;
  model: string | null;
  terminology: string | null;
  appliedTerms: string[];
  usage: UsageTotals;
} {
  let terminology: string | null = null;
  const applied = new Set<string>();
  const usage: UsageTotals = { ...EMPTY_TOTALS };
  for (const meta of metas) {
    if (terminology === null && meta.terminology !== undefined) {
      terminology = meta.terminology;
    }
    for (const term of meta.terminology_applied ?? []) {
      applied.add(`${term.source_text} → ${term.target_text}`);
    }
    usage.calls++;
    if (meta.usage !== undefined) {
      usage.calls_with_usage++;
      usage.input += meta.usage.input;
      usage.output += meta.usage.output;
      usage.cache_read += meta.usage.cache_read ?? 0;
      usage.cache_write += meta.usage.cache_write ?? 0;
      usage.attempts += meta.usage.attempts ?? 1;
    }
  }
  return { provider, model, terminology, appliedTerms: [...applied], usage };
}

export function setTranslator(
  cfg: Config,
  project: string,
  runId: string,
  translator: {
    provider: string;
    model: string | null;
    terminology?: string | null;
    appliedTerms?: string[];
    usage?: UsageTotals;
  },
): void {
  const m = readManifest(cfg, project, runId);
  m.translator = translator;
  writeManifest(cfg, project, runId, m);
}
