import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

import { buildMdxCatalog } from "./build-mdx-catalog.mjs";

function makeContentDir(spec) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "mdx-catalog-"));
  for (const [contentPath, project] of Object.entries(spec)) {
    const dir = path.join(root, contentPath);
    fs.mkdirSync(dir, { recursive: true });
    fs.writeFileSync(path.join(dir, "snooty.toml"), `name = "${project}"\n`);
  }
  return root;
}

const CLOUD_DOCS = {
  project: "cloud-docs",
  prefix: "docs/atlas",
  versions: [{ versionName: "main", active: true }],
};
const DOCS = {
  project: "docs",
  prefix: "docs",
  versions: [
    { versionName: "v8.0", active: true },
    { versionName: "v4.4", active: false },
  ],
};
const RETIRED = { project: "realm", prefix: "docs/realm", versions: [{ versionName: "main", active: false }] };

test("keys docsets by top-level content directory", () => {
  const contentDir = makeContentDir({
    atlas: "cloud-docs",
    "manual/v8.0": "docs",
    "manual/v4.4": "docs",
  });
  assert.deepEqual(buildMdxCatalog({ contentDir, catalog: [CLOUD_DOCS, DOCS] }), {
    atlas: { contentDir: "atlas", ...CLOUD_DOCS },
    manual: { contentDir: "manual", ...DOCS },
  });
});

test("omits directories with no active version and projects missing from the catalog", () => {
  const contentDir = makeContentDir({ realm: "realm", stray: "not-in-catalog" });
  assert.deepEqual(buildMdxCatalog({ contentDir, catalog: [RETIRED] }), {});
});

test("throws when one directory holds two projects", () => {
  const contentDir = makeContentDir({ "manual/v8.0": "docs", "manual/v7.0": "other" });
  const other = { project: "other", prefix: "docs/other", versions: [{ versionName: "v7.0", active: true }] };
  assert.throws(() => buildMdxCatalog({ contentDir, catalog: [DOCS, other] }), /holds both/);
});
