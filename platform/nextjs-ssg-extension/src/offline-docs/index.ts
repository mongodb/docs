import fs from 'node:fs/promises';
import path from 'node:path';
import type { AllContentData } from '../contentMetadata/processContentMetadata';
import type { BuildRunner, BuildUtils } from '../util/buildUtils';
import { getLegacyOfflineBundles } from './legacy-bundles-to-rebuild/index';
import { getRepoPaths } from '../paths';
import { createOfflineTarball } from './offline-utils/convertToTar';
import { upload } from '../s3Connection/s3connector';
import { createReadStream } from 'node:fs';
import { join } from 'node:path/posix';
import { APP_DIR } from '../constants';
import { logDiskMetrics } from '../util/diskMetrics';

// Always builds offline bundles against docs-site, since that's the app
// whose TOC/prefix-map data this extension generates during onPreBuild.
const APP_ROOT_DIR = getRepoPaths(undefined, APP_DIR).docsNextjsDir;
const OFFLINE_BUNDLE_OUTPUT_DIR = path.resolve(APP_ROOT_DIR, 'offline-bundle-output');
const LEGACY_TOC_DIR = 'legacy-docs';

/**
 * Runs the offline build for a single bundle at a specific version by delegating
 * to the `build:offline` script (`scripts/build-offline.ts`), which handles the full pipeline:
 *   1. TOC selection (writes offline-toc-selected.ts)
 *   2. Next.js static export (pnpm run build:offline:generate)
 *   3. Post-processing (CSS merge, image copy, link rewriting, verification)
 *
 * The resulting `out/` directory is copied to
 * `offline-bundle-output/<bundleStem>/<version>/` so successive bundle
 * builds do not overwrite each other.
 */
const runOfflineBuild = async ({
  bundleStem,
  version,
  bucketName,
  tocDir = 'offline-docs',
  run,
}: {
  bundleStem: string;
  version: string;
  bucketName: string;
  tocDir?: string;
  run: BuildRunner;
}): Promise<void> => {
  const label = `${bundleStem}@${version}`;
  console.log(`[offline-docs] Starting build for ${label} (tocDir=${tocDir})`);

  await run.command(
    `pnpm run build:offline -- --tocFile=${bundleStem} --version=${version} --tocDir=${tocDir}`,
    { cwd: APP_ROOT_DIR },
  );

  // Preserve per-bundle output so successive builds don't overwrite each other
  const destDir = path.join(OFFLINE_BUNDLE_OUTPUT_DIR, bundleStem, version);
  const srcDir = path.join(APP_ROOT_DIR, 'out');

  await fs.mkdir(path.dirname(destDir), { recursive: true });
  await fs.rename(srcDir, destDir);

  console.log(`[offline-docs] Bundle written to ${destDir}`);

  // Legacy TOC filenames are already `{project}-{urlSlug}`; do not append version again.
  const tarballName =
    tocDir === LEGACY_TOC_DIR
      ? `${bundleStem}.tar.gz`
      : `${bundleStem}-${version}.tar.gz`;
  const tarballPath = path.join(OFFLINE_BUNDLE_OUTPUT_DIR, tarballName);

  await createOfflineTarball({
    sourceDir: destDir,
    outputPath: tarballPath,
  });

  console.log(`[offline-docs] Tarball written to ${tarballPath}`);

  const s3Prefix = 'docs/offline/';
  console.log('... uploading to AWS S3 ', bucketName, process.env.S3_OFFLINE_BUCKET, s3Prefix, tarballName);
  const fileStream = createReadStream(tarballPath);
  try {
    await upload({
      Bucket: bucketName,
      Key: join(s3Prefix, tarballName),
      Body: fileStream,
    });
    console.log('... uploaded to AWS S3');
  } finally {
    fileStream.destroy();
  }

  // Nothing downstream reads the uncompressed copy after a successful upload.
  await fs.rm(destDir, { recursive: true, force: true });
};

/**
 * Builds and uploads the legacy (`eol_type === 'link'`) offline bundles.
 *
 * Live bundles are no longer built here: the offline-bundle GitHub Actions
 * workflow (`.github/workflows/offline-bundle.yml`) plans, builds and uploads
 * them on a schedule.
 *
 * @param allContentData - Content data including atlas documents, paths to build, and doc paths
 * @param netlifyPluginUtils - Netlify plugin utils (run, etc.) for executing commands
 */
export const handleOfflineDownloads = async (
  allContentData: AllContentData,
  netlifyPluginUtils: BuildUtils,
): Promise<void> => {
  const { legacyDocsDir } = getRepoPaths(undefined, APP_DIR);
  const legacyBundles = getLegacyOfflineBundles({
    allContentData,
    legacyDocsDir,
  });
  console.log('[offline-docs] legacyBundles', legacyBundles);

  if (legacyBundles.length === 0) {
    console.log('[offline-docs] No legacy bundles need rebuilding.');
    return;
  }

  const bucketName = process.env.S3_OFFLINE_BUCKET?.trim();
  if (!bucketName) {
    throw new Error('[offline-docs] S3_OFFLINE_BUCKET is not set.');
  }

  await logDiskMetrics(
    'onSuccess:before-offline-bundle-builds',
    'starting per-bundle Next.js exports for legacy bundles',
  );

  for (const { bundleStem, version } of legacyBundles) {
    try {
      await runOfflineBuild({
        bundleStem,
        version,
        bucketName,
        tocDir: LEGACY_TOC_DIR,
        run: netlifyPluginUtils.run,
      });
    } catch (err) {
      console.error(`[offline-docs] Failed to build ${bundleStem}@${version}:`, err);
    }
  }

  console.log('[offline-docs] Legacy offline bundle rebuild complete.');
};
