# @platform/i18n

Platform UI strings and the translator that resolves them: the English source catalog, the translated bundles, and `createTranslator()`. Shared by `docs-site` and `docs-nextjs`.

This covers **platform UI chrome only**: buttons, placeholders, filters, error pages. Documentation body content is translated on a separate path (`platform/tools/translation-mdx-adapter/`), and TOC and navigation labels come from data, not from this catalog.

The package is private and workspace-only. It ships TypeScript source (`main: src/index.ts`), so each Next app lists it in `transpilePackages`, the same way it does for `versioning`.

## Files

| File | Role |
| --- | --- |
| `src/translate.ts` | `createTranslator(locale, bundle, fallback)`: lookup and ICU formatting. No React state, no browser APIs. |
| `src/catalogs.ts` | Registry mapping each locale code to its bundle, plus `FALLBACK_LOCALE`, `getCatalog()` and the `PlatformStringKey` and `CatalogLocale` types. |
| `src/platform-strings.en-us.json` | The source catalog. |
| `src/platform-strings.<locale>.json` | Translated bundles: `es`, `pt-br`, `ko-kr`, `ja-jp`, `zh-cn`. |
| `src/index.ts` | The public surface. Import from `@platform/i18n`, never from a deep path. |

## Using it from an app

The package does not know how an app picks its locale. Each app wraps `createTranslator` with its own locale source:

| App | Wrapper | Locale source |
| --- | --- | --- |
| `docs-site` | `src/internationalization/get-translator.ts` | Fixed at build time (`NEXT_PUBLIC_DOCS_LOCALE`) |
| `docs-nextjs` | `src/internationalization/use-translator.ts` | Resolved at runtime from the URL prefix or the `mdb_docsPrefLocale` cookie |

```ts
import { createTranslator, FALLBACK_LOCALE, getCatalog, type PlatformStringKey } from '@platform/i18n';

const { t, t_rich } = createTranslator<PlatformStringKey>(locale, getCatalog(locale), getCatalog(FALLBACK_LOCALE));
```

`t()` and `t_rich()` only accept keys that exist in the English catalog, so a misspelled key fails type-check. When a key is stored in data, keep it a literal (for example with `as const`) so it stays typed.

### `t` vs `t_rich`

`t(key, values?)` returns a **string**. Use it for plain copy, interpolation and plurals, anywhere a string is required, including `aria-label`, `title` and `alt`.

```tsx
t('search.results_count', { count: 42 }); // "42 RESULTS"
t('nav.back_to', { label: 'Atlas' });     // "Back to Atlas"
```

`t_rich(key, values?)` returns a **ReactNode**. Use it when the message contains `<tag>…</tag>` slots that must render as elements. Each tag name is supplied as a function that receives the enclosed chunks:

```tsx
t_rich('errors.the_page_with_the_url_does_not_exist', {
  fromURL,
  link: (chunks) => <Link to={fromURL}>{chunks}</Link>,
});
```

Keeping the tag inside the message lets translators move the linked phrase within the sentence instead of forcing a fixed word order.

## Lookup and fallback

Resolution order is **active bundle → English fallback bundle → the key itself**. `getCatalog()` also falls back to English for a locale code that has no bundle, so an app can support more locales than this package ships.

Formatting never throws at render time: if a message fails to parse or format, the raw message string is returned instead. A missing key surfaces as the key text in the UI, which makes gaps visible without breaking the page.

Compiled `IntlMessageFormat` instances are cached in a module-level map keyed by `locale + message`, shared across every translator.

## Locales

`catalogs.ts` registers a bundle for every code in `CatalogLocale`. `en-us` is the source catalog and the fallback. A locale that is not translated yet has an empty `{}` bundle and resolves to English.

To add a locale: add its code to `CatalogLocale`, add the bundle JSON file, then import and register it in `catalogs.ts`. The type of `catalogs` fails the build if a locale is missing. Then add the code to each app's own locale list.

## Adding or changing a string

1. Add the key and English text to `src/platform-strings.en-us.json`. Follow the existing naming: an area prefix plus a slug of the text (`actions.copy_page`, `search.results_count`).
2. Use `t()` / `t_rich()` in the component.
3. Commit the catalog change alongside the component change.
4. Translated bundles are produced from the English catalog with the translation service (`platform/tools/translation-service/`), reviewed by a native speaker, and committed. A key missing from a bundle renders in English.

## Keeping it shareable

The package is meant to move out of this repo eventually, so keep it free of app code:

- No `@/` imports, no `window` or `document`, no app context. App-specific locale logic belongs in the app's wrapper.
- `react` is a peer dependency, used only for the `ReactNode` type.
- To publish it, add a build step that emits JS and `.d.ts`, point `main`, `types` and `exports` at the output, and rename the package to the published scope. Apps keep importing `createTranslator` and `getCatalog` from the package root, so they don't change.

## Tests

`tests/` covers the translator, and checks that every bundle only has keys the English catalog has and only valid ICU messages. Run `pnpm --filter @platform/i18n test`.
