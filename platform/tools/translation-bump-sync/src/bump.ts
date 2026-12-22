import type { ExtractOptions } from 'translation-html-adapter';

/** What Bump pages must keep in English, on top of the adapter's defaults (code, scripts, `notranslate`). */
export const BUMP_EXTRACT_OPTIONS: ExtractOptions = {
  // Bump renders API identifiers as text: the HTTP verb, path, media type, property names and tag pills.
  protectedClasses: ['operation-verb', 'operation-path', 'content-type', 'property-name', 'tag'],
  // The shared nav and footer b2k injects translate themselves in the browser.
  protectedIds: ['embed-top-body', 'embed-bottom-body'],
};
