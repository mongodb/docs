/**
 * Redirect entries are written as `/docs/...`. A translated site serves the
 * same pages under `/<locale>/docs/...`, so its redirects match with the
 * locale taken off and send the reader to the destination with it put back.
 *
 * This module has NO imports so it is safe to import from jest, the Deno edge
 * runtime and next.config.mjs.
 */

const LOCALE_PREFIX_RE = /^\/[a-z]{2}(?:-[a-z]{2})?(?=\/docs(?:[/.]|$))/;
const DOCS_PATH_RE = /^\/docs(?:[/.?#]|$)/;

/** Splits `/es/docs/atlas/` into `/es` and `/docs/atlas/`. An English path has an empty prefix. */
export function splitLocalePrefix(pathname: string): { localePrefix: string; path: string } {
  const localePrefix = LOCALE_PREFIX_RE.exec(pathname)?.[0] ?? '';
  return { localePrefix, path: pathname.slice(localePrefix.length) };
}

/** Prefixes a `/docs` destination with the locale. Absolute URLs and other paths are returned as they are. */
export function localizeDestination(destination: string, localePrefix: string): string {
  return DOCS_PATH_RE.test(destination) ? `${localePrefix}${destination}` : destination;
}

/** Force redirects for a locale build: sources and `/docs` destinations carry the locale prefix. */
export function localizeRedirects<T extends { source: string; destination: string }>(
  redirects: T[],
  localePrefix: string,
): T[] {
  if (!localePrefix) return redirects;
  return redirects.map((redirect) => ({
    ...redirect,
    source: `${localePrefix}${redirect.source}`,
    destination: localizeDestination(redirect.destination, localePrefix),
  }));
}
