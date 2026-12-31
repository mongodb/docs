/**
 * Matches redirects when the requested page does not exist (MDX fetch returns
 * null). Since this only executes on would-be 404s, all non-force redirects are
 * checked here — replicating Netlify's default force=false behavior.
 */
import { compileRedirects, findMatchingRedirect } from './redirect-utils';
import { localizeDestination, splitLocalePrefix } from './locale-path';
import { allRedirects } from './all-redirects';

const softRedirects = compileRedirects(allRedirects.filter((r) => r.force !== true));

/**
 * Given a URL path (with leading /docs prefix, or /<locale>/docs on a
 * translated site), find a matching redirect. Only called when no page exists
 * at the path, so all non-force redirects apply.
 */
export function findSoftRedirect(urlPath: string): { destination: string; statusCode: number } | null {
  const { localePrefix, path } = splitLocalePrefix(urlPath);
  const normalizedPath = path.endsWith('/') ? path : `${path}/`;
  const found = findMatchingRedirect(normalizedPath, softRedirects);
  return found && { ...found, destination: localizeDestination(found.destination, localePrefix) };
}
