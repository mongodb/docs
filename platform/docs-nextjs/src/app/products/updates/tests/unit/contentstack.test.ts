import type { ProductUpdateEntry } from '../../services/contentstack';

const mockFind = jest.fn();
const mockQuery: Record<string, jest.Mock> = {};
['search', 'orderByDescending', 'limit', 'skip', 'includeCount'].forEach((name) => {
  mockQuery[name] = jest.fn().mockReturnValue(mockQuery);
});
mockQuery.find = mockFind;

jest.mock('@contentstack/delivery-sdk', () => ({
  __esModule: true,
  default: {
    stack: () => ({
      contentType: () => ({ entry: () => ({ query: () => mockQuery }) }),
    }),
  },
}));

jest.mock('@/utils/env-config', () => ({
  __esModule: true,
  default: {
    CONTENTSTACK_API_KEY: 'key',
    CONTENTSTACK_DELIVERY_TOKEN: 'token',
    CONTENTSTACK_ENVIRONMENT: 'env',
  },
}));

const entry = (uid: string, overrides: Partial<ProductUpdateEntry> = {}): ProductUpdateEntry => ({
  uid,
  title: `Update ${uid}`,
  created_at: '2025-09-17T14:01:31.391Z',
  published_date: '2025-09-17T14:01:31.391Z',
  description: '',
  is_featured: false,
  tags: [],
  ...overrides,
});

const load = async (entries: ProductUpdateEntry[]) => {
  jest.resetModules();
  mockFind.mockResolvedValue({ entries, count: entries.length });
  const mod = await import('../../services/contentstack');
  return mod.getFilteredProductUpdates;
};

describe('getFilteredProductUpdates', () => {
  it('fills each page with matching entries and counts only matches', async () => {
    const entries = Array.from({ length: 30 }, (_, i) =>
      entry(String(i), { tags_offerings: i % 3 === 0 ? ['MongoDB Enterprise Advanced'] : ['Atlas'] }),
    );
    const get = await load(entries);

    const page1 = await get({ limit: 4, skip: 0, offerings: ['MongoDB Enterprise Advanced'] });
    const page3 = await get({ limit: 4, skip: 8, offerings: ['MongoDB Enterprise Advanced'] });

    expect(page1.totalCount).toBe(10);
    expect(page1.entries).toHaveLength(4);
    expect(page3.entries).toHaveLength(2);
    expect(page1.entries.every((e) => e.tags_offerings?.includes('MongoDB Enterprise Advanced'))).toBe(true);
  });

  it('ORs values within a filter group and ANDs across groups', async () => {
    const get = await load([
      entry('a', { tags_offerings: ['Atlas'], tags_category: ['Data Services'] }),
      entry('b', { tags_offerings: ['Atlas'], tags_category: ['Other'] }),
      entry('c', { tags_offerings: ['Enterprise'], tags_category: ['Data Services'] }),
      entry('d', { tags_offerings: ['Server'], tags_category: ['Data Services'] }),
    ]);

    const result = await get({
      limit: 12,
      skip: 0,
      offerings: ['atlas', 'Enterprise'],
      categories: ['Data Services'],
    });

    expect(result.entries.map((e) => e.uid)).toEqual(['a', 'c']);
  });

  it('requires the whole search phrase in the title or description', async () => {
    const get = await load([
      entry('a', { title: 'Voyage AI embeddings' }),
      entry('b', { description: '<p>Adds <strong>Voyage</strong> support</p>' }),
      entry('c', { title: 'Unrelated' }),
    ]);

    expect((await get({ limit: 12, skip: 0, search: 'voyage' })).entries.map((e) => e.uid)).toEqual(['a', 'b']);
    expect(await get({ limit: 12, skip: 0, search: 'voyage nonsense' })).toEqual({ entries: [], totalCount: 0 });
  });

  it('returns everything when no search or filters are given', async () => {
    const get = await load([entry('a'), entry('b')]);
    expect((await get({ limit: 12, skip: 0 })).totalCount).toBe(2);
  });
});
