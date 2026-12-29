/**
 * @jest-environment node
 */
import { acquireRunLock, loadIndexPages, LOCK_WINDOW_MS, releaseRunLock } from '@/health-check/state';
import { INDEX_PAGES } from '@/health-check/top-pages';

const store = { get: jest.fn(), set: jest.fn(), delete: jest.fn() };

jest.mock('@/mdx-utils/blob-store', () => ({ getHealthCheckStore: () => store }));

describe('health-check state', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    jest.spyOn(console, 'log').mockImplementation(() => undefined);
    jest.spyOn(console, 'warn').mockImplementation(() => undefined);
  });

  describe('acquireRunLock', () => {
    it('acquires and writes the lock when none exists', async () => {
      store.get.mockResolvedValue(null);

      expect(await acquireRunLock()).toBe(true);
      expect(store.set).toHaveBeenCalledWith('run-lock', expect.stringContaining('"ts"'));
    });

    it('refuses while a recent lock is held', async () => {
      store.get.mockResolvedValue(JSON.stringify({ ts: Date.now() - 1_000 }));

      expect(await acquireRunLock()).toBe(false);
      expect(store.set).not.toHaveBeenCalled();
    });

    it('takes over a lock older than the window', async () => {
      store.get.mockResolvedValue(JSON.stringify({ ts: Date.now() - LOCK_WINDOW_MS - 1 }));

      expect(await acquireRunLock()).toBe(true);
    });

    it('proceeds when the store is unavailable', async () => {
      store.get.mockRejectedValue(new Error('down'));

      expect(await acquireRunLock()).toBe(true);
    });
  });

  it('releaseRunLock deletes the lock and swallows errors', async () => {
    store.delete.mockRejectedValue(new Error('down'));

    await expect(releaseRunLock()).resolves.toBeUndefined();
    expect(store.delete).toHaveBeenCalledWith('run-lock');
  });

  describe('loadIndexPages', () => {
    it('returns the stored list', async () => {
      store.get.mockResolvedValue(JSON.stringify(['https://example.com/a/']));

      expect(await loadIndexPages()).toEqual(['https://example.com/a/']);
    });

    it.each([[null], ['[]'], ['not json']])('falls back to INDEX_PAGES for %p', async (value) => {
      store.get.mockResolvedValue(value);

      expect(await loadIndexPages()).toBe(INDEX_PAGES);
    });
  });
});
