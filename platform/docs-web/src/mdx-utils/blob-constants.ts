import path from 'path';

export const BLOB_STORE_NAME = 'mdx-content';
/** Branch content lives under `branches/<branch>/` in the same store as production. */
export const BRANCH_KEY_PREFIX = 'branches/';
export const CONTENT_MDX_DIR = path.join(process.cwd(), '..', '..', 'content-mdx');
