import fs from 'node:fs';
import path from 'node:path';
import { sha256File } from './manifest.js';
import type { FilePlan, Manifest } from './types.js';

export function isTranslatable(relPath: string): boolean {
  return relPath.endsWith('.mdx') || path.posix.basename(relPath) === '_references.json';
}

function listFiles(root: string, shallow = false): string[] {
  if (!fs.existsSync(root)) return [];
  if (shallow) {
    return fs
      .readdirSync(root, { withFileTypes: true })
      .filter((entry) => entry.isFile())
      .map((entry) => path.join(root, entry.name));
  }
  const out: string[] = [];
  const walk = (dir: string) => {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) walk(full);
      else if (entry.isFile()) out.push(full);
    }
  };
  walk(root);
  return out;
}

/** `dir/*` names only the files directly in `dir`; any other scope is the whole directory. */
export function parseScope(scope: string): { dir: string; shallow: boolean } {
  return scope.endsWith('/*') ? { dir: scope.slice(0, -2), shallow: true } : { dir: scope, shallow: false };
}

export function scopeRoot(root: string, scope: string): string {
  return scope ? path.join(root, 'content-mdx', scope) : path.join(root, 'content-mdx');
}

function toRel(root: string, file: string): string {
  return path.relative(root, file).split(path.sep).join('/');
}

/** True for a file under content-mdx/<docset>/<name>/ where `name` is in `names`. */
export function isUnderNamedDir(rel: string, names: string[]): boolean {
  const parts = rel.split('/');
  return parts.length > 3 && names.includes(parts[2]!);
}

/** Every file under the scopes (the whole content-mdx/ tree when empty), keyed by root-relative path. */
export function collectFiles(root: string, scopes: string[], exclude: string[]): Map<string, string> {
  const files = new Map<string, string>();
  for (const scope of scopes.length > 0 ? scopes : ['']) {
    const { dir, shallow } = parseScope(scope);
    for (const file of listFiles(scopeRoot(root, dir), shallow)) {
      const rel = toRel(root, file);
      if (!isUnderNamedDir(rel, exclude)) files.set(rel, file);
    }
  }
  return files;
}

export function planSync(input: {
  sourceRoot: string;
  targetRoot: string;
  manifest: Manifest;
  /** Empty means the whole content-mdx/ tree. */
  scopes: string[];
  /**
   * Directory names to skip directly under a docset, such as `upcoming`. They
   * are skipped on both sides, so nothing under them is planned or removed.
   */
  exclude?: string[];
  /**
   * Directory names, matched like `exclude`, whose files are all copied as they
   * are, even `.mdx`. `exclude` wins when a name is in both.
   */
  englishOnly?: string[];
  mode: 'incremental' | 'full';
}): FilePlan {
  const { sourceRoot, targetRoot, manifest, scopes, mode, exclude = [], englishOnly = [] } = input;
  const roots = scopes.length > 0 ? scopes : [''];

  // An empty source tree (a clone that lacks content-mdx/, or a scope that no
  // longer exists) would otherwise mark every target file for removal. Refuse
  // to plan rather than wipe the mirror. A scope missing from both sides would
  // plan nothing and still pass, which is almost always a typo.
  for (const scope of roots) {
    const { dir } = parseScope(scope);
    const excluded = dir.split('/')[1];
    if (excluded !== undefined && exclude.includes(excluded)) {
      throw new Error(
        `Scope "${scope}" is under "${excluded}", which --exclude skips. Pass --exclude "" to include it.`,
      );
    }
    const sourceBase = scopeRoot(sourceRoot, dir);
    if (fs.existsSync(sourceBase)) continue;
    if (fs.existsSync(scopeRoot(targetRoot, dir))) {
      throw new Error(
        `Source path does not exist but the target does: ${sourceBase}. ` +
          'Refusing to plan removals; check --source and --scope.',
      );
    }
    throw new Error(
      `Scope "${scope}" is in neither the source nor the target: ${sourceBase}. ` +
        'Check --scope for a typo.',
    );
  }

  // Scopes may overlap, so collect into sets before planning.
  const sourceFiles = collectFiles(sourceRoot, scopes, exclude);
  const targetRels = new Set(collectFiles(targetRoot, scopes, exclude).keys());

  const plan: FilePlan = { translate: [], copy: [], remove: [], unchanged: [] };

  for (const [rel, file] of sourceFiles) {
    if (!isTranslatable(rel) || isUnderNamedDir(rel, englishOnly)) {
      plan.copy.push(rel);
      continue;
    }
    const unchanged =
      mode === 'incremental' && manifest.files[rel]?.sourceSha256 === sha256File(file);
    (unchanged ? plan.unchanged : plan.translate).push(rel);
  }

  for (const rel of targetRels) {
    if (!sourceFiles.has(rel)) plan.remove.push(rel);
  }

  plan.translate.sort();
  plan.copy.sort();
  plan.remove.sort();
  plan.unchanged.sort();
  return plan;
}
