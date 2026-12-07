import { getBuildLocale, localizeBuildHref } from '@/utils/locale';

const ORIGINAL_BUILD_LOCALE = process.env.NEXT_PUBLIC_DOCS_LOCALE;

afterEach(() => {
  if (ORIGINAL_BUILD_LOCALE === undefined) {
    delete process.env.NEXT_PUBLIC_DOCS_LOCALE;
  } else {
    process.env.NEXT_PUBLIC_DOCS_LOCALE = ORIGINAL_BUILD_LOCALE;
  }
});

describe('getBuildLocale', () => {
  it('defaults to en-us when NEXT_PUBLIC_DOCS_LOCALE is unset', () => {
    delete process.env.NEXT_PUBLIC_DOCS_LOCALE;
    expect(getBuildLocale()).toBe('en-us');
  });

  it('defaults to en-us when NEXT_PUBLIC_DOCS_LOCALE is empty', () => {
    process.env.NEXT_PUBLIC_DOCS_LOCALE = '';
    expect(getBuildLocale()).toBe('en-us');
  });

  it.each(['en-us', 'es', 'pt-br', 'ko-kr', 'ja-jp', 'zh-cn'])('returns %s when it is configured', (locale) => {
    process.env.NEXT_PUBLIC_DOCS_LOCALE = locale;
    expect(getBuildLocale()).toBe(locale);
  });

  it.each(['xx-yy', 'de-de', 'ES', 'es '])('falls back to en-us for the unsupported value "%s"', (value) => {
    process.env.NEXT_PUBLIC_DOCS_LOCALE = value;
    expect(getBuildLocale()).toBe('en-us');
  });
});

describe('localizeBuildHref', () => {
  it('returns the path unchanged on an English build', () => {
    delete process.env.NEXT_PUBLIC_DOCS_LOCALE;
    expect(localizeBuildHref('/docs/atlas/clusters')).toBe('/docs/atlas/clusters');
    expect(localizeBuildHref('https://www.mongodb.com/docs/atlas/')).toBe('https://www.mongodb.com/docs/atlas/');
  });

  it('prefixes an internal path with the build locale', () => {
    process.env.NEXT_PUBLIC_DOCS_LOCALE = 'es';
    expect(localizeBuildHref('/docs/atlas/clusters/')).toBe('/es/docs/atlas/clusters/');
    expect(localizeBuildHref('/docs/atlas/clusters#create')).toBe('/es/docs/atlas/clusters#create');
  });

  it('returns the path unchanged on an offline build', () => {
    const originalStaticPages = process.env.NEXT_PUBLIC_BUILD_STATIC_PAGES;
    process.env.NEXT_PUBLIC_DOCS_LOCALE = 'es';
    process.env.NEXT_PUBLIC_BUILD_STATIC_PAGES = 'true';
    try {
      jest.isolateModules(() => {
        const { localizeBuildHref: localizeOffline } = jest.requireActual<{
          localizeBuildHref: typeof localizeBuildHref;
        }>('@/utils/locale');
        expect(localizeOffline('/docs/atlas/clusters/')).toBe('/docs/atlas/clusters/');
      });
    } finally {
      if (originalStaticPages === undefined) delete process.env.NEXT_PUBLIC_BUILD_STATIC_PAGES;
      else process.env.NEXT_PUBLIC_BUILD_STATIC_PAGES = originalStaticPages;
    }
  });

  it.each([
    ['/docs/atlas/?next=https://example.com/a//b#step', '/es/docs/atlas/?next=https://example.com/a//b#step'],
    [
      'https://www.mongodb.com/docs/atlas/?next=https://example.com/',
      'https://www.mongodb.com/es/docs/atlas/?next=https://example.com/',
    ],
  ])('keeps repeated slashes in the query and hash of %s', (href, expected) => {
    process.env.NEXT_PUBLIC_DOCS_LOCALE = 'es';
    expect(localizeBuildHref(href)).toBe(expected);
  });

  it('does not add a second prefix to a path that already has one', () => {
    process.env.NEXT_PUBLIC_DOCS_LOCALE = 'es';
    expect(localizeBuildHref('/es/docs/atlas/')).toBe('/es/docs/atlas/');
  });

  it.each([
    ['https://www.mongodb.com/docs/atlas/cli/current/', 'https://www.mongodb.com/es/docs/atlas/cli/current/'],
    ['https://www.mongodb.com/docs/api/doc/agentengine', 'https://www.mongodb.com/es/docs/api/doc/agentengine'],
    ['https://www.mongodb.com/docs/atlas/#create', 'https://www.mongodb.com/es/docs/atlas/#create'],
    ['https://www.mongodb.com/es/docs/atlas/', 'https://www.mongodb.com/es/docs/atlas/'],
  ])('prefixes the MongoDB docs URL %s with the build locale', (href, expected) => {
    process.env.NEXT_PUBLIC_DOCS_LOCALE = 'es';
    expect(localizeBuildHref(href)).toBe(expected);
  });

  it.each([
    'https://www.mongodb.com/products/platform',
    'https://www.mongodb.com/docsearch',
    'https://cloud.mongodb.com/ecosystem',
    'https://example.com/docs/atlas/',
    '#create',
    '',
  ])('leaves "%s" unchanged on a Spanish build', (href) => {
    process.env.NEXT_PUBLIC_DOCS_LOCALE = 'es';
    expect(localizeBuildHref(href)).toBe(href);
  });

  it('returns undefined for a missing href', () => {
    process.env.NEXT_PUBLIC_DOCS_LOCALE = 'es';
    expect(localizeBuildHref(undefined)).toBeUndefined();
  });
});
