import path from 'path';

export const BLOB_STORE_NAME = 'mdx-content';
/** Branch content lives under `branches/<branch>/` in the same store as production. */
export const BRANCH_KEY_PREFIX = 'branches/';
/** Health-check state (run lock, index pages) lives under this prefix, outside the content namespace. */
export const HEALTH_CHECK_KEY_PREFIX = 'health-check/';
/** Keys the production content store must not list or delete: they belong to other stores. */
export const isReservedKey = (key: string): boolean =>
  key.startsWith(BRANCH_KEY_PREFIX) || key.startsWith(HEALTH_CHECK_KEY_PREFIX);
export const CONTENT_MDX_DIR = path.join(process.cwd(), '..', '..', 'content-mdx');
