export enum PROD_PREPROD_BRANCH_NAMES {
  PREPRD = 'preprd',
  MAIN = 'main',
}

// Translated Netlify sites are named `<english-site-name>-<locale>`, for
// example `voyageai-docs-pt-br`. Keep in sync with AvailableLocaleType in
// platform/docs-site/src/utils/locale.ts (minus en-us).
export const TRANSLATED_SITE_LOCALES = [
  'es',
  'pt-br',
  'zh-cn',
  'ja-jp',
  'ko-kr',
];

export const isTranslatedSite = (siteName: string): boolean =>
  TRANSLATED_SITE_LOCALES.some((locale) => siteName.endsWith(`-${locale}`));
