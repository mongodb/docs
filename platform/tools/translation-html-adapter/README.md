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

## Translating through a memory

`translateHtml` does the whole round trip and makes sure each distinct unit is
paid for once:

```ts
import { translateHtml } from 'translation-html-adapter';

const { html, stats } = await translateHtml(page, {
  locale: 'es',
  translate, // (payload, tokensToKeep) => translated values; null for a unit that failed
  memory, // anything with get(key) and set(key, value), e.g. a Map
});
```

- Each unit is looked up in `memory` under `memoryKey(locale, unitText)`. Only
  units that are not there are sent to `translate`, in batches (8,000
  characters or 80 units by default, three batches at a time).
- Pass the same `inFlight` map to pages translated at the same time and a unit
  two pages both need is sent once.
- `translate` reports failure per unit: return `null` for that unit, or leave
  it out, and the rest of the batch is still used. A call that throws or
  returns nothing fails every unit in the batch.
- A translation that is blank, or that lost or changed a markup token, is
  discarded and never stored. Failed units get one more attempt; after that
  the unit keeps its original HTML and is counted in `stats.failedUnits`, and
  the next call sends it again.

The caller owns the memory (where it is kept, when it is saved) and the
translate function (which backend, which glossary).

## Rebuilding

`reconstruct(extracted, translations)` takes one translation per unit, in
order. A unit whose translation is `undefined`, or does not carry each of its
tokens exactly once (`tokensIntact`), keeps its original HTML, so damaged
markup never reaches the page.
