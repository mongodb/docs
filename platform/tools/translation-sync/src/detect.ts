import fs from 'node:fs';
import path from 'node:path';
import { sha256File } from './manifest.js';
import type { FilePlan, Manifest } from './types.js';

export function isTranslatable(relPath: string): boolean {
  return relPath.endsWith('.mdx') || path.posix.basename(relPath) === '_references.json';
}

function listFiles(root: string): string[] {
  if (!fs.existsSync(root)) return [];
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

function scopeRoot(root: string, scope: string): string {
  return scope ? path.join(root, 'content-mdx', scope) : path.join(root, 'content-mdx');
}

function toRel(root: string, file: string): string {
  return path.relative(root, file).split(path.sep).join('/');
}

export function planSync(input: {
  sourceRoot: string;
  targetRoot: string;
  manifest: Manifest;
  /** Empty means the whole content-mdx/ tree. */
  scopes: string[];
  mode: 'incremental' | 'full';
}): FilePlan {
  const { sourceRoot, targetRoot, manifest, scopes, mode } = input;
  const roots = scopes.length > 0 ? scopes : [''];

  // An empty source tree (a clone that lacks content-mdx/, or a scope that no
  // longer exists) would otherwise mark every target file for removal. Refuse
  // to plan rather than wipe the mirror. A scope missing from both sides would
  // plan nothing and still pass, which is almost always a typo.
  for (const scope of roots) {
    const sourceBase = scopeRoot(sourceRoot, scope);
    if (fs.existsSync(sourceBase)) continue;
    if (fs.existsSync(scopeRoot(targetRoot, scope))) {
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
  const sourceFiles = new Map<string, string>();
  const targetRels = new Set<string>();
  for (const scope of roots) {
    for (const file of listFiles(scopeRoot(sourceRoot, scope))) {
      sourceFiles.set(toRel(sourceRoot, file), file);
    }
    for (const file of listFiles(scopeRoot(targetRoot, scope))) {
      targetRels.add(toRel(targetRoot, file));
    }
  }

  const plan: FilePlan = { translate: [], copy: [], remove: [], unchanged: [] };

  for (const [rel, file] of sourceFiles) {
    if (!isTranslatable(rel)) {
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
