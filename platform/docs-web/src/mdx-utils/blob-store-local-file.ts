import fs from 'node:fs/promises';
import path from 'node:path';
import { isReservedKey } from './blob-constants';
import type { ContentStore } from './blob-store';

/** On-disk store for local development and offline builds, populated by `pnpm blobs:seed` / `blobs:watch`. */
export const LOCAL_BLOBS_ROOT = path.join(process.cwd(), '.blobs');

const isNotFound = (err: unknown): boolean => (err as NodeJS.ErrnoException)?.code === 'ENOENT';

async function listFiles(dir: string): Promise<string[]> {
  let entries;
  try {
    entries = await fs.readdir(dir, { withFileTypes: true });
  } catch (err) {
    if (isNotFound(err)) return [];
    throw err;
  }
  const files: string[] = [];
  for (const entry of entries) {
    const fullPath = path.join(dir, entry.name);
    if (entry.isDirectory()) files.push(...(await listFiles(fullPath)));
    else files.push(fullPath);
  }
  return files;
}

/**
 * A `ContentStore` that keeps each blob as a file at `<root>/<prefix><key>`,
 * mirroring the key layout of the Vercel store.
 */
export function createLocalFileStore(prefix: string, root: string = LOCAL_BLOBS_ROOT): ContentStore {
  const base = path.join(root, prefix);
  const filePath = (key: string) => path.join(base, key);

  async function getValue(key: string, options: { type: 'text' }): Promise<string | null>;
  async function getValue(key: string, options: { type: 'blob' }): Promise<Blob | null>;
  async function getValue(key: string, { type }: { type: 'text' | 'blob' }): Promise<string | Blob | null> {
    try {
      const buf = await fs.readFile(filePath(key));
      return type === 'text' ? buf.toString('utf-8') : new Blob([buf]);
    } catch (err) {
      if (isNotFound(err)) return null;
      throw err;
    }
  }

  // Matches the Vercel store: the production listing skips branch content and health-check state.
  const listKeys = async (): Promise<string[]> => {
    const keys = (await listFiles(base)).map((file) => path.relative(base, file).split(path.sep).join('/'));
    return prefix ? keys : keys.filter((key) => !isReservedKey(key));
  };

  return {
    get: getValue,
    async set(key, value) {
      const target = filePath(key);
      await fs.mkdir(path.dirname(target), { recursive: true });
      await fs.writeFile(target, typeof value === 'string' ? value : Buffer.from(value));
    },
    async delete(key) {
      await fs.rm(filePath(key), { force: true });
    },
    async list() {
      return { blobs: (await listKeys()).map((key) => ({ key })) };
    },
    async deleteAll() {
      const keys = await listKeys();
      await Promise.all(keys.map((key) => fs.rm(filePath(key), { force: true })));
      return { deletedBlobs: keys.length };
    },
  };
}
