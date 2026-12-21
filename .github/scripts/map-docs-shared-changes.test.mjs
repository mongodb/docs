import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

import {
  parseSharedIncludes,
  buildConsumerIndex,
  mapChangesToContentPaths,
  allConsumerPaths,
  nestedIncludeWarnings,
} from "./map-docs-shared-changes.mjs";

/** Build a throwaway content/ tree. `spec` maps relative file path -> text. */
function makeContentDir(spec) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "docs-shared-map-"));
  for (const [rel, text] of Object.entries(spec)) {
    const file = path.join(root, rel);
    fs.mkdirSync(path.dirname(file), { recursive: true });
    fs.writeFileSync(file, text);
  }
  return root;
}

test("parseSharedIncludes finds indented directives and strips a leading slash", () => {
  const text = [
    ".. sharedinclude:: dbx/a.rst",
    "",
    ".. tabs::",
    "",
    "   .. sharedinclude:: /cet/b.rst",
    "",
    ".. include:: /includes/x.rst",
  ].join("\n");
  assert.deepEqual(parseSharedIncludes(text), ["dbx/a.rst", "cet/b.rst"]);
});

test("parseSharedIncludes ignores prose mentions", () => {
  assert.deepEqual(parseSharedIncludes("the ``sharedinclude`` directive"), []);
});

test("buildConsumerIndex maps one shared file to every version that includes it", () => {
  const root = makeContentDir({
    "java/current/source/whats-new.txt": ".. sharedinclude:: dbx/jvm/v5.16.0-wn-items.rst\n",
    "java/upcoming/source/whats-new.txt": ".. sharedinclude:: dbx/jvm/v5.16.0-wn-items.rst\n",
    "java/v1/source/other.txt": "nothing here\n",
  });
  const index = buildConsumerIndex(root, ["java/current", "java/upcoming", "java/v1"]);
  assert.deepEqual(
    index.get("dbx/jvm/v5.16.0-wn-items.rst"),
    new Set(["java/current", "java/upcoming"]),
  );
});

test("buildConsumerIndex reads yaml extracts", () => {
  const root = makeContentDir({
    "atlas/source/includes/extracts.yaml": "content: |\n  .. sharedinclude:: cet/y.rst\n",
    "atlas/node_modules/pkg/skip.txt": ".. sharedinclude:: cet/skipped.rst\n",
  });
  const index = buildConsumerIndex(root, ["atlas"]);
  assert.deepEqual(index.get("cet/y.rst"), new Set(["atlas"]));
  assert.equal(index.has("cet/skipped.rst"), false);
});

function sampleIndex() {
  return new Map([
    ["dbx/a.rst", new Set(["java/current", "kotlin/current"])],
    ["dbx/old.rst", new Set(["go/current"])],
  ]);
}

test("mapChangesToContentPaths returns consumers of a modified file", () => {
  const out = mapChangesToContentPaths(
    [{ filename: "dbx/a.rst", status: "modified" }],
    sampleIndex(),
  );
  assert.deepEqual(out, ["java/current", "kotlin/current"]);
});

test("mapChangesToContentPaths returns nothing for a file with no consumer", () => {
  const out = mapChangesToContentPaths(
    [{ filename: "cet/pqc-tls-intro.rst", status: "modified" }],
    sampleIndex(),
  );
  assert.deepEqual(out, []);
});

test("mapChangesToContentPaths uses previous_filename for a rename", () => {
  const out = mapChangesToContentPaths(
    [{ filename: "dbx/new.rst", status: "renamed", previous_filename: "dbx/old.rst" }],
    sampleIndex(),
  );
  assert.deepEqual(out, ["go/current"]);
});

test("mapChangesToContentPaths covers a removed file", () => {
  const out = mapChangesToContentPaths(
    [{ filename: "dbx/old.rst", status: "removed" }],
    sampleIndex(),
  );
  assert.deepEqual(out, ["go/current"]);
});

test("allConsumerPaths returns the sorted unique union", () => {
  assert.deepEqual(allConsumerPaths(sampleIndex()), [
    "go/current",
    "java/current",
    "kotlin/current",
  ]);
});

test("nestedIncludeWarnings flags a changed file that includes another", () => {
  const dir = makeContentDir({
    "dbx/nested.rst": ".. sharedinclude:: dbx/x.rst\n",
    "dbx/plain.rst": "just text\n",
  });
  const warnings = nestedIncludeWarnings(
    [
      { filename: "dbx/nested.rst", status: "modified" },
      { filename: "dbx/plain.rst", status: "modified" },
      { filename: "dbx/gone.rst", status: "removed" },
    ],
    dir,
  );
  assert.equal(warnings.length, 1);
  assert.match(warnings[0], /dbx\/nested\.rst/);
});
