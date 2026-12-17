import { describe, expect, it } from 'vitest';
import { extract, reconstruct, tokensIntact, unitToken } from './html.js';

const T = unitToken;
const same = (html: string) => {
  const extracted = extract(html);
  return reconstruct(
    extracted,
    extracted.units.map(() => undefined),
  );
};

describe('extract', () => {
  it('round-trips a page byte for byte when nothing is translated', () => {
    const html =
      '<!DOCTYPE html><html><head><title>Docs</title><script>if (a < b) { x("</div>") }</script></head>' +
      '<body><!-- note --><div class="a">\n  <p>Hello <b>big</b> world &amp; more&copy;</p>\n<pre>keep   this</pre></div></body></html>';
    expect(same(html)).toBe(html);
  });

  it('makes one unit per block, with inline markup as tokens', () => {
    const { units } = extract('<div><p>Read the <a href="/x">guide</a> first.</p><p>Second.</p></div>');
    expect(units.map((u) => u.text)).toEqual([`Read the ${T(0)}guide${T(1)} first.`, 'Second.']);
    expect(units[0]!.tokens).toEqual(['<a href="/x">', '</a>']);
  });

  it('gives the same unit text to sentences that differ only in markup', () => {
    const a = extract('<p id="one">Returns the <span class="x" id="a1">cluster</span>.</p>').units[0]!;
    const b = extract('<li><div>Returns the <span class="y" id="b2">cluster</span>.</div></li>').units[0]!;
    expect(a.text).toBe(b.text);
  });

  it('keeps markup and whitespace at the edges of a block out of the unit', () => {
    const { units } = extract('<td>\n  <span class="label">Required</span>\n</td>');
    expect(units.map((u) => u.text)).toEqual(['Required']);
    expect(units[0]!.tokens).toEqual([]);
  });

  it('never extracts code, scripts or elements marked as not translatable', () => {
    const { units } = extract(
      '<p>Set <code>pretty</code> to true.</p><pre>curl --help</pre>' +
        '<div class="note notranslate">Keep this</div><p translate="no">And this</p>' +
        '<script>var s = "words here";</script>',
    );
    expect(units.map((u) => u.text)).toEqual([`Set ${T(0)} to true.`]);
    expect(units[0]!.tokens).toEqual(['<code>pretty</code>']);
  });

  it('leaves the classes and ids the caller protects untranslated, children included', () => {
    const html =
      '<span class="verb big">GET</span><div class="property-name">groupId name</div>' +
      '<div id="site-nav"><p>Nav text</p></div><p class="verbose">Plain text.</p>';
    expect(extract(html).units).toHaveLength(4);
    const { units } = extract(html, { protectedClasses: ['verb', 'property-name'], protectedIds: ['site-nav'] });
    expect(units.map((u) => u.text)).toEqual(['Plain text.']);
  });

  it('does not treat a lone URL, path or number as prose', () => {
    const { units } = extract('<div>/docs/api/doc/get_search_config</div><div>200</div><div>application/json</div>');
    expect(units).toEqual([]);
    expect(extract('<div>Example:</div><div>Deprecated.</div>').units.map((u) => u.text)).toEqual([
      'Example:',
      'Deprecated.',
    ]);
  });

  it('decodes entities for the translator and collapses whitespace', () => {
    const { units } = extract('<p>Use &quot;a&quot; &amp;\n   b&nbsp;c &lt; d &#39;e&#x27; &copy;</p>');
    expect(units[0]!.text).toBe(`Use "a" & b\u00A0c < d 'e' ${T(0)}`);
    expect(units[0]!.tokens).toEqual(['&copy;']);
  });
});

describe('reconstruct', () => {
  it('puts translations back inside the original markup, escaped', () => {
    const extracted = extract('<p class="k">Read the <a href="/x">guide</a> first.</p>');
    const html = reconstruct(extracted, [`Lea primero la ${T(0)}guía <1 & 2>${T(1)}.`]);
    expect(html).toBe('<p class="k">Lea primero la <a href="/x">guía &lt;1 &amp; 2&gt;</a>.</p>');
  });

  it('keeps the English unit when a token is missing, repeated or invented', () => {
    const html = '<p>Read the <a href="/x">guide</a> first.</p>';
    const extracted = extract(html);
    for (const bad of [`Lea la guía${T(1)}.`, `${T(0)}${T(0)}guía${T(1)}`, `${T(0)}guía${T(1)}${T(2)}`]) {
      expect(tokensIntact(extracted.units[0]!, bad)).toBe(false);
      expect(reconstruct(extracted, [bad])).toBe(html);
    }
  });

  describe('token order', () => {
    const unitOf = (html: string) => extract(html).units[0]!;

    it('rejects a close tag placed before its open tag', () => {
      const unit = unitOf('<p>See the <a href="/x">docs</a>.</p>');
      expect(tokensIntact(unit, `Ver ${T(1)}el doc${T(0)}.`)).toBe(false);
    });

    it('rejects tags that cross', () => {
      const unit = unitOf('<p>Use <b>bold <i>both</i></b> here</p>');
      expect(tokensIntact(unit, `Usa ${T(1)}negrita ${T(0)}ambas${T(2)}${T(3)}`)).toBe(false);
      expect(tokensIntact(unit, `Usa ${T(0)}negrita ${T(1)}ambas${T(3)}${T(2)}`)).toBe(false);
    });

    it('keeps the original HTML when the translated order would break nesting', () => {
      const html = '<p>See the <a href="/x">docs</a>.</p>';
      expect(reconstruct(extract(html), [`Ver ${T(1)}el doc${T(0)}.`])).toBe(html);
    });

    it('accepts reordered sibling pairs and moved pairs', () => {
      const unit = unitOf('<p>Click <a href="/a">one</a> or <a href="/b">two</a> now</p>');
      expect(tokensIntact(unit, `Haz clic ${T(2)}dos${T(3)} o ${T(0)}uno${T(1)} ya`)).toBe(true);
    });

    it('lets void tags, entities and protected elements move freely', () => {
      const unit = unitOf('<p>Run <code>ls</code> then<br>stop&copy; now</p>');
      expect(unit.tokens).toHaveLength(3);
      expect(tokensIntact(unit, `${T(2)} Ahora ${T(1)} ejecuta ${T(0)}`)).toBe(true);
    });

    it('does not reject a unit whose source markup is already unbalanced', () => {
      const unit = unitOf('<p>Hello <span>one</p><div>two</span> three</div>');
      const order = unit.tokens.map((_, n) => T(n)).join('x');
      expect(tokensIntact(unit, order)).toBe(true);
    });
  });
});
