import { describe, expect, it } from 'vitest';
import { fragmentPaths, sourceHash } from './crawl.js';

describe('crawl', () => {
  it('finds lazy fragments in page order, once each', () => {
    const html =
      '<turbo-frame id="a" src="/docs/api/doc/x/op-a?cache_key=k&amp;partial=true" loading="lazy"></turbo-frame>' +
      '<turbo-frame id="b" src="/docs/api/doc/x/op-b?cache_key=k&amp;partial=true"></turbo-frame>' +
      '<turbo-frame id="a2" src="/docs/api/doc/x/op-a?cache_key=k&amp;partial=true"></turbo-frame>' +
      '<turbo-frame id="c" src="/elsewhere/x"></turbo-frame><turbo-frame id="d"></turbo-frame>';
    expect(fragmentPaths(html)).toEqual([
      '/docs/api/doc/x/op-a?cache_key=k&partial=true',
      '/docs/api/doc/x/op-b?cache_key=k&partial=true',
    ]);
  });

  it('ignores the cache_key when hashing, but not the content', () => {
    const page = (key: string, text: string) =>
      `<turbo-frame src="/a?cache_key=${key}&amp;partial=true"></turbo-frame><p>${text}</p>`;
    expect(sourceHash(page('abc123', 'One'))).toBe(sourceHash(page('def456', 'One')));
    expect(sourceHash(page('abc123', 'One'))).not.toBe(sourceHash(page('abc123', 'Two')));
  });
});
