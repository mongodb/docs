#!/usr/bin/env node
/**
 * Maps changed `10gen/docs-shared` files to the Snooty content paths that
 * include them with `.. sharedinclude::`.
 *
 * A content path is relative to `content/`: `atlas`, `java/current`. The
 * consumer index maps a docs-shared path (`dbx/jvm/v5.16.0-wn-items.rst`) to
 * the set of content paths whose source files name it.
 *
 * Plain Node, no dependencies, so it runs and tests outside the pnpm workspace.
 */
import fs from "node:fs";
import path from "node:path";

const SHARED_INCLUDE_RE = /^[ \t]*\.\. +sharedinclude::[ \t]*(\S+)/gm;
const ANY_INCLUDE_RE = /^[ \t]*\.\. +(?:shared)?include::/m;
const SCANNED_EXTENSIONS = new Set([".txt", ".rst", ".yaml", ".yml"]);

export function parseSharedIncludes(text) {
  return [...text.matchAll(SHARED_INCLUDE_RE)].map((m) => m[1].replace(/^\/+/, ""));
}

function* walkFiles(dir) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (entry.name === "node_modules") continue;
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) yield* walkFiles(full);
    else if (entry.isFile() && SCANNED_EXTENSIONS.has(path.extname(entry.name))) yield full;
  }
}

export function buildConsumerIndex(contentDir, contentPaths) {
  const index = new Map();
  for (const contentPath of contentPaths) {
    const root = path.join(contentDir, contentPath);
    if (!fs.existsSync(root)) continue;
    for (const file of walkFiles(root)) {
      for (const shared of parseSharedIncludes(fs.readFileSync(file, "utf8"))) {
        if (!index.has(shared)) index.set(shared, new Set());
        index.get(shared).add(contentPath);
      }
    }
  }
  return index;
}

/** @typedef {{ filename: string, status: string, previous_filename?: string }} Change */

export function mapChangesToContentPaths(changes, index) {
  const hits = new Set();
  for (const change of changes) {
    for (const name of [change.filename, change.previous_filename]) {
      if (!name) continue;
      for (const contentPath of index.get(name) ?? []) hits.add(contentPath);
    }
  }
  return [...hits].sort();
}

export function allConsumerPaths(index) {
  const all = new Set();
  for (const set of index.values()) for (const contentPath of set) all.add(contentPath);
  return [...all].sort();
}

export function nestedIncludeWarnings(changes, docsSharedDir) {
  const warnings = [];
  for (const change of changes) {
    if (change.status === "removed") continue;
    const file = path.join(docsSharedDir, change.filename);
    if (!fs.existsSync(file)) continue;
    if (ANY_INCLUDE_RE.test(fs.readFileSync(file, "utf8"))) {
      warnings.push(
        `${change.filename} includes another file; consumers of the nested file are not detected`,
      );
    }
  }
  return warnings;
}
