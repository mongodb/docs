/**
 * Changes a translated page needs besides its text: the language attribute,
 * links that must stay inside the translated site, and layout overrides.
 * Ported from b2k (src/translation/adapters/html), which did this per request.
 */
import { attr, tokenize } from 'translation-html-adapter';

export interface Locale {
  /** URL prefix and store folder, e.g. `pt-br`. */
  param: string;
  /** Value for `<html lang>`, e.g. `pt-BR`. */
  htmlLang: string;
}

/** Only Bump pages are served translated. */
export const TRANSLATED_PATH_PREFIXES = ['/docs/api'];

const FILE_EXTENSION = /\.(?:json|ya?ml|png|jpe?g|gif|svg|webp|ico|pdf|zip|gz|css|js|map|txt|xml|md)$/i;
const SAME_SITE_ORIGIN = /^https?:\/\/(?:[^/?#@]*\.)?mongodb\.(?:com|localhost)(?::\d+)?(?=[/?#]|$)/i;

/** `/docs/api/x` becomes `/es/docs/api/x`; anything else is returned unchanged. */
export function localizeUrl(value: string, locale: string, prefixes = TRANSLATED_PATH_PREFIXES): string {
  const origin = SAME_SITE_ORIGIN.exec(value)?.[0] ?? '';
  const target = value.slice(origin.length);
  if (!target.startsWith('/') || target.startsWith('//')) return value;
  const pathname = target.split(/[?#]/)[0]!;
  if (!prefixes.some((p) => pathname === p || pathname.startsWith(`${p}/`)) || FILE_EXTENSION.test(pathname)) {
    return value;
  }
  return `${origin}/${locale}${target}`;
}

const URL_ATTRIBUTE: Record<string, string> = {
  a: 'href',
  'turbo-frame': 'src',
};

const LAYOUT_FIXES = [
  // Bump's "Ask AI" trigger: a longer translated label overflows into the caret.
  'ask-ai .dropdown-title [data-dropdown-target="current"]{min-width:max-content;white-space:nowrap}',
  'ask-ai .dropdown-title{width:max-content}',
];
const LAYOUT_FIXES_ID = 'b2k-translated-layout-fixes';

export function applyFixups(html: string, locale: Locale): string {
  const out = tokenize(html)
    .map((node) => {
      if (node.kind !== 'tag' || node.closing) return node.raw;
      if (node.name === 'html') {
        return attr(node.attrs, 'lang') === undefined
          ? `<html lang="${locale.htmlLang}"${node.attrs}>`
          : node.raw.replace(/(\slang\s*=\s*)("[^"]*"|'[^']*')/i, `$1"${locale.htmlLang}"`);
      }
      const name = URL_ATTRIBUTE[node.name];
      if (name === undefined) return node.raw;
      // sl_opaque marks URLs that must stay as authored; downloads are files.
      if (/(?<![\w-])sl_opaque(?![\w-])/.test(attr(node.attrs, 'class') ?? '')) return node.raw;
      if (node.name === 'a' && /\sdownload(?:\s|=|\/|$)/i.test(node.attrs)) return node.raw;
      return node.raw.replace(
        new RegExp(`(\\s${name}\\s*=\\s*)(["'])([^"']*)\\2`, 'i'),
        (whole, lead: string, quote: string, value: string) => {
          const localized = localizeUrl(value, locale.param);
          return localized === value ? whole : `${lead}${quote}${localized}${quote}`;
        },
      );
    })
    .join('');
  if (out.includes(`id="${LAYOUT_FIXES_ID}"`)) return out;
  return out.replace(/<\/head\s*>/i, () => `<style id="${LAYOUT_FIXES_ID}">${LAYOUT_FIXES.join('')}</style></head>`);
}
