import { assertTrailingSlash } from './assert-trailing-slash';
import { isBrowser } from './is-browser';
import { isOfflineBuild } from './isOfflineBuild';
import { normalizePath } from '@/utils/normalize-path';
import { removeLeadingSlash } from '@/utils/remove-leading-slash';

export type AvailableLocaleType = 'en-us' | 'pt-br' | 'es' | 'ko-kr' | 'ja-jp' | 'zh-cn';

export type AvailableLanguageData = {
  language: string;
  localeCode: AvailableLocaleType;
  fontFamily?: string;
};

// Prevents Smartling from translating content within HTML block
// (https://help.smartling.com/hc/en-us/articles/13274689281307-Default-Translatable-Content-In-The-GDN)
export const NOTRANSLATE_CLASS = 'notranslate';

// Should be the same as what B2K expects
export const COOKIE_KEY_PREF_LOCALE = 'mdb_docsPrefLocale';

// Update this as more languages are introduced
// Because the client-side redirect script cannot use an import, PLEASE remember to update the list of supported languages
// in redirect-based-on-lang.js
const AVAILABLE_LANGUAGES: AvailableLanguageData[] = [
  { language: 'English', localeCode: 'en-us' },
  { language: '简体中文', localeCode: 'zh-cn', fontFamily: 'Noto Sans SC' },
  { language: '한국어', localeCode: 'ko-kr', fontFamily: 'Noto Sans KR' },
  { language: 'Português', localeCode: 'pt-br' },
  { language: '日本語', localeCode: 'ja-jp', fontFamily: 'Noto Sans JP' },
  { language: 'Español', localeCode: 'es' },
];

// Languages in current development that we do not want displayed publicly yet
const HIDDEN_LANGUAGES: AvailableLanguageData[] = [];

/**
 * @param {boolean} forceAll - Bypasses feature flag requirements if necessary
 * @returns An array of languages supported for translation
 */
export const getAvailableLanguages = (forceAll = false) => {
  const langs = [...AVAILABLE_LANGUAGES];

  if (forceAll || process.env.GATSBY_FEATURE_SHOW_HIDDEN_LOCALES === 'true') {
    langs.push(...HIDDEN_LANGUAGES);
  }

  return langs;
};

const validateLocaleCode = (potentialCode: string) =>
  // Include hidden languages in validation to ensure current locale of hidden sites can still be captured correctly
  !!getAvailableLanguages(true).find(({ localeCode }) => potentialCode === localeCode);

/**
 * Strips the first locale code found in the slug. This function should be used to determine the original un-localized path of a page.
 * This assumes that the locale code is the first part of the URL slug. For example: "/zh-cn/docs/foo".
 * @param {string} slug
 * @returns {string}
 */
export const stripLocale = (slug: string) => {
  // Smartling has extensive replace logic for URLs and slugs that follow the pattern of "https://www.mongodb.com/docs". However,
  // there are instances where we can't rely on them for certain components
  if (!slug) {
    return '';
  }

  // Normalize the slug in case any malformed slugs appear like: "//zh-cn/docs"
  const slugWithSlash = slug.startsWith('/') ? slug : `/${slug}`;
  const normalizedSlug = normalizePath(slugWithSlash);
  const firstPathSlug = normalizedSlug.split('/', 2)[1];

  // Replace from the original slug to maintain original form
  const res = validateLocaleCode(firstPathSlug) ? normalizePath(slug.replace(firstPathSlug, '')) : slug;
  if (res.startsWith('/') && !slug.startsWith('/')) {
    return removeLeadingSlash(res);
  } else if (!res.startsWith('/') && slug.startsWith('/')) {
    return `/${res}`;
  } else {
    return res;
  }
};

/**
 * Returns the locale code based on the current location pathname of the page.
 */
export const getCurrLocale = (): AvailableLocaleType => {
  const defaultLang = 'en-us';

  if (!isBrowser) {
    return defaultLang;
  }

  // This currently needs to be client-side because the source page doesn't know about locale at
  // build time. Smartling's GDN handles localization
  // Example on https://www.mongodb.com/zh-cn/docs/manual/introduction:
  // expected pathname - /zh-cn/docs/manual/introduction; expected locale - "zh-cn"
  const pathname = window.location.pathname;
  const expectedDocsPrefixes = ['docs', 'docs-qa'];
  const firstPathSlug = pathname.split('/', 2)[1];
  if (expectedDocsPrefixes.includes(firstPathSlug)) {
    return defaultLang;
  }

  const slugMatchesCode = validateLocaleCode(firstPathSlug);
  return slugMatchesCode ? (firstPathSlug as AvailableLocaleType) : defaultLang;
};

/**
 * Returns the pathname with its locale code prepended. Leading slashes are preserved, if they exist.
 * @param {string} pathname - Path name or slug of the page
 * @param {string?} localeCode - Optional locale code. By default, the code is determined based on the current location of the page
 */
export const localizePath = (pathname: string, localeCode?: string) => {
  if (!pathname) {
    return '';
  }

  const unlocalizedPath = stripLocale(pathname);
  const code = localeCode && validateLocaleCode(localeCode) ? localeCode : getCurrLocale();
  const languagePrefix = code === 'en-us' ? '' : `${code}/`;
  let newPath = languagePrefix + unlocalizedPath;
  if (pathname.startsWith('/')) {
    newPath = `/${newPath}`;
  }
  return normalizePath(newPath);
};

/**
 * Returns a mapping of a page's URL and its equivalent URLs for different languages.
 * @param {string} siteUrl
 * @param {string} fullPath
 * @returns {object}
 */
export const getLocaleMapping = (siteUrl: string, fullPath: string) => {
  // handle the `/` path
  const slugForUrl = fullPath === '/' ? '' : fullPath;
  const normalizedSiteUrl = siteUrl?.endsWith('/') ? siteUrl.slice(0, -1) : siteUrl;
  const localeHrefMap: { [k: string]: string } = {};

  getAvailableLanguages().forEach(({ localeCode }) => {
    const localizedPath = localizePath(slugForUrl, localeCode);
    const targetUrl = normalizedSiteUrl + localizedPath;
    localeHrefMap[localeCode] = assertTrailingSlash(targetUrl);
  });

  return localeHrefMap;
};

export const onSelectLocale = (locale: string) => {
  try {
    // Set cookie to expire in 1 year
    const maxAge = 60 * 60 * 24 * 365;
    const cookieMaxAge = `max-age=${maxAge}`;
    // Set for all paths on the MongoDB domain so that it persists for every site and locale
    const cookiePath = 'path=/';
    window.document.cookie = `${COOKIE_KEY_PREF_LOCALE}=${locale};${cookieMaxAge};${cookiePath}`;
  } catch (err) {
    console.error(err);
  }

  const location = window.location;
  const localizedPath = localizePath(location.pathname, locale);
  window.location.pathname = localizedPath;
};

/**
 * Resolves an initial locale from a raw cookie string value.
 * Safe to call in server components — no browser APIs used.
 */
export const getInitialLocaleFromCookie = (cookieValue?: string): AvailableLocaleType => {
  if (!cookieValue) return 'en-us';
  const isValid = getAvailableLanguages(true).some(({ localeCode }) => localeCode === cookieValue);
  return isValid ? (cookieValue as AvailableLocaleType) : 'en-us';
};

/**
 * Locale this site was built for, set per site through NEXT_PUBLIC_DOCS_LOCALE.
 * Unset or unrecognized values give 'en-us', so existing builds stay English.
 */
export const getBuildLocale = (): AvailableLocaleType => {
  // Must read process.env.NEXT_PUBLIC_DOCS_LOCALE directly so Next inlines it at build time.
  const configured = process.env.NEXT_PUBLIC_DOCS_LOCALE;
  return configured && validateLocaleCode(configured) ? (configured as AvailableLocaleType) : 'en-us';
};

const MONGODB_DOCS_ORIGIN = 'https://www.mongodb.com';
const MONGODB_DOCS_URL = /^https:\/\/www\.mongodb\.com(\/docs(?:[/?#].*)?)$/;

/**
 * Prefixes a docs link with the build locale on a locale build, e.g. /docs/atlas/ becomes /es/docs/atlas/ and
 * https://www.mongodb.com/docs/atlas/ becomes https://www.mongodb.com/es/docs/atlas/.
 * English and offline builds, other sites and in-page anchors are returned unchanged.
 */
export function localizeBuildHref(href: string): string;
export function localizeBuildHref(href: string | undefined): string | undefined;
export function localizeBuildHref(href: string | undefined): string | undefined {
  const locale = getBuildLocale();
  if (!href || isOfflineBuild || locale === 'en-us') return href;
  if (href.startsWith('/')) return localizePathOnly(href, locale);
  const docsPath = MONGODB_DOCS_URL.exec(href)?.[1];
  return docsPath ? `${MONGODB_DOCS_ORIGIN}${localizePathOnly(docsPath, locale)}` : href;
}

// localizePath collapses repeated slashes across the whole string, which would corrupt a URL in the query
// (`?next=https://...`), so localize only the path and re-append the query and hash.
function localizePathOnly(href: string, locale: AvailableLocaleType): string {
  const pathEnd = href.search(/[?#]/);
  if (pathEnd === -1) return localizePath(href, locale);
  return `${localizePath(href.slice(0, pathEnd), locale)}${href.slice(pathEnd)}`;
}

export const getHtmlLangFormat = (localeCode: string) => {
  const parts = localeCode.split('-');
  if (parts.length < 2) {
    return localeCode;
  }

  const [langCode, regionCode] = parts;
  return `${langCode.toLowerCase()}-${regionCode.toUpperCase()}`;
};
