import fs from 'node:fs';
import path from 'node:path';
import { Eval, Reporter, reportFailures } from 'braintrust';
import { loadConfig } from '../config.js';
import { DEFAULT_GLOSSARY, glossaryIdentity } from '@mongodb-docs/translation-service';
import { readManifest, readManifestLatest, runDir } from '../run/manifest.js';
import { backendHasModel, resolveBackendName } from '../translate/backend.js';
import type { DatasetRow } from '../types.js';
import { createJudgeOptions } from './judge/backend.js';
import {
  buildExperimentName,
  isProductionBaselineRows,
  localesFromRows,
} from './experiment-name.js';
import { setPageReviewMetadata } from './pt-br-review/page-fields.js';
import { judgeUsage } from '../usage.js';
import { toEvalScorers } from './scorers/index.js';

const cfg = loadConfig();
const project = process.env.EVAL_PROJECT ?? '';
if (!project) throw new Error('EVAL_PROJECT is required');
const runId = process.env.EVAL_RUN ?? readManifestLatest(cfg, project);

const rowsPath = path.join(runDir(cfg, project, runId), 'dataset', 'rows.json');
if (!fs.existsSync(rowsPath)) {
  throw new Error(
    `no dataset for run "${runId}" — run: pnpm dataset --project ${project} --run ${runId}`,
  );
}
const rows = JSON.parse(fs.readFileSync(rowsPath, 'utf8')) as DatasetRow[];

const manifest = readManifest(cfg, project, runId);
const judgeOpts = createJudgeOptions(cfg);
const glossary = DEFAULT_GLOSSARY;

const provider = resolveBackendName(cfg.translatorModel, cfg.translatorBackend);
const rowsWithSegments = rows.filter((row) => (row.input.segments?.length ?? 0) > 0).length;
const includedFiles = new Set(
  rows.flatMap((row) =>
    (row.metadata.included_files ?? []).map((include) => include.file),
  ),
);
const suiteRunId = process.env.EVAL_SUITE_RUN_ID?.trim();

// The production reference is the candidate; it is not a translator run.
const isProductionBaseline = isProductionBaselineRows(rows);
const experimentProvider = isProductionBaseline ? 'production' : provider;
// Name the engine that actually ran: the stub has no model, so
// forwarding TRANSLATOR_MODEL would credit a model that never ran.
const translatorModel =
  !isProductionBaseline && backendHasModel(provider) ? (cfg.translatorModel ?? null) : null;

const experimentName = buildExperimentName({
  provider: experimentProvider,
  translatorModel: translatorModel ?? undefined,
  runId,
  override: cfg.experimentName,
});

// Persist the judge's usage and cost to the run dir once scoring finishes,
// so rolling-cost reporting needs no Braintrust access. Eval() only registers
// the evaluator and resolves immediately under `braintrust eval`, so the
// write belongs in a reporter, which the CLI calls after every row is
// scored. A failure to write must not fail the eval itself. Replacing the
// default reporter means printing its score summary here too.
const writeJudgeUsage = (): void => {
  try {
    fs.mkdirSync(path.join(runDir(cfg, project, runId), 'eval'), { recursive: true });
    fs.writeFileSync(
      path.join(runDir(cfg, project, runId), 'eval', 'judge-usage.json'),
      `${JSON.stringify(
        { judge_model: judgeOpts.model, usage: judgeUsage.totals(), cost: judgeUsage.cost() },
        null,
        2,
      )}\n`,
    );
  } catch (err) {
    console.warn(`failed to write judge usage: ${err instanceof Error ? err.message : String(err)}`);
  }
};
const reporter = Reporter('translation-evals', {
  reportEval(evaluator, result, opts) {
    writeJudgeUsage();
    const failing = result.results.filter((r) => r.error !== undefined);
    if (failing.length > 0) reportFailures(evaluator, failing, opts);
    const { summary } = result;
    if (opts.jsonl) {
      console.log(JSON.stringify(summary));
    } else {
      console.log(`Experiment ${summary.experimentName}`);
      if (summary.experimentUrl) console.log(summary.experimentUrl);
      for (const score of Object.values(summary.scores)) {
        console.log(`${score.name}: ${(score.score * 100).toFixed(2)}%`);
        if (score.diff !== undefined) {
          console.log(`  change vs baseline: ${(score.diff * 100).toFixed(2)}%`);
        }
        if (score.improvements > 0 || score.regressions > 0) {
          console.log(`  improvements: ${score.improvements}, regressions: ${score.regressions}`);
        }
      }
    }
    return failing.length === 0;
  },
  reportRun: (reports) => reports.every(Boolean),
});

Eval(cfg.braintrustProject, {
  experimentName,
  data: rows,
  task: async (input, hooks) => {
    await setPageReviewMetadata(
      { metadata: hooks.metadata, input, output: input.local_text },
      judgeOpts,
    );
    return input.local_text;
  },
  scores: toEvalScorers(glossary, judgeOpts),
  metadata: {
    ...(suiteRunId ? { suite_run_id: suiteRunId } : {}),
    project,
    run: runId,
    locale: localesFromRows(rows).join(','),
    translator_provider: experimentProvider,
    // A backend with no model records none — a stub run must not
    // read as a gpt-* run here either.
    translator_model: translatorModel,
    judge_model: judgeOpts.model,
    glossary: glossaryIdentity(glossary),
    pages: manifest.pages.length,
    rows: rows.length,
    rows_with_segments: rowsWithSegments,
    covered_includes: includedFiles.size,
    include_coverage: 'include segments are evaluated within the pages that inline them',
    // Judge usage and cost are NOT here: experiment metadata is fixed before
    // rows run, so these would always read as zeros. The live totals ride on
    // each row's fluency-score metadata (which excludes the pt-br review
    // judge's calls), and the run's totals, review judge included, are
    // written to eval/judge-usage.json after scoring finishes.
  },
}, reporter);
