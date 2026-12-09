// prepare.ts transitively imports snooty-ast-to-mdx, whose ESM-only deps
// (remark and friends) jest cannot transform. The helpers tested here need
// none of that, so stub the one module that pulls it in.
jest.mock('../src/parse/runMdxConversion', () => ({
  runMdxConversionForContentPaths: jest.fn(),
}));

jest.mock('../src/util/buildTOC/generateJSON', () => ({
  buildUnifiedTOC: jest.fn(),
}));

import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { localeTocHeader, resolveLocaleScope, writeTocData } from '../src/prepare';
import { buildUnifiedTOC } from '../src/util/buildTOC/generateJSON';
import type { BuildRunner } from '../src/util/buildUtils';

describe('writeTocData', () => {
  const run = {} as BuildRunner;
  const buildUnifiedTOCMock = jest.mocked(buildUnifiedTOC);
  let root: string;
  let tableOfContentsCWD: string;
  let tocDataDir: string;

  const readTocModule = () => fs.readFile(path.join(tocDataDir, 'data.copied.ts'), 'utf-8');

  beforeEach(async () => {
    root = await fs.mkdtemp(path.join(os.tmpdir(), 'toc-'));
    tableOfContentsCWD = path.join(root, 'table-of-contents');
    tocDataDir = path.join(root, 'toc-data');
    await fs.mkdir(path.join(tableOfContentsCWD, 'output'), { recursive: true });
    await fs.writeFile(path.join(tableOfContentsCWD, 'output', 'toc.json'), '[{"label":"Home"}]');
    buildUnifiedTOCMock.mockReset();
    jest.spyOn(console, 'log').mockImplementation(() => {});
    jest.spyOn(console, 'warn').mockImplementation(() => {});
  });

  afterEach(async () => {
    jest.restoreAllMocks();
    await fs.rm(root, { recursive: true, force: true });
  });

  it('builds the English TOC from the monorepo for an English build', async () => {
    await writeTocData({ run, tableOfContentsCWD, tocDataDir });

    expect(buildUnifiedTOCMock).toHaveBeenCalledWith({ run, tableOfContentsCWD });
    await expect(readTocModule()).resolves.toBe(
      '// Auto-generated from toc.json\nexport const tocData = [{"label":"Home"}] as const;\n',
    );
    expect(console.warn).not.toHaveBeenCalled();
  });

  it('writes the translated TOC and skips the monorepo build for a locale build', async () => {
    await writeTocData({
      run,
      tableOfContentsCWD,
      tocDataDir,
      localeToc: { json: '[{"label":"Inicio"}]', source: '10gen/docs-mdx-es@main', locale: 'es' },
    });

    expect(buildUnifiedTOCMock).not.toHaveBeenCalled();
    await expect(readTocModule()).resolves.toBe(
      '// Auto-generated from toc.json (locale build: es)\nexport const tocData = [{"label":"Inicio"}] as const;\n',
    );
  });

  it('drops a trailing newline from the TOC so `as const` stays on the same line', async () => {
    await writeTocData({
      run,
      tableOfContentsCWD,
      tocDataDir,
      localeToc: { json: '[{"label":"Inicio"}]\n', source: '10gen/docs-mdx-es@main', locale: 'es' },
    });

    await expect(readTocModule()).resolves.toBe(
      '// Auto-generated from toc.json (locale build: es)\nexport const tocData = [{"label":"Inicio"}] as const;\n',
    );
  });

  it('falls back to the English TOC from the monorepo with a warning when the locale TOC is missing', async () => {
    await writeTocData({
      run,
      tableOfContentsCWD,
      tocDataDir,
      localeToc: { json: null, source: '10gen/docs-mdx-es@main', locale: 'es' },
    });

    expect(console.warn).toHaveBeenCalledWith(
      expect.stringMatching(
        /10gen\/docs-mdx-es@main has no table-of-contents\/toc\.json; falling back to the English TOC built from the monorepo/,
      ),
    );
    expect(buildUnifiedTOCMock).toHaveBeenCalledWith({ run, tableOfContentsCWD });
    await expect(readTocModule()).resolves.toBe(
      '// Auto-generated from toc.json (locale build: es)\nexport const tocData = [{"label":"Home"}] as const;\n',
    );
  });

  it('fails when the locale TOC is not valid JSON', async () => {
    await expect(
      writeTocData({
        run,
        tableOfContentsCWD,
        tocDataDir,
        localeToc: { json: '[{"label":', source: '10gen/docs-mdx-es@main', locale: 'es' },
      }),
    ).rejects.toThrow(/table-of-contents\/toc\.json in 10gen\/docs-mdx-es@main is not valid JSON/);
    expect(buildUnifiedTOCMock).not.toHaveBeenCalled();
  });

  it.each(['{}', 'null', '[]', '"toc"'])('fails when the locale TOC is %s instead of a non-empty array', async (json) => {
    await expect(
      writeTocData({
        run,
        tableOfContentsCWD,
        tocDataDir,
        localeToc: { json, source: '10gen/docs-mdx-es@main', locale: 'es' },
      }),
    ).rejects.toThrow(/table-of-contents\/toc\.json in 10gen\/docs-mdx-es@main is not a non-empty array/);
    expect(buildUnifiedTOCMock).not.toHaveBeenCalled();
  });

  it('fails a locale fallback when the English TOC cannot be written', async () => {
    await fs.rm(path.join(tableOfContentsCWD, 'output', 'toc.json'));

    await expect(
      writeTocData({
        run,
        tableOfContentsCWD,
        tocDataDir,
        localeToc: { json: null, source: '10gen/docs-mdx-es@main', locale: 'es' },
      }),
    ).rejects.toThrow(/Failed to write the English fallback TOC for 10gen\/docs-mdx-es@main/);
  });

  it('only logs when an English build cannot write the TOC', async () => {
    await fs.rm(path.join(tableOfContentsCWD, 'output', 'toc.json'));
    jest.spyOn(console, 'error').mockImplementation(() => {});

    await expect(writeTocData({ run, tableOfContentsCWD, tocDataDir })).resolves.toBeUndefined();
    expect(console.error).toHaveBeenCalledWith(
      '[ssg-extension] Error creating tocData export:',
      expect.anything(),
    );
  });
});

describe('localeTocHeader', () => {
  it('matches the marker docs-site/scripts/build-toc.sh builds from DOCS_LOCALE', async () => {
    const script = await fs.readFile(
      path.join(__dirname, '../../docs-site/scripts/build-toc.sh'),
      'utf-8',
    );
    expect(script).toContain(`LOCALE_TOC_HEADER="${localeTocHeader('$DOCS_LOCALE')}";`);
  });
});

describe('resolveLocaleScope', () => {
  it('returns null when no locale is set (English build)', () => {
    expect(resolveLocaleScope({ DOCS_PROJECT: 'voyageai' })).toBeNull();
    expect(resolveLocaleScope({ DOCS_PROJECT: 'voyageai', DOCS_LOCALE: '' })).toBeNull();
  });

  it('treats en-us as an English build', () => {
    expect(resolveLocaleScope({ DOCS_PROJECT: 'voyageai', DOCS_LOCALE: 'en-us' })).toBeNull();
  });

  it('returns the locale and the top-level project directory', () => {
    expect(resolveLocaleScope({ DOCS_PROJECT: 'voyageai', DOCS_LOCALE: 'es' })).toEqual({
      locale: 'es',
      scope: 'voyageai',
    });
    expect(resolveLocaleScope({ DOCS_PROJECT: 'manual/v8.0', DOCS_LOCALE: 'es' })).toEqual({
      locale: 'es',
      scope: 'manual',
    });
  });

  it('throws when a locale is set without a project', () => {
    expect(() => resolveLocaleScope({ DOCS_LOCALE: 'es' })).toThrow(/DOCS_PROJECT/);
  });
});
