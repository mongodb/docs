import { describe, expect, it } from 'vitest';
import { applyFixups, localizeUrl } from './fixups.js';

const es = { param: 'es', htmlLang: 'es' };

describe('fixups', () => {
  it('localizes only translated paths', () => {
    expect(localizeUrl('/docs/api/doc/x#a', 'es')).toBe('/es/docs/api/doc/x#a');
    expect(localizeUrl('https://www.mongodb.com/docs/api/doc/x', 'es')).toBe(
      'https://www.mongodb.com/es/docs/api/doc/x',
    );
    expect(localizeUrl('/docs/atlas/', 'es')).toBe('/docs/atlas/');
    expect(localizeUrl('/docs/api/doc/x.json', 'es')).toBe('/docs/api/doc/x.json');
    expect(localizeUrl('https://example.com/docs/api/x', 'es')).toBe('https://example.com/docs/api/x');
  });

  it('sets the language and points links and lazy fragments at the locale', () => {
    const out = applyFixups(
      '<html><head></head><body><a href="/docs/api/doc/x">x</a>' +
        '<turbo-frame src="/docs/api/doc/x/op?cache_key=1&amp;partial=true"></turbo-frame></body></html>',
      es,
    );
    expect(out).toContain('<html lang="es">');
    expect(out).toContain('href="/es/docs/api/doc/x"');
    expect(out).toContain('src="/es/docs/api/doc/x/op?cache_key=1&amp;partial=true"');
  });

  it('leaves sl_opaque links and downloads alone, and is safe to apply twice', () => {
    const html =
      '<html lang="en"><head></head><a class="sl_opaque" href="/docs/api/a">a</a><a download href="/docs/api/b">b</a><a href="/docs/api/c">c</a></html>';
    const once = applyFixups(html, es);
    expect(once).toContain('<html lang="es">');
    expect(once).toContain('href="/docs/api/a"');
    expect(once).toContain('href="/docs/api/b"');
    expect(once).toContain('href="/es/docs/api/c"');
    expect(applyFixups(once, es)).toBe(once);
  });
});
