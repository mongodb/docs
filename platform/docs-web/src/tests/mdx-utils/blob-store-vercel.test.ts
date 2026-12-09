/**
 * @jest-environment node
 */
import { createVercelStore } from '@/mdx-utils/blob-store-vercel';

const mockGet = jest.fn();
const mockPut = jest.fn();
const mockDel = jest.fn();
const mockList = jest.fn();

jest.mock('@vercel/blob', () => ({
  get: (...args: unknown[]) => mockGet(...args),
  put: (...args: unknown[]) => mockPut(...args),
  del: (...args: unknown[]) => mockDel(...args),
  list: (...args: unknown[]) => mockList(...args),
}));

const streamOf = (text: string) => new Response(text).body;

describe('createVercelStore', () => {
  beforeEach(() => jest.clearAllMocks());

  describe('get', () => {
    it('reads the prefixed pathname as private and uncached, and returns text', async () => {
      mockGet.mockResolvedValue({ statusCode: 200, stream: streamOf('hello') });

      const result = await createVercelStore('branches/feat/').get('atlas/page.mdx', { type: 'text' });

      expect(result).toBe('hello');
      expect(mockGet).toHaveBeenCalledWith('branches/feat/atlas/page.mdx', { access: 'private', useCache: false });
    });

    it('returns a Blob for type blob', async () => {
      mockGet.mockResolvedValue({ statusCode: 200, stream: streamOf('bytes') });

      const result = await createVercelStore('').get('images/a.png', { type: 'blob' });

      expect(result).toBeInstanceOf(Blob);
      expect(await result?.text()).toBe('bytes');
    });

    it('returns null when the blob does not exist', async () => {
      mockGet.mockResolvedValue(null);

      expect(await createVercelStore('').get('missing.mdx', { type: 'text' })).toBeNull();
    });
  });

  it('set writes a private blob at the prefixed pathname and allows overwrites', async () => {
    await createVercelStore('branches/feat/').set('atlas/page.mdx', 'content');

    expect(mockPut).toHaveBeenCalledWith('branches/feat/atlas/page.mdx', 'content', {
      access: 'private',
      addRandomSuffix: false,
      allowOverwrite: true,
    });
  });

  it('delete removes the prefixed pathname', async () => {
    await createVercelStore('branches/feat/').delete('atlas/page.mdx');

    expect(mockDel).toHaveBeenCalledWith('branches/feat/atlas/page.mdx');
  });

  describe('list', () => {
    it('pages through results and strips the prefix from keys', async () => {
      mockList
        .mockResolvedValueOnce({ blobs: [{ pathname: 'branches/feat/a.mdx' }], hasMore: true, cursor: 'next' })
        .mockResolvedValueOnce({ blobs: [{ pathname: 'branches/feat/b.mdx' }], hasMore: false });

      const { blobs } = await createVercelStore('branches/feat/').list();

      expect(blobs).toEqual([{ key: 'a.mdx' }, { key: 'b.mdx' }]);
      expect(mockList).toHaveBeenNthCalledWith(1, { prefix: 'branches/feat/', cursor: undefined });
      expect(mockList).toHaveBeenNthCalledWith(2, { prefix: 'branches/feat/', cursor: 'next' });
    });

    it('skips branch content when listing the production store', async () => {
      mockList.mockResolvedValue({
        blobs: [{ pathname: 'atlas/page.mdx' }, { pathname: 'branches/feat/atlas/page.mdx' }],
        hasMore: false,
      });

      const { blobs } = await createVercelStore('').list();

      expect(blobs).toEqual([{ key: 'atlas/page.mdx' }]);
    });
  });

  it('deleteAll deletes every listed blob in batches', async () => {
    const pathnames = Array.from({ length: 150 }, (_, i) => `branches/feat/${i}.mdx`);
    mockList.mockResolvedValue({ blobs: pathnames.map((pathname) => ({ pathname })), hasMore: false });

    const result = await createVercelStore('branches/feat/').deleteAll();

    expect(result).toEqual({ deletedBlobs: 150 });
    expect(mockDel).toHaveBeenCalledTimes(2);
    expect(mockDel).toHaveBeenNthCalledWith(1, pathnames.slice(0, 100));
    expect(mockDel).toHaveBeenNthCalledWith(2, pathnames.slice(100));
  });
});
