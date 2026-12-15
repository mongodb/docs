#!/usr/bin/env node
/**
 * Builds catalog/docsets.json for docs-mdx-en-us: each top-level content-mdx/
 * directory mapped to its docset from platform/versioning, so readers of the
 * mirror can resolve a directory's project, prefix and versions without the
 * monorepo. The directory and project name differ for many docsets (content/atlas
 * is project `cloud-docs`), which is why this map exists at all.
 *
 * Plain Node, no dependencies, so it runs and tests outside the pnpm workspace.
 */
import fs from "node:fs";
import { scanContentPaths, filterActivePaths } from "./detect-mdx-content-paths.mjs";

export function buildMdxCatalog({ contentDir, catalog }) {
  const byProject = new Map(catalog.map((docset) => [docset.project, docset]));
  const result = {};
  for (const entry of filterActivePaths(scanContentPaths(contentDir), catalog)) {
    const dir = entry.contentPath.split("/")[0];
    const existing = result[dir];
    if (existing) {
      if (existing.project !== entry.project) {
        throw new Error(`content/${dir} holds both "${existing.project}" and "${entry.project}"`);
      }
      continue;
    }
    result[dir] = { contentDir: dir, ...byProject.get(entry.project) };
  }
  return result;
}

const isMain = process.argv[1] && import.meta.url === `file://${process.argv[1]}`;

if (isMain) {
  const { parseArgs } = await import("node:util");
  const { values } = parseArgs({
    options: {
      "content-dir": { type: "string", default: "content" },
      catalog: { type: "string" },
    },
  });

  if (!values.catalog) {
    console.error("--catalog <path to docsets.json> is required");
    process.exit(2);
  }

  const catalog = JSON.parse(fs.readFileSync(values.catalog, "utf8"));
  const result = buildMdxCatalog({ contentDir: values["content-dir"], catalog });
  if (Object.keys(result).length === 0) {
    console.error("refusing to write an empty catalog");
    process.exit(1);
  }
  process.stdout.write(`${JSON.stringify(result, null, 2)}\n`);
}
