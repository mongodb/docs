import { localizeDestination, localizeRedirects, splitLocalePrefix } from '@/redirects/locale-path';
import { markdownForceRedirects } from '@/redirects/markdown-export';

describe('splitLocalePrefix', () => {
  it.each([
    ['/es/docs/atlas/cli/', '/es', '/docs/atlas/cli/'],
    ['/pt-br/docs/voyageai/models.md', '/pt-br', '/docs/voyageai/models.md'],
    ['/zh-cn/docs/', '/zh-cn', '/docs/'],
    ['/es/docs', '/es', '/docs'],
    ['/es/docs.md', '/es', '/docs.md'],
  ])('takes the locale off %s', (pathname, localePrefix, path) => {
    expect(splitLocalePrefix(pathname)).toEqual({ localePrefix, path });
  });

  it.each([
    '/docs/atlas/cli/',
    '/docs/es/docs/',
    '/es/docsets/',
    '/atlas/docs/cli/',
    '/ES/docs/atlas/',
  ])('leaves %s as it is', (pathname) => {
    expect(splitLocalePrefix(pathname)).toEqual({ localePrefix: '', path: pathname });
  });
});

describe('localizeDestination', () => {
  it.each([
    ['/docs/atlas/cli/current/', '/es/docs/atlas/cli/current/'],
    ['/docs/', '/es/docs/'],
    ['/docs/atlas/#section', '/es/docs/atlas/#section'],
    ['/docs.md', '/es/docs.md'],
  ])('keeps %s in the locale', (destination, expected) => {
    expect(localizeDestination(destination, '/es')).toBe(expected);
  });

  it.each([
    'https://www.mongodb.com/docs/api/doc/atlas-app-services-admin-api-v3/',
    'https://github.com/mongodb/mongo-c-driver',
    '/community/',
    '/docsets/',
  ])('leaves %s unchanged', (destination) => {
    expect(localizeDestination(destination, '/es')).toBe(destination);
  });

  it('leaves a destination unchanged on an English site', () => {
    expect(localizeDestination('/docs/atlas/', '')).toBe('/docs/atlas/');
  });
});

describe('localizeRedirects', () => {
  const force = [
    { source: '/docs/atlas/cli/', destination: '/docs/atlas/cli/current/', statusCode: 301, basePath: false },
    { source: '/docs/realm/:path*', destination: 'https://www.mongodb.com/docs/atlas/app-services/', statusCode: 301 },
  ];

  it('prefixes force redirects and their .md copies for a locale build', () => {
    expect(localizeRedirects([...markdownForceRedirects(force), ...force], '/pt-br')).toEqual([
      {
        source: '/pt-br/docs/atlas/cli.md{/}?',
        destination: '/pt-br/docs/atlas/cli/current.md',
        statusCode: 301,
        basePath: false,
      },
      {
        source: '/pt-br/docs/realm/:path*.md{/}?',
        destination: 'https://www.mongodb.com/docs/atlas/app-services.md',
        statusCode: 301,
      },
      {
        source: '/pt-br/docs/atlas/cli/',
        destination: '/pt-br/docs/atlas/cli/current/',
        statusCode: 301,
        basePath: false,
      },
      {
        source: '/pt-br/docs/realm/:path*',
        destination: 'https://www.mongodb.com/docs/atlas/app-services/',
        statusCode: 301,
      },
    ]);
  });

  it('returns the same redirects for an English build', () => {
    expect(localizeRedirects(force, '')).toBe(force);
  });
});
