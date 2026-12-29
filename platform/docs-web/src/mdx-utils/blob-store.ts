import { isOfflineBuild } from '@/utils/isOfflineBuild';
import { BRANCH_KEY_PREFIX, HEALTH_CHECK_KEY_PREFIX } from './blob-constants';
import { createLocalFileStore } from './blob-store-local-file';
import { createVercelStore } from './blob-store-vercel';

/** The blob operations the docs app uses, implemented by the Vercel and local stores. */
export interface ContentStore {
  get(key: string, options: { type: 'text' }): Promise<string | null>;
  get(key: string, options: { type: 'blob' }): Promise<Blob | null>;
  set(key: string, value: string | ArrayBuffer): Promise<void>;
  delete(key: string): Promise<void>;
  list(): Promise<{ blobs: { key: string }[] }>;
  deleteAll(): Promise<{ deletedBlobs: number }>;
}

// Off Vercel, local development and offline builds read the on-disk store that
// `pnpm blobs:seed` / `blobs:watch` populate. Everything else uses Vercel Blob.
const isVercel = process.env.VERCEL === '1';
const useLocalFileStore = !isVercel && (process.env.NODE_ENV === 'development' || isOfflineBuild);

const createStore = (prefix: string): ContentStore =>
  useLocalFileStore ? createLocalFileStore(prefix) : createVercelStore(prefix);

export function getProductionStore(): ContentStore {
  return createStore('');
}

export function getHealthCheckStore(): ContentStore {
  return createStore(HEALTH_CHECK_KEY_PREFIX);
}

export function getBranchStore(): { store: ContentStore; name: string } | null {
  if (isOfflineBuild) return null;
  const branch = process.env.NEXT_PUBLIC_GIT_BRANCH || process.env.VERCEL_GIT_COMMIT_REF || null;
  if (!branch || branch === 'main') return null;
  const prefix = `${BRANCH_KEY_PREFIX}${branch}/`;
  return { store: createStore(prefix), name: prefix };
}
