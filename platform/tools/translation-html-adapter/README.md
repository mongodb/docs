# translation-html-adapter

Splits an HTML page into translatable text and rebuilds the page from the
translations. It is the HTML counterpart of
[translation-mdx-adapter](../translation-mdx-adapter): it knows nothing about
where the HTML comes from or which backend translates it.

```ts
import { extract, reconstruct } from 'translation-html-adapter';

const extracted = extract(html, { protectedClasses: ['operation-path'] });
const translations = await translateSomehow(extracted.units.map((unit) => unit.text));
const translated = reconstruct(extracted, translations);
```

## Units

`extract` returns the page as literal markup interleaved with **units**. A unit
is one run of text between block-level elements. Inline markup inside it
(links, `<strong>`, `<code>`, entities it does not know) is replaced by
numbered tokens, so the translator sees a sentence with opaque placeholders:

```
<p id="a">Read the <a href="/x">guide</a> first.</p>
unit text:  Read the T0guideT1 first.
```

(the tokens are private-use characters, built with `unitToken(n)`). Two
sentences that differ only in markup, such as ids, classes or link targets,
give the same unit text, so a caller that caches by unit text translates them
once.

Text that is not prose is not extracted: lone URLs, paths, numbers and
identifiers stay as they are.

## What is never translated

- `script`, `style`, `textarea`, `svg`, `pre`, `code` and `bdi` elements.
- Elements with `translate="no"` or the `notranslate` class.
- Whatever the caller adds with `protectedClasses` and `protectedIds`.

A protected element is kept whole, children included.

## Rebuilding

`reconstruct(extracted, translations)` takes one translation per unit, in
order. A unit whose translation is `undefined`, or does not carry each of its
tokens exactly once (`tokensIntact`), keeps its original HTML, so damaged
markup never reaches the page.
