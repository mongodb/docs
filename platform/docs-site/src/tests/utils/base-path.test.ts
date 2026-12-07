// SORTED_DOCS_PREFIXES is computed once at module load from
// NEXT_PUBLIC_DOCS_PREFIXES, so each case sets env vars then re-imports via
// jest.resetModules() to simulate a fresh per-project build.
describe('sameProjectHref', () => {
  const setEnv = (basePath: string, prefixes: string[]) => {
    process.env.NEXT_PUBLIC_DOCS_BASE_PATH = basePath;
    process.env.NEXT_PUBLIC_DOCS_PREFIXES = JSON.stringify(prefixes);
  };

  const load = async () => {
    jest.resetModules();
    return import('@/utils/base-path');
  };

  afterEach(() => {
    delete process.env.NEXT_PUBLIC_DOCS_BASE_PATH;
    delete process.env.NEXT_PUBLIC_DOCS_PREFIXES;
  });

  it('always treats manual (empty-prefix) links as cross-deploy', async () => {
    setEnv('/docs', ['/docs', '/docs/atlas']);
    const { sameProjectHref } = await load();
    expect(sameProjectHref('/docs/v8.0/introduction/')).toBeNull();
  });

  it('always treats landing (empty-prefix) links as cross-deploy', async () => {
    setEnv('/docs', ['/docs', '/docs/atlas']);
    const { sameProjectHref } = await load();
    expect(sameProjectHref('/docs/some-landing-page/')).toBeNull();
  });

  it('still resolves same-deploy links for a prefixed docset', async () => {
    setEnv('/docs/atlas', ['/docs', '/docs/atlas']);
    const { sameProjectHref } = await load();
    expect(sameProjectHref('/docs/atlas/architecture/')).toBe('/architecture/');
  });

  it('still returns null for cross-deploy links on a prefixed docset', async () => {
    setEnv('/docs/atlas', ['/docs', '/docs/atlas', '/docs/compass']);
    const { sameProjectHref } = await load();
    expect(sameProjectHref('/docs/compass/current/')).toBeNull();
  });

  it('returns null when there is no prefix list (dev/offline)', async () => {
    setEnv('/docs/atlas', []);
    const { sameProjectHref } = await load();
    expect(sameProjectHref('/docs/atlas/architecture/')).toBeNull();
  });
});

// Locale builds prefix both basePath and every NEXT_PUBLIC_DOCS_PREFIXES entry
// with the locale segment (e.g. `/es/docs/voyageai`), while in-content links
// stay unprefixed (`/docs/voyageai/...`).
describe('locale-prefixed builds', () => {
  const setEnv = (basePath: string, prefixes: string[]) => {
    process.env.NEXT_PUBLIC_DOCS_BASE_PATH = basePath;
    process.env.NEXT_PUBLIC_DOCS_PREFIXES = JSON.stringify(prefixes);
  };

  const load = async () => {
    jest.resetModules();
    return import('@/utils/base-path');
  };

  afterEach(() => {
    delete process.env.NEXT_PUBLIC_DOCS_BASE_PATH;
    delete process.env.NEXT_PUBLIC_DOCS_PREFIXES;
  });

  it('re-prepends docset segments without the locale', async () => {
    setEnv('/es/docs/voyageai', ['/docs/voyageai', '/es/docs/voyageai']);
    const { toFullUrlPath } = await load();
    expect(toFullUrlPath(['quickstart'])).toEqual(['voyageai', 'quickstart']);
  });

  it('resolves an unprefixed link on a locale-prefixed build', async () => {
    setEnv('/es/docs/voyageai', ['/docs/voyageai', '/es/docs/voyageai']);
    const { sameProjectHref } = await load();
    expect(sameProjectHref('/docs/voyageai/quickstart/')).toBe('/quickstart/');
  });

  it('still returns null for another docset on a locale build', async () => {
    setEnv('/es/docs/voyageai', ['/docs/voyageai', '/es/docs/voyageai', '/docs/atlas']);
    const { sameProjectHref } = await load();
    expect(sameProjectHref('/docs/atlas/current/')).toBeNull();
  });

  // next.config.mjs prefixes every entry with the locale on a locale build.
  const ES_PREFIXES = ['/es/docs', '/es/docs/voyageai', '/es/docs/atlas', '/es/docs/atlas/architecture'];

  it.each([
    ['an unprefixed link', '/docs/voyageai/quickstart/?tab=x#step'],
    ['a locale-prefixed link', '/es/docs/voyageai/quickstart/?tab=x#step'],
  ])('resolves %s to the same project client-side', async (_, to) => {
    setEnv('/es/docs/voyageai', ES_PREFIXES);
    const { sameProjectHref } = await load();
    expect(sameProjectHref(to)).toBe('/quickstart/?tab=x#step');
  });

  it('resolves the project root on a locale build', async () => {
    setEnv('/es/docs/voyageai', ES_PREFIXES);
    const { sameProjectHref } = await load();
    expect(sameProjectHref('/es/docs/voyageai')).toBe('/');
  });

  it('treats a separate docset under this path as cross-deploy on a locale build', async () => {
    setEnv('/es/docs/atlas', ES_PREFIXES);
    const { sameProjectHref } = await load();
    expect(sameProjectHref('/es/docs/atlas/architecture/current/')).toBeNull();
  });

  it('treats the same project in another locale as cross-deploy', async () => {
    setEnv('/es/docs/voyageai', ES_PREFIXES);
    const { sameProjectHref } = await load();
    expect(sameProjectHref('/pt-br/docs/voyageai/quickstart/')).toBeNull();
  });

  it('resolves a nested docset link to itself on a locale build', async () => {
    setEnv('/es/docs/atlas/architecture', ES_PREFIXES);
    const { sameProjectHref } = await load();
    expect(sameProjectHref('/docs/atlas/architecture/current/')).toBe('/current/');
  });

  it('treats landing (empty-prefix) links as cross-deploy on a locale build', async () => {
    setEnv('/es/docs', ES_PREFIXES);
    const { sameProjectHref } = await load();
    expect(sameProjectHref('/docs/')).toBeNull();
  });

  it('treats a locale-prefixed link as cross-deploy on the English build', async () => {
    setEnv('/docs/voyageai', ['/docs', '/docs/voyageai']);
    const { sameProjectHref } = await load();
    expect(sameProjectHref('/es/docs/voyageai/quickstart/')).toBeNull();
  });
});

describe('getAssetBucketSuffix', () => {
  const load = async () => {
    jest.resetModules();
    return import('@/utils/base-path');
  };

  afterEach(() => {
    delete process.env.NEXT_PUBLIC_DOCS_ASSET_BUCKET_SUFFIX;
    delete process.env.NEXT_PUBLIC_BUILD_STATIC_PAGES;
  });

  it('returns the suffix next.config baked into NEXT_PUBLIC_DOCS_ASSET_BUCKET_SUFFIX', async () => {
    process.env.NEXT_PUBLIC_DOCS_ASSET_BUCKET_SUFFIX = '/docs_static_manual';
    const { getAssetBucketSuffix } = await load();
    expect(getAssetBucketSuffix()).toBe('/docs_static_manual');
  });

  it('returns the inactive manual suffix when that build sets it', async () => {
    process.env.NEXT_PUBLIC_DOCS_ASSET_BUCKET_SUFFIX = '/docs_static_manual_inactive';
    const { getAssetBucketSuffix } = await load();
    expect(getAssetBucketSuffix()).toBe('/docs_static_manual_inactive');
  });

  it('returns empty when the env is unset (non-manual / landing)', async () => {
    const { getAssetBucketSuffix } = await load();
    expect(getAssetBucketSuffix()).toBe('');
  });

  it('returns empty for the offline static export', async () => {
    process.env.NEXT_PUBLIC_BUILD_STATIC_PAGES = 'true';
    process.env.NEXT_PUBLIC_DOCS_ASSET_BUCKET_SUFFIX = '/docs_static_manual';
    const { getAssetBucketSuffix } = await load();
    expect(getAssetBucketSuffix()).toBe('');
  });
});
