import { createHash } from 'node:crypto';
import { attr, tokenize } from 'translation-html-adapter';
import { TRANSLATED_PATH_PREFIXES } from './fixups.js';

/**
 * Fetches the English HTML. The same URL returns the bare fragment or the
 * full page depending on `Accept`, so the header is always set explicitly.
 */
export async function fetchEnglish(origin: string, pathAndQuery: string, partial: boolean): Promise<string> {
  const res = await fetch(new URL(pathAndQuery, origin), {
    headers: {
      accept: partial ? '*/*' : 'text/html,application/xhtml+xml',
      'user-agent': 'Mozilla/5.0 (translation-bump-sync)',
    },
  });
  if (!res.ok) throw new Error(`${res.status} fetching ${pathAndQuery}`);
  return res.text();
}

/** Path and query of every lazy fragment (`<turbo-frame src>`) a page loads, in page order. */
export function fragmentPaths(html: string): string[] {
  const found = new Set<string>();
  for (const node of tokenize(html)) {
    if (node.kind !== 'tag' || node.closing || node.name !== 'turbo-frame') continue;
    const src = attr(node.attrs, 'src')?.replace(/&amp;/g, '&');
    if (!src) continue;
    let url: URL;
    try {
      url = new URL(src, 'https://www.mongodb.com');
    } catch {
      continue;
    }
    if (TRANSLATED_PATH_PREFIXES.some((p) => url.pathname.startsWith(`${p}/`))) {
      found.add(url.pathname + url.search);
    }
  }
  return [...found];
}

/**
 * Hash of the English HTML, ignoring Bump's `cache_key`: it changes on every
 * publish and would otherwise make every page that links a fragment look new.
 */
export function sourceHash(html: string): string {
  return createHash('sha256')
    .update(html.replace(/cache_key=[A-Za-z0-9]+/g, 'cache_key='))
    .digest('hex');
}
