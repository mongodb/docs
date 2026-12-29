import { del, get, list, put } from '@vercel/blob';
import { isReservedKey } from './blob-constants';
import type { ContentStore } from './blob-store';

const DELETE_BATCH_SIZE = 100;

/**
 * A `ContentStore` over a private Vercel Blob store. Keys are blob pathnames
 * under `prefix`. Credentials come from the environment: OIDC on Vercel,
 * `BLOB_READ_WRITE_TOKEN` elsewhere.
 */
export function createVercelStore(prefix: string): ContentStore {
  // The production store (empty prefix) shares the blob store with branch
  // content and health-check state, so its listing must skip those keys.
  const listPathnames = async (): Promise<string[]> => {
    const pathnames: string[] = [];
    let cursor: string | undefined;
    do {
      const page = await list({ prefix: prefix || undefined, cursor });
      for (const { pathname } of page.blobs) {
        if (!prefix && isReservedKey(pathname)) continue;
        pathnames.push(pathname);
      }
      cursor = page.hasMore ? page.cursor : undefined;
    } while (cursor);
    return pathnames;
  };

  async function getValue(key: string, options: { type: 'text' }): Promise<string | null>;
  async function getValue(key: string, options: { type: 'blob' }): Promise<Blob | null>;
  async function getValue(key: string, { type }: { type: 'text' | 'blob' }): Promise<string | Blob | null> {
    // Bypass the read cache: ISR regenerates a page right after its content is
    // uploaded, and a cached read would freeze the old content into the page.
    const result = await get(`${prefix}${key}`, { access: 'private', useCache: false });
    if (!result || result.statusCode !== 200 || !result.stream) return null;
    const response = new Response(result.stream);
    return type === 'text' ? response.text() : response.blob();
  }

  return {
    get: getValue,
    async set(key, value) {
      await put(`${prefix}${key}`, value, { access: 'private', addRandomSuffix: false, allowOverwrite: true });
    },
    async delete(key) {
      await del(`${prefix}${key}`);
    },
    async list() {
      const pathnames = await listPathnames();
      return { blobs: pathnames.map((pathname) => ({ key: pathname.slice(prefix.length) })) };
    },
    async deleteAll() {
      const pathnames = await listPathnames();
      for (let i = 0; i < pathnames.length; i += DELETE_BATCH_SIZE) {
        await del(pathnames.slice(i, i + DELETE_BATCH_SIZE));
      }
      return { deletedBlobs: pathnames.length };
    },
  };
}
