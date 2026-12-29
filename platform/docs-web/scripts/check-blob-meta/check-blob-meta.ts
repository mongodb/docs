/**
 * Retrieves metadata for a blob in the Vercel Blob store.
 *
 * Usage: pnpm blobs:check-meta <pathname>
 *
 * Must be run from platform/docs-web/.
 * Requires the BLOB_READ_WRITE_TOKEN environment variable.
 */

import { head, BlobNotFoundError } from '@vercel/blob';

async function main() {
  const [pathname] = process.argv.slice(2);

  if (!pathname) {
    console.error('Usage: pnpm blobs:check-meta <pathname>');
    process.exit(1);
  }

  if (!process.env.BLOB_READ_WRITE_TOKEN) {
    console.error('Error: BLOB_READ_WRITE_TOKEN environment variable is not set.');
    process.exit(1);
  }

  try {
    console.log(JSON.stringify(await head(pathname), null, 2));
  } catch (err) {
    if (err instanceof BlobNotFoundError) {
      console.log(`Blob "${pathname}" does not exist.`);
      return;
    }
    throw err;
  }
}

main();
