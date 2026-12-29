/**
 * @jest-environment node
 */
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { createLocalFileStore } from '@/mdx-utils/blob-store-local-file';

describe('createLocalFileStore', () => {
  let root: string;

  beforeEach(async () => {
    root = await fs.mkdtemp(path.join(os.tmpdir(), 'local-blobs-'));
  });

  afterEach(async () => {
    await fs.rm(root, { recursive: true, force: true });
  });

  it('round-trips text and binary values', async () => {
    const store = createLocalFileStore('', root);
    await store.set('atlas/page.mdx', '# Title');
    await store.set('images/a.png', new Uint8Array([1, 2, 3]).buffer);

    expect(await store.get('atlas/page.mdx', { type: 'text' })).toBe('# Title');
    const image = await store.get('images/a.png', { type: 'blob' });
    expect(new Uint8Array(await image!.arrayBuffer())).toEqual(new Uint8Array([1, 2, 3]));
  });

  it('returns null for a missing key', async () => {
    expect(await createLocalFileStore('', root).get('missing.mdx', { type: 'text' })).toBeNull();
  });

  it('keeps branch keys under their prefix and out of the production listing', async () => {
    const production = createLocalFileStore('', root);
    const branch = createLocalFileStore('branches/feat/', root);
    await production.set('atlas/page.mdx', 'production');
    await branch.set('atlas/page.mdx', 'branch');

    expect(await branch.get('atlas/page.mdx', { type: 'text' })).toBe('branch');
    expect((await production.list()).blobs).toEqual([{ key: 'atlas/page.mdx' }]);
    expect((await branch.list()).blobs).toEqual([{ key: 'atlas/page.mdx' }]);
  });

  it('keeps health-check state out of the production listing', async () => {
    const production = createLocalFileStore('', root);
    const healthCheck = createLocalFileStore('health-check/', root);
    await production.set('atlas/page.mdx', 'production');
    await healthCheck.set('run-lock', '{}');

    expect((await production.list()).blobs).toEqual([{ key: 'atlas/page.mdx' }]);
    expect((await healthCheck.list()).blobs).toEqual([{ key: 'run-lock' }]);
  });

  it('deleteAll on production leaves branch content in place', async () => {
    const production = createLocalFileStore('', root);
    const branch = createLocalFileStore('branches/feat/', root);
    await production.set('a.mdx', 'a');
    await production.set('nested/b.mdx', 'b');
    await branch.set('a.mdx', 'branch');

    expect(await production.deleteAll()).toEqual({ deletedBlobs: 2 });
    expect(await production.get('a.mdx', { type: 'text' })).toBeNull();
    expect(await branch.get('a.mdx', { type: 'text' })).toBe('branch');
  });

  it('delete ignores a missing key', async () => {
    await expect(createLocalFileStore('', root).delete('missing.mdx')).resolves.toBeUndefined();
  });
});
