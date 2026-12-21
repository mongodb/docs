import { getSiteSearchUrl } from '@/utils/site-search-url';

const setPathname = (pathname: string) => window.history.pushState({}, '', pathname);

describe('getSiteSearchUrl', () => {
  it('keeps the unprefixed path on English pages', () => {
    setPathname('/docs/atlas/');
    expect(getSiteSearchUrl('q=test')).toBe('/docs/site-search/?q=test');
  });

  it('keeps the locale prefix of the current page', () => {
    setPathname('/es/docs/site-search/?q=old');
    expect(getSiteSearchUrl('q=test&page=2')).toBe('/es/docs/site-search/?q=test&page=2');
  });
});
