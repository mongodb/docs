import {
  classifyChangedFiles,
  readEnv,
  siteNeedsRebuild,
  siteSourcePaths,
} from '../netlify-api/helpers/locale-sites';

describe('classifyChangedFiles', () => {
  it('keeps content paths relative to content-mdx and flags TOC changes', () => {
    expect(
      classifyChangedFiles([
        'content-mdx/voyageai/a.mdx',
        'table-of-contents/toc.json',
        'translation-manifest.json',
      ]),
    ).toEqual({ contentPaths: ['voyageai/a.mdx'], tocChanged: true });
  });

  it('ignores a manifest-only change', () => {
    expect(classifyChangedFiles(['translation-manifest.json'])).toEqual({
      contentPaths: [],
      tocChanged: false,
    });
  });
});

describe('siteNeedsRebuild', () => {
  const change = (...contentPaths: string[]) => ({
    contentPaths,
    tocChanged: false,
  });

  it('matches on a segment boundary, not a string prefix', () => {
    expect(
      siteNeedsRebuild(change('manual/v8.0.1/x.mdx'), ['manual/v8.0']),
    ).toBe(false);
    expect(siteNeedsRebuild(change('manual/v8.0/x.mdx'), ['manual/v8.0'])).toBe(
      true,
    );
    expect(siteNeedsRebuild(change('manual/v8.0/x.mdx'), ['manual'])).toBe(
      true,
    );
    expect(siteNeedsRebuild(change('manual-foo/x.mdx'), ['manual'])).toBe(
      false,
    );
  });

  it('rebuilds every site when the TOC changed', () => {
    expect(
      siteNeedsRebuild({ contentPaths: [], tocChanged: true }, ['atlas']),
    ).toBe(true);
    expect(siteNeedsRebuild({ contentPaths: [], tocChanged: true }, [])).toBe(
      true,
    );
  });

  it('rebuilds for a path that was only deleted', () => {
    expect(siteNeedsRebuild(change('atlas/old.mdx'), ['atlas'])).toBe(true);
  });

  it('does not rebuild a site with no paths when only content changed', () => {
    expect(siteNeedsRebuild(change('atlas/a.mdx'), [])).toBe(false);
  });
});

describe('siteSourcePaths', () => {
  it('falls back to DOCS_PROJECT when FORCE_REBUILD_PATHS is unset', () => {
    expect(siteSourcePaths({ DOCS_PROJECT: 'voyageai' })).toEqual(['voyageai']);
  });

  it('splits and trims FORCE_REBUILD_PATHS', () => {
    expect(
      siteSourcePaths({
        DOCS_PROJECT: 'manual',
        FORCE_REBUILD_PATHS: ' manual/v8.0, manual/v7.0 ,',
      }),
    ).toEqual(['manual/v8.0', 'manual/v7.0']);
  });

  it('returns nothing when both are empty', () => {
    expect(siteSourcePaths({})).toEqual([]);
  });
});

describe('readEnv', () => {
  it('prefers production over all', () => {
    expect(
      readEnv(
        [
          {
            key: 'K',
            values: [
              { context: 'all', value: 'a' },
              { context: 'production', value: 'p' },
            ],
          },
        ],
        'K',
      ),
    ).toBe('p');
  });

  it('uses the only value when it has no context', () => {
    expect(readEnv([{ key: 'K', values: [{ value: 'x' }] }], 'K')).toBe('x');
  });

  it('returns undefined for a secret, a missing key, or no readable value', () => {
    expect(
      readEnv([{ key: 'K', is_secret: true, values: [{ value: 'x' }] }], 'K'),
    ).toBeUndefined();
    expect(readEnv([], 'K')).toBeUndefined();
    expect(
      readEnv(
        [
          {
            key: 'K',
            values: [
              { context: 'dev', value: 'd' },
              { context: 'branch-deploy', value: 'b' },
            ],
          },
        ],
        'K',
      ),
    ).toBeUndefined();
  });
});
