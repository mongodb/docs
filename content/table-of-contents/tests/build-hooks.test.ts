import type { NetlifyAPI } from '@netlify/api' with {
  'resolution-mode': 'import',
};
import { fireBuildHooks } from '../netlify-api/helpers/build-hooks';

const sites = ['a', 'b', 'c'].map((s) => ({ siteId: s, name: `site-${s}` }));
const createSiteBuildHook = jest.fn();
const deleteSiteBuildHook = jest.fn();
const fetchMock = jest.fn();
const client = {
  createSiteBuildHook,
  deleteSiteBuildHook,
} as unknown as NetlifyAPI;
const run = () =>
  fireBuildHooks({ client, sites, branchName: 'main', title: 't' });
const hookFor = ({ siteId }: { siteId: string }) => ({
  id: siteId,
  url: `https://hooks/${siteId}`,
});
const deletedIds = () => deleteSiteBuildHook.mock.calls.map(([p]) => p.id);
const originalFetch = global.fetch;

beforeEach(() => {
  jest.resetAllMocks();
  jest.spyOn(console, 'log').mockImplementation(() => {});
  jest.spyOn(console, 'warn').mockImplementation(() => {});
  global.fetch = fetchMock as unknown as typeof fetch;
  createSiteBuildHook.mockImplementation(async (p) => hookFor(p));
  deleteSiteBuildHook.mockResolvedValue(undefined);
  fetchMock.mockResolvedValue({ ok: true, status: 200 });
});

afterAll(() => {
  global.fetch = originalFetch;
  jest.restoreAllMocks();
});

it('returns no failures and removes every hook', async () => {
  await expect(run()).resolves.toEqual([]);
  expect(fetchMock).toHaveBeenCalledTimes(3);
  expect(deletedIds()).toEqual(['a', 'b', 'c']);
});

it('reports an error status from a hook and still removes every hook', async () => {
  fetchMock.mockImplementation(async (url: string) =>
    url.endsWith('/b') ? { ok: false, status: 500 } : { ok: true, status: 200 },
  );
  await expect(run()).resolves.toEqual(['site-b: hook answered 500']);
  expect(deletedIds()).toEqual(['a', 'b', 'c']);
});

it('reports a rejected POST and still calls and removes the others', async () => {
  fetchMock.mockImplementation(async (url: string) => {
    if (url.endsWith('/a')) throw new Error('socket hang up');
    return { ok: true, status: 200 };
  });
  await expect(run()).resolves.toEqual(['site-a: socket hang up']);
  expect(fetchMock).toHaveBeenCalledTimes(3);
  expect(deletedIds()).toEqual(['a', 'b', 'c']);
});

it('builds the other sites when one hook cannot be created', async () => {
  createSiteBuildHook.mockImplementation(async (p) => {
    if (p.siteId === 'b') throw new Error('Unprocessable Entity');
    return hookFor(p);
  });
  await expect(run()).resolves.toEqual(['site-b: Unprocessable Entity']);
  expect(fetchMock.mock.calls.map(([url]) => url)).toEqual([
    'https://hooks/a',
    'https://hooks/c',
  ]);
  expect(deletedIds()).toEqual(['a', 'c']);
});

it('reports a hook that comes back without a URL and removes it', async () => {
  createSiteBuildHook.mockImplementation(async (p) =>
    p.siteId === 'c' ? { id: 'c' } : hookFor(p),
  );
  await expect(run()).resolves.toEqual(['site-c: hook has no URL']);
  expect(deletedIds()).toEqual(['a', 'b', 'c']);
});

it('only warns when a hook cannot be removed', async () => {
  deleteSiteBuildHook.mockRejectedValueOnce(new Error('Not Found'));
  await expect(run()).resolves.toEqual([]);
  expect(deleteSiteBuildHook).toHaveBeenCalledTimes(3);
  expect(console.warn).toHaveBeenCalledWith(expect.stringContaining('site-a'));
});

it('gives each hook POST a 30 second timeout', async () => {
  const timeout = jest.spyOn(AbortSignal, 'timeout');
  await run();
  expect(timeout).toHaveBeenCalledWith(30_000);
  expect(fetchMock.mock.calls[0][1].signal).toBe(timeout.mock.results[0].value);
});

it('includes the underlying cause of a network failure', async () => {
  fetchMock.mockRejectedValueOnce(
    new TypeError('fetch failed', {
      cause: Object.assign(new Error('refused'), { code: 'ECONNREFUSED' }),
    }),
  );
  await expect(run()).resolves.toEqual(['site-a: fetch failed (ECONNREFUSED)']);
});
