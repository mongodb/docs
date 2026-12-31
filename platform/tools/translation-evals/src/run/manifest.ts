import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import {
  DEFAULT_PRICING,
  costOfUsage,
  type PricingCard,
  type Usage,
  type CostFailure,
} from '@mongodb-docs/translation-service';
import type { Config } from '../config.js';
import type { RunManifest } from '../types.js';
import { EMPTY_TOTALS, type UsageTotals, type CostTotals } from '../usage.js';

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

/** What one backend response reported about usage. */
export interface TranslatorMetaView {
  /** The model that answered; "unknown" for a batch that failed before one did. */
  model?: string | undefined;
  usage?: Readonly<Usage> | undefined;
}

/** A run's measured spend: priced dollars when a model is in the card, and why not otherwise. */
export type { CostTotals } from '../usage.js';

/**
 * One translator record: the provider, the model, and the usage and cost
 * totals across all calls. Usage sums across every reported call, and each
 * call is priced against the card as it merges — costs are per-call because
 * cache fields only make sense per call, not on summed totals. Calls where the backend threw or reported no usage are counted in
 * calls without counts, so the totals never overstate what was measured;
 * unpriced calls contribute no dollars and are listed in cost.failures so
 * "unpriced" never reads as free.
 */
export function mergeTranslatorMeta(
  provider: string,
  model: string | null,
  metas: readonly TranslatorMetaView[],
  card: PricingCard = DEFAULT_PRICING,
): {
  provider: string;
  model: string | null;
  usage: UsageTotals;
  cost: CostTotals;
} {
  const usage: UsageTotals = { ...EMPTY_TOTALS };
  let dollars = 0;
  let version: string | null = null;
  const failureKeys = new Set<string>();
  const failures: CostFailure[] = [];
  const priceCall = (callUsage: Usage): void => {
    const cost = costOfUsage(card, provider, model, callUsage);
    if (cost.ok) {
      dollars += cost.dollars;
      version = cost.version;
    } else {
      const key = JSON.stringify(cost.failure);
      if (!failureKeys.has(key)) {
        failureKeys.add(key);
        failures.push(cost.failure);
      }
    }
  };
  for (const meta of metas) {
    usage.calls++;
    if (meta.usage !== undefined) {
      usage.calls_with_usage++;
      usage.input += meta.usage.input;
      usage.output += meta.usage.output;
      usage.cache_read += meta.usage.cache_read ?? 0;
      usage.cache_write += meta.usage.cache_write ?? 0;
      usage.attempts += meta.usage.attempts ?? 1;
      priceCall(meta.usage);
    }
  }
  return { provider, model, usage, cost: { dollars, version, failures } };
}

export function setTranslator(
  cfg: Config,
  project: string,
  runId: string,
  translator: {
    provider: string;
    model: string | null;
    usage?: UsageTotals;
    cost?: CostTotals;
  },
): void {
  const m = readManifest(cfg, project, runId);
  m.translator = translator;
  writeManifest(cfg, project, runId, m);
}
