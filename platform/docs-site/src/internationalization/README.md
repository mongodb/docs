# Platform string translation

Resolves a stable key to a translated message for the locale this site was
built for, and formats it with ICU MessageFormat.

This layer covers **platform UI chrome only**: buttons, placeholders, modals,
error pages. Documentation body content is translated on a separate path (see
`platform/tools/translation-mdx-adapter/`), and TOC/navigation labels come from
data rather than from this catalog.

Some design-system components ship their own English text (for example the
callout heading). Pass translated text through the component's label props
instead of relying on the default.

The translator, the catalogs and the bundles live in the shared `@platform/i18n` package (`platform/packages/i18n/`). Its README covers `t` vs `t_rich`, lookup and fallback, and how to add a string. This folder holds only the `docs-site` side.

## Files

| File | Role |
| --- | --- |
| `get-translator.ts` | `getTranslator()`: the translator for the build locale. A plain function, callable from server and client code. |

## Usage

`getTranslator()` is a plain function, not a hook. The locale is fixed at build time, so it can be called in client components, server components and ordinary functions.

```tsx
'use client';
import { getTranslator } from '@/internationalization/get-translator';

function CopyButton() {
  const { t } = getTranslator();
  return <Button aria-label={t('actions.copy_page')}>{t('actions.copy_page')}</Button>;
}
```

A server component calls it the same way:

```tsx
import { getTranslator } from '@/internationalization/get-translator';

export default function Heading() {
  const { t } = getTranslator();
  return <h1>{t('errors.something_went_wrong')}</h1>;
}
```

The keys in these examples are illustrative.

`t()` and `t_rich()` only accept keys that exist in the English catalog, so a misspelled key fails type-check. See the package README for `t` vs `t_rich`, and for adding a string.

## Locale selection

The locale is fixed at build time by the `DOCS_LOCALE` environment variable, for
example `es`. Set it per site; `next.config.mjs` validates it and maps it to
`NEXT_PUBLIC_DOCS_LOCALE`, which the app reads. When it is unset or `en-us`, the
build is `en-us`; an unsupported value fails the build.

The URL prefix and the `mdb_docsPrefLocale` cookie are deliberately ignored.
Smartling still serves translated pages of the English build at locale-prefixed
URLs, and platform strings on those builds must stay English.

## Design system (VIA) built-in strings

`@via-ds/components` ships English defaults for its own labels. Each one below is
overridden through a prop so it follows the build locale (checked against 0.15.0).

Not every default is a `*Label` prop (`headingText`, `aria-label` and the `Table`
`messages` object are not). VIA tags every English default with `@default '` in
its `.d.ts` files, so search `node_modules/@via-ds/components/dist` for that. When
VIA adds a component or a default that docs-site uses, add a row.

| English default                                                           | Keys                                          | Where                                  | Prop                                                                                                                      | Seen by                  |
| ------------------------------------------------------------------------- | --------------------------------------------- | -------------------------------------- | ------------------------------------------------------------------------------------------------------------------------- | ------------------------ |
| Note, Tip, Important, Warning, Example                                    | `admonition.*`                                | `Admonition` (`Callout`)               | `headingText`                                                                                                             | Everyone                 |
| Copied!                                                                   | `code.copied`                                 | `Code` (`CopyButton`)                  | `copiedLabel`                                                                                                             | Everyone                 |
| Close dialog                                                              | `dialog.close`                                | `Lightbox`, `DownloadModal` (`Dialog`) | `closeButtonLabel`                                                                                                        | Screen readers           |
| Notifications, Close                                                      | `toast.notifications`, `toast.close`          | `ViaProviderWrapper` (`Toaster`)       | `aria-label`, `closeButtonLabel`                                                                                          | Screen readers           |
| Clear search                                                              | `search.clear`                                | `SearchInput` (`SearchField`)          | `clearButtonAriaLabel`                                                                                                    | Screen readers           |
| Loading                                                                   | `actions.loading`                             | `DownloadModal` (`Button`)             | `pendingLabel`                                                                                                            | Screen readers           |
| Breadcrumbs, Show all breadcrumbs                                         | `nav.breadcrumbs`, `nav.show_all_breadcrumbs` | `BreadcrumbContainer` (`Breadcrumbs`)  | `aria-label`, `overflowAriaLabel`                                                                                         | Screen readers           |
| No results, Show suggestions, Remove, N items selected, No items selected | `combobox.*`                                  | `OpenAPIChangelog` (`Combobox`)        | `emptyLabel`, `menuTriggerAriaLabel`, `chipRemoveButtonAriaLabel`, `formatSelectionCount`, `multipleSelectionPlaceholder` | Everyone, screen readers |

Not overridden:

- `Select` has `emptyLabel`, `loadingLabel` and `optionalLabel`. None is
  overridden: no `Select` here sets `isOptional` or `isLoading`, and none is
  expected to render with no options. Add them if that changes.
- `Table` takes a `messages` object. `DownloadModal` uses selectable rows, so its
  "Row selection", "Select all rows" and "Select row {rowId}" defaults are still
  English for screen readers. The MDX `Table` has no selection, expand or sort.
- `Combobox` has `loadingLabel` and `optionalLabel`. Neither is overridden: the
  comboboxes in `OpenAPIChangelog` set neither `isLoading` nor `isOptional`.
- VIA components docs-site does not import yet (for example `Drawer`, `SidePanel`
  and `Pagination`) have English defaults too. Check them when one is first used.
- `UnifiedSidenav` (`AccordionNav`, `DoublePannedNav`) still uses LeafyGreen.
- `@mdb/consistent-nav` (header and footer) localizes itself from the `locale` it
  is given. `mongodb-chatbot-ui` has hard-coded English strings with no override.

## Tests

`src/tests/internationalization/` and `src/tests/utils/build-locale.test.ts`. The translator and bundle tests are in `platform/packages/i18n/tests/`.
