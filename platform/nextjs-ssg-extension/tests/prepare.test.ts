// prepare.ts transitively imports snooty-ast-to-mdx, whose ESM-only deps
// (remark and friends) jest cannot transform. resolveLocaleScope needs none
// of that, so stub the one module that pulls it in.
jest.mock('../src/parse/runMdxConversion', () => ({
  runMdxConversionForContentPaths: jest.fn(),
}));

import { resolveLocaleScope } from '../src/prepare';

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
