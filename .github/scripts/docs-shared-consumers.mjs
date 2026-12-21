#!/usr/bin/env node
/**
 * Compares `10gen/docs-shared` at a stored SHA against its current `main`
 * and reports the content paths that consume the changed files.
 *
 * Modes: `baseline` (no stored SHA), `unchanged`, `incremental`, `fallback`
 * (compare impossible or truncated, so every consumer path), `error`.
 *
 * Plain Node, no dependencies, so it runs and tests outside the pnpm workspace.
 */
import fs from "node:fs";

import {
  buildConsumerIndex,
  mapChangesToContentPaths,
  allConsumerPaths,
  nestedIncludeWarnings,
} from "./map-docs-shared-changes.mjs";
import { scanContentPaths, filterActivePaths } from "./detect-mdx-content-paths.mjs";

const API = "https://api.github.com/repos/10gen/docs-shared";
const COMPARE_FILE_CAP = 300;

function headers(token) {
  const h = { Accept: "application/vnd.github+json" };
  if (token) h.Authorization = `Bearer ${token}`;
  return h;
}

async function getJson(url, { fetchImpl, token }) {
  const res = await fetchImpl(url, { headers: headers(token) });
  if (!res.ok) {
    const err = new Error(`GET ${url} failed with status ${res.status}`);
    err.status = res.status;
    throw err;
  }
  return res.json();
}

export async function fetchHead({ fetchImpl = fetch, token } = {}) {
  const body = await getJson(`${API}/commits/main`, { fetchImpl, token });
  return { sha: body.sha, date: body.commit?.committer?.date ?? "" };
}

export async function fetchChanges({ from, to, fetchImpl = fetch, token }) {
  const body = await getJson(`${API}/compare/${from}...${to}`, { fetchImpl, token });
  const files = body.files ?? [];
  return { files, truncated: files.length >= COMPARE_FILE_CAP };
}

function activeContentPaths(contentDir, catalog) {
  const scanned = scanContentPaths(contentDir);
  const entries = catalog ? filterActivePaths(scanned, catalog) : scanned;
  return entries.map((entry) => entry.contentPath);
}

async function detect({ from, contentDir, catalog, docsSharedDir, token, fetchImpl }) {
  const warnings = [];
  const { sha: head, date: headDate } = await fetchHead({ fetchImpl, token });
  if (!from) return { mode: "baseline", head, headDate, paths: [], warnings };
  if (from === head) return { mode: "unchanged", head, headDate, paths: [], warnings };

  const index = buildConsumerIndex(contentDir, activeContentPaths(contentDir, catalog));

  let changes;
  try {
    changes = await fetchChanges({ from, to: head, fetchImpl, token });
  } catch (err) {
    if (err.status === 404 || err.status === 422) {
      warnings.push(
        `compare ${from.slice(0, 12)}...${head.slice(0, 12)} returned ${err.status}; treating every consumer as changed`,
      );
      return { mode: "fallback", head, headDate, paths: allConsumerPaths(index), warnings };
    }
    throw err;
  }

  if (changes.truncated) {
    warnings.push(
      `compare returned ${changes.files.length} files (API cap ${COMPARE_FILE_CAP}); treating every consumer as changed`,
    );
    return { mode: "fallback", head, headDate, paths: allConsumerPaths(index), warnings };
  }

  if (docsSharedDir) {
    if (fs.existsSync(docsSharedDir)) {
      warnings.push(...nestedIncludeWarnings(changes.files, docsSharedDir));
    } else {
      warnings.push(`--docs-shared-dir ${docsSharedDir} does not exist; nested includes not checked`);
    }
  }

  return {
    mode: "incremental",
    head,
    headDate,
    paths: mapChangesToContentPaths(changes.files, index),
    warnings,
  };
}

export async function detectDocsSharedConsumers(opts) {
  const { tolerant = false, fetchImpl = fetch, ...rest } = opts;
  try {
    return await detect({ ...rest, fetchImpl });
  } catch (err) {
    if (!tolerant) throw err;
    return {
      mode: "error",
      head: "",
      headDate: "",
      paths: [],
      warnings: [],
      error: err.message,
    };
  }
}

const isMain = process.argv[1] && import.meta.url === `file://${process.argv[1]}`;

if (isMain) {
  const { parseArgs } = await import("node:util");
  const { values } = parseArgs({
    options: {
      from: { type: "string", default: "" },
      "content-dir": { type: "string", default: "content" },
      catalog: { type: "string" },
      "docs-shared-dir": { type: "string" },
      tolerant: { type: "boolean", default: false },
    },
  });

  const catalog = values.catalog ? JSON.parse(fs.readFileSync(values.catalog, "utf8")) : undefined;
  const result = await detectDocsSharedConsumers({
    from: values.from,
    contentDir: values["content-dir"],
    catalog,
    docsSharedDir: values["docs-shared-dir"],
    tolerant: values.tolerant,
    token: process.env.GITHUB_TOKEN,
  }).catch((err) => {
    console.error(err.message);
    process.exit(1);
  });

  for (const warning of result.warnings) console.error(`warning: ${warning}`);
  if (result.error) console.error(`error: ${result.error}`);
  process.stdout.write(`${JSON.stringify(result)}\n`);
}
