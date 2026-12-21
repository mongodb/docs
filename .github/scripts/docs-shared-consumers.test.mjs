import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

import { detectDocsSharedConsumers } from "./docs-shared-consumers.mjs";

const HEAD = "h".repeat(40);
const BASE = "b".repeat(40);

function makeContentDir(spec) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "docs-shared-consumers-"));
  for (const [rel, text] of Object.entries(spec)) {
    const file = path.join(root, rel);
    fs.mkdirSync(path.dirname(file), { recursive: true });
    fs.writeFileSync(file, text);
  }
  return root;
}

const TREE = {
  "java/current/snooty.toml": 'name = "java"\n',
  "java/current/source/a.txt": ".. sharedinclude:: dbx/jvm/v5.16.0-wn-items.rst\n",
  "java/upcoming/snooty.toml": 'name = "java"\n',
  "java/upcoming/source/a.txt": ".. sharedinclude:: dbx/jvm/v5.16.0-wn-items.rst\n",
  "atlas/snooty.toml": 'name = "atlas"\n',
  "atlas/source/a.txt": ".. sharedinclude:: dbx/other.rst\n",
};

/** Fake fetch keyed by URL substring. Records requested calls. */
function fakeFetch(routes) {
  const calls = [];
  const impl = async (url, init = {}) => {
    calls.push({ url, init });
    for (const [needle, res] of Object.entries(routes)) {
      if (url.includes(needle)) {
        const status = res.status ?? 200;
        return { ok: status >= 200 && status < 300, status, json: async () => res.body };
      }
    }
    throw new Error(`unexpected url ${url}`);
  };
  impl.calls = calls;
  return impl;
}

const HEAD_DATE = "2026-12-17T10:00:00Z";
const headRoute = {
  "/commits/main": { body: { sha: HEAD, commit: { committer: { date: HEAD_DATE } } } },
};

test("baseline when no stored sha", async () => {
  const fetchImpl = fakeFetch(headRoute);
  const r = await detectDocsSharedConsumers({
    from: "",
    contentDir: makeContentDir(TREE),
    fetchImpl,
  });
  assert.equal(r.mode, "baseline");
  assert.deepEqual(r.paths, []);
  assert.equal(r.head, HEAD);
  assert.equal(r.headDate, HEAD_DATE);
  assert.ok(!fetchImpl.calls.some((c) => c.url.includes("/compare/")));
});

test("unchanged when from equals head", async () => {
  const fetchImpl = fakeFetch(headRoute);
  const r = await detectDocsSharedConsumers({
    from: HEAD,
    contentDir: makeContentDir(TREE),
    fetchImpl,
  });
  assert.equal(r.mode, "unchanged");
  assert.deepEqual(r.paths, []);
  assert.ok(!fetchImpl.calls.some((c) => c.url.includes("/compare/")));
});

test("incremental maps changed files to consumers", async () => {
  const fetchImpl = fakeFetch({
    ...headRoute,
    "/compare/": {
      body: {
        files: [
          { filename: "dbx/jvm/v5.16.0-wn-items.rst", status: "modified" },
          { filename: "dbx/pqc-tls-intro.rst", status: "added" },
        ],
      },
    },
  });
  const r = await detectDocsSharedConsumers({
    from: BASE,
    contentDir: makeContentDir({
      "java/current/snooty.toml": 'name = "java"\n',
      "java/current/source/a.txt": ".. sharedinclude:: dbx/jvm/v5.16.0-wn-items.rst\n",
    }),
    fetchImpl,
  });
  assert.equal(r.mode, "incremental");
  assert.deepEqual(r.paths, ["java/current"]);
  assert.equal(r.head, HEAD);
  assert.equal(r.headDate, HEAD_DATE);
  assert.ok(fetchImpl.calls.some((c) => c.url.endsWith(`/compare/${BASE}...${HEAD}`)));
});

test("falls back when the base is gone", async () => {
  const fetchImpl = fakeFetch({ ...headRoute, "/compare/": { status: 404, body: {} } });
  const r = await detectDocsSharedConsumers({
    from: BASE,
    contentDir: makeContentDir(TREE),
    fetchImpl,
  });
  assert.equal(r.mode, "fallback");
  assert.deepEqual(r.paths, ["atlas", "java/current", "java/upcoming"]);
  assert.ok(r.warnings.some((w) => w.includes("404")));
  assert.equal(r.head, HEAD);
});

test("falls back when truncated", async () => {
  const files = Array.from({ length: 300 }, (_, i) => ({
    filename: `dbx/f${i}.rst`,
    status: "modified",
  }));
  const fetchImpl = fakeFetch({ ...headRoute, "/compare/": { body: { files } } });
  const r = await detectDocsSharedConsumers({
    from: BASE,
    contentDir: makeContentDir(TREE),
    fetchImpl,
  });
  assert.equal(r.mode, "fallback");
  assert.deepEqual(r.paths, ["atlas", "java/current", "java/upcoming"]);
});

test("tolerant converts an API failure to mode error without paths", async () => {
  const fetchImpl = fakeFetch({ "/commits/main": { status: 500, body: {} } });
  const opts = { from: BASE, contentDir: makeContentDir(TREE), fetchImpl };
  const r = await detectDocsSharedConsumers({ ...opts, tolerant: true });
  assert.equal(r.mode, "error");
  assert.equal(r.head, "");
  assert.equal(r.headDate, "");
  assert.deepEqual(r.paths, []);
  assert.ok(r.error);
  await assert.rejects(detectDocsSharedConsumers(opts));
});

test("sends the token as a bearer header when given", async () => {
  const fetchImpl = fakeFetch(headRoute);
  await detectDocsSharedConsumers({
    from: "",
    contentDir: makeContentDir(TREE),
    fetchImpl,
    token: "tok123",
  });
  const { init } = fetchImpl.calls[0];
  assert.equal(init.headers.Authorization, "Bearer tok123");
  assert.equal(init.headers.Accept, "application/vnd.github+json");
});

test("active filter drops inactive content paths", async () => {
  const fetchImpl = fakeFetch({ ...headRoute, "/compare/": { status: 404, body: {} } });
  const catalog = [
    {
      project: "java",
      versions: [
        { versionName: "current", active: true },
        { versionName: "upcoming", active: false },
      ],
    },
    { project: "atlas", versions: [{ versionName: "master", active: true }] },
  ];
  const r = await detectDocsSharedConsumers({
    from: BASE,
    contentDir: makeContentDir(TREE),
    catalog,
    fetchImpl,
  });
  assert.equal(r.mode, "fallback");
  assert.deepEqual(r.paths, ["atlas", "java/current"]);
});

test("falls back when compare returns 422", async () => {
  const fetchImpl = fakeFetch({ ...headRoute, "/compare/": { status: 422, body: {} } });
  const r = await detectDocsSharedConsumers({
    from: BASE,
    contentDir: makeContentDir(TREE),
    fetchImpl,
  });
  assert.equal(r.mode, "fallback");
  assert.deepEqual(r.paths, ["atlas", "java/current", "java/upcoming"]);
  assert.ok(r.warnings.some((w) => w.includes("422")));
});

test("tolerant mode reports error when head succeeds and compare returns 500", async () => {
  const fetchImpl = fakeFetch({ ...headRoute, "/compare/": { status: 500, body: {} } });
  const r = await detectDocsSharedConsumers({
    from: BASE,
    contentDir: makeContentDir(TREE),
    fetchImpl,
    tolerant: true,
  });
  assert.equal(r.mode, "error");
  assert.equal(r.head, "");
  assert.deepEqual(r.paths, []);
});
