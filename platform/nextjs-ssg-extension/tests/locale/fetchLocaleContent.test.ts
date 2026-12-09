import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import AdmZip from 'adm-zip';
import { fetchLocaleContent, getLocaleRepo } from '../../src/locale/fetchLocaleContent';

// The GitHub zipball endpoint returns a zip whose entries are all under a
// single top-level directory named after the repo and commit.
// A key ending in "/" becomes a directory entry, as in a real zipball.
const zipball = (
  entries: Record<string, string>,
  topLevelDir = 'docs-mdx-es-abc123',
) => {
  const zip = new AdmZip();
  for (const [p, body] of Object.entries(entries)) {
    zip.addFile(`${topLevelDir}/${p}`, Buffer.from(body));
  }
  return zip.toBuffer();
};

const stubFetch = (body: Buffer, status = 200) =>
  jest.spyOn(global, 'fetch').mockResolvedValue(
    new Response(body, { status }),
  );

let destDir: string;

beforeEach(async () => {
  destDir = await fs.mkdtemp(path.join(os.tmpdir(), 'locale-'));
});

afterEach(() => {
  jest.restoreAllMocks();
});

describe('getLocaleRepo', () => {
  it('derives the repo from the locale alone', () => {
    expect(getLocaleRepo('es')).toBe('10gen/docs-mdx-es');
    expect(getLocaleRepo('zh-cn')).toBe('10gen/docs-mdx-zh-cn');
  });
});

describe('fetchLocaleContent', () => {
  it('writes only the requested scope under content-mdx/<scope>', async () => {
    const fetchMock = stubFetch(
      zipball({
        'content-mdx/voyageai/index.mdx': 'hola',
        'content-mdx/voyageai/_site.json': '{}',
        'content-mdx/manual/v8.0/index.mdx': 'unwanted',
        'translation-manifest.json': '{}',
      }),
    );

    const result = await fetchLocaleContent({
      locale: 'es',
      scope: 'voyageai',
      token: 't',
      destDir,
    });

    expect(fetchMock).toHaveBeenCalledWith(
      'https://api.github.com/repos/10gen/docs-mdx-es/zipball/main',
      { headers: { Authorization: 'Bearer t' } },
    );
    expect(result).toEqual({ repo: '10gen/docs-mdx-es', ref: 'main', fileCount: 2, tocJson: null });
    await expect(fs.readFile(path.join(destDir, 'voyageai/index.mdx'), 'utf-8')).resolves.toBe('hola');
    await expect(fs.stat(path.join(destDir, 'manual'))).rejects.toThrow();
  });

  it('requests the zipball for the given ref and sends the token', async () => {
    const fetchMock = stubFetch(
      zipball({ 'content-mdx/voyageai/index.mdx': 'hola' }),
    );

    const result = await fetchLocaleContent({
      locale: 'es',
      scope: 'voyageai',
      token: 'secret-token',
      destDir,
      ref: 'release-8.0',
    });

    expect(fetchMock).toHaveBeenCalledWith(
      'https://api.github.com/repos/10gen/docs-mdx-es/zipball/release-8.0',
      { headers: { Authorization: 'Bearer secret-token' } },
    );
    expect(result).toEqual({ repo: '10gen/docs-mdx-es', ref: 'release-8.0', fileCount: 1, tocJson: null });
  });

  it('clears stale content from the scope directory before extracting', async () => {
    const scopeDir = path.join(destDir, 'voyageai');
    await fs.mkdir(path.join(scopeDir, 'v8.0'), { recursive: true });
    await fs.writeFile(path.join(scopeDir, 'english-only.mdx'), 'english');
    await fs.writeFile(path.join(scopeDir, 'v8.0/stale.mdx'), 'stale');

    stubFetch(zipball({ 'content-mdx/voyageai/index.mdx': 'hola' }));

    const result = await fetchLocaleContent({
      locale: 'es',
      scope: 'voyageai',
      token: 't',
      destDir,
    });

    expect(result.fileCount).toBe(1);
    await expect(fs.readFile(path.join(scopeDir, 'index.mdx'), 'utf-8')).resolves.toBe('hola');
    await expect(fs.stat(path.join(scopeDir, 'english-only.mdx'))).rejects.toThrow();
    await expect(fs.stat(path.join(scopeDir, 'v8.0/stale.mdx'))).rejects.toThrow();
  });

  it('finds the scope under any top-level directory name', async () => {
    stubFetch(
      zipball(
        {
          'content-mdx/voyageai/index.mdx': 'hola',
          'content-mdx/voyageai/_site.json': '{}',
          'content-mdx/manual/v8.0/index.mdx': 'unwanted',
        },
        'docs-mdx-es-deadbeef',
      ),
    );

    const result = await fetchLocaleContent({
      locale: 'es',
      scope: 'voyageai',
      token: 't',
      destDir,
    });

    expect(result).toEqual({ repo: '10gen/docs-mdx-es', ref: 'main', fileCount: 2, tocJson: null });
    await expect(fs.readFile(path.join(destDir, 'voyageai/index.mdx'), 'utf-8')).resolves.toBe('hola');
  });

  it('skips directory entries and files outside the scope', async () => {
    stubFetch(
      zipball({
        'content-mdx/voyageai/': '',
        'content-mdx/voyageai/empty-dir/': '',
        'content-mdx/voyageai/index.mdx': 'hola',
        'content-mdx/manual/': '',
        'content-mdx/manual/v8.0/index.mdx': 'unwanted',
        'translation-manifest.json': '{}',
      }),
    );

    const result = await fetchLocaleContent({
      locale: 'es',
      scope: 'voyageai',
      token: 't',
      destDir,
    });

    expect(result).toEqual({ repo: '10gen/docs-mdx-es', ref: 'main', fileCount: 1, tocJson: null });
    await expect(fs.readFile(path.join(destDir, 'voyageai/index.mdx'), 'utf-8')).resolves.toBe('hola');
    await expect(fs.stat(path.join(destDir, 'voyageai/empty-dir'))).rejects.toThrow();
    await expect(fs.stat(path.join(destDir, 'manual'))).rejects.toThrow();
    await expect(fs.stat(path.join(destDir, 'translation-manifest.json'))).rejects.toThrow();
  });

  it('returns the root table-of-contents/toc.json without writing it to disk', async () => {
    stubFetch(
      zipball({
        'content-mdx/voyageai/index.mdx': 'hola',
        'table-of-contents/toc.json': '[{"label":"Inicio"}]',
        'table-of-contents/toc-strings.json': '{}',
      }),
    );

    const result = await fetchLocaleContent({
      locale: 'es',
      scope: 'voyageai',
      token: 't',
      destDir,
    });

    expect(result).toEqual({
      repo: '10gen/docs-mdx-es',
      ref: 'main',
      fileCount: 1,
      tocJson: '[{"label":"Inicio"}]',
    });
    await expect(fs.stat(path.join(destDir, 'table-of-contents'))).rejects.toThrow();
  });

  it('returns null for tocJson when the locale repo has no toc.json', async () => {
    stubFetch(
      zipball({
        'content-mdx/voyageai/index.mdx': 'hola',
        'table-of-contents/toc-strings.json': '{}',
      }),
    );

    const result = await fetchLocaleContent({
      locale: 'es',
      scope: 'voyageai',
      token: 't',
      destDir,
    });

    expect(result.tocJson).toBeNull();
    expect(result.fileCount).toBe(1);
  });

  it('ignores a toc.json that is not at the root of the repo', async () => {
    stubFetch(
      zipball({
        'content-mdx/voyageai/index.mdx': 'hola',
        'content-mdx/voyageai/table-of-contents/toc.json': '[]',
        'nested/table-of-contents/toc.json': '[]',
      }),
    );

    const result = await fetchLocaleContent({
      locale: 'es',
      scope: 'voyageai',
      token: 't',
      destDir,
    });

    expect(result.tocJson).toBeNull();
  });

  it('fails when the scope has no entries', async () => {
    stubFetch(zipball({ 'content-mdx/atlas/index.mdx': 'x' }));
    await expect(
      fetchLocaleContent({ locale: 'es', scope: 'voyageai', token: 't', destDir }),
    ).rejects.toThrow(/no files for scope "voyageai" in 10gen\/docs-mdx-es/);
  });

  it('fails on a non-200 response', async () => {
    stubFetch(Buffer.from('Not Found'), 404);
    await expect(
      fetchLocaleContent({ locale: 'es', scope: 'voyageai', token: 't', destDir }),
    ).rejects.toThrow(/10gen\/docs-mdx-es.*for scope "voyageai"/);
  });
});
