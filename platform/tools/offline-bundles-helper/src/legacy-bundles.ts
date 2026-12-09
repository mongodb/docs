import fs from 'node:fs';
import path from 'node:path';
import type { BundleJob } from './bundle-matrix.js';
import type { AllContentData, DocsetsByProject } from './types.js';

/** Repo-relative, as git reports changed paths */
export const LEGACY_TOC_DIR = 'platform/docs-site/src/context/table-of-contents/legacy-docs';

export interface LegacyBundle {
  /** Legacy TOC file name without `.ts`, and the tarball name without `.tar.gz` */
  stem: string;
  project: string;
  version: string;
}

/** Every version the catalog marks `eol: "link"`, sorted by stem */
export const listLegacyBundles = (docsetsByProject: DocsetsByProject): LegacyBundle[] =>
  Object.values(docsetsByProject)
    .flatMap((docset) =>
      docset.versions
        .filter((version) => version.eolType === 'link')
        .map((version) => ({
          stem: `${docset.project}-${version.versionName}`,
          project: docset.project,
          version: version.versionName,
        })),
    )
    .sort((a, b) => a.stem.localeCompare(b.stem));

const contentPathsFor = (
  bundle: LegacyBundle,
  docsetsByProject: DocsetsByProject,
  docsPaths: AllContentData['docsPaths'],
): string[] => {
  const unversioned = (docsetsByProject[bundle.project]?.versions.length ?? 0) <= 1;
  return Object.entries(docsPaths)
    .filter(
      ([, entry]) =>
        entry.projectName === bundle.project &&
        (unversioned || entry.versionName === bundle.version),
    )
    .map(([contentPath]) => contentPath)
    .sort();
};

/**
 * Plans the legacy bundles to build: every `eol: "link"` version, or only the
 * named ones. A legacy bundle is a frozen snapshot, so it has no change tracking
 * and each run rebuilds whatever is planned.
 */
export const planLegacyBundles = ({
  docsetsByProject,
  allContentData,
  legacyTocDir,
  only,
}: {
  docsetsByProject: DocsetsByProject;
  allContentData: AllContentData;
  /** Absolute path of the legacy TOC directory */
  legacyTocDir: string;
  only?: string[];
}): BundleJob[] => {
  const candidates = listLegacyBundles(docsetsByProject);
  const known = new Set(candidates.map((bundle) => bundle.stem));

  const unknown = (only ?? []).filter((stem) => !known.has(stem));
  if (unknown.length) {
    throw new Error(
      `Unknown legacy bundle: ${unknown.join(', ')}. Valid bundles: ${[...known].join(', ') || '(none)'}`,
    );
  }

  const jobs: BundleJob[] = [];
  const problems: string[] = [];

  for (const bundle of candidates) {
    if (only && !only.includes(bundle.stem)) continue;
    const contentPaths = contentPathsFor(bundle, docsetsByProject, allContentData.docsPaths);

    if (!fs.existsSync(path.join(legacyTocDir, `${bundle.stem}.ts`))) {
      problems.push(
        `${bundle.stem}: no legacy TOC file. Run \`pnpm generate-legacy\` in content/table-of-contents (see its README).`,
      );
    }
    if (contentPaths.length === 0) {
      problems.push(`${bundle.stem}: no content directory for ${bundle.project} ${bundle.version} under content/.`);
    }
    jobs.push({ tocFile: bundle.stem, version: bundle.version, contentPaths });
  }

  if (problems.length) {
    throw new Error(`Cannot build legacy bundles:\n${problems.join('\n')}`);
  }
  return jobs;
};
