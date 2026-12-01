import { DOTCOM_BASE_URL } from '@/constants';
import type { TextNode } from '@/types/ast';
import { getSiteTitle } from '@/utils/get-site-title';
import { getPlaintext } from '@/utils/get-plaintext';
import { getNestedValue } from '@/utils/get-nested-value';
import type { Docset, RemoteMetadata } from '@/types/data';
import { toLowercaseCanonicalUrl } from '@/redirects/case-canonical';
import { normalizePath } from './normalize-path';
import { parseBooleanEnv } from './parse-boolean-env';
import { generateVersionedPrefix } from './generate-versioned-prefix';
import type { MDXFrontmatter } from '@/types/ast';
import { stripFileExtension } from './strip-file-extension';

const DEFAULT_TWITTER_SITE = '@mongodb';
const metaUrl = `https://www.mongodb.com/docs/assets/meta_generic.png`;

export const getPageMetadata = ({
  frontmatter,
  snootyMetadata,
  docset,
}: {
  frontmatter: MDXFrontmatter;
  snootyMetadata: RemoteMetadata;
  docset: Docset;
}) => {
  const { fileId = '', template = 'document' } = frontmatter;
  const slug = stripFileExtension(fileId);
  const lookup = slug === '/' ? 'index' : slug;
  const pageTitle = getPlaintext(getNestedValue(['slugToTitle', lookup], snootyMetadata) as TextNode[]);

  const siteTitle = getSiteTitle(snootyMetadata);
  const showDocsLandingTitle = snootyMetadata.project === 'landing' && template === 'landing' && slug === '/';

  const title =
    !siteTitle && !pageTitle
      ? 'MongoDB Documentation'
      : showDocsLandingTitle
      ? 'MongoDB Documentation - Homepage'
      : `${pageTitle ? `${pageTitle} - ` : ''}${siteTitle} - MongoDB Docs`;

  const { description, robots, keywords, canonical: metaCanonical, twitter = {} } = frontmatter;

  // Retrieves the canonical URL based on certain situations
  // i.e. eol'd, non-eol'd, snooty.toml or ..metadata:: directive (highest priority)
  const canonical = getCanonicalUrl({ metadata: snootyMetadata, metaCanonical, docset, slug });
  const noIndexing = docset.versions.find((v) => v.versionName === snootyMetadata.branch)?.noIndexing ?? false;
  const nosnippet = !!robots?.includes('nosnippet');
  // DB_ENV is a UI-managed variable that is not scoped per deploy context, so
  // branch deploys and previews inherit 'dotcomprd'. NEXT_PUBLIC_ALLOW_INDEXING
  // is set only in netlify.toml's production context, so every other context
  // fails closed. A locale site is cloned from English and shares that production
  // context, so the build locale has to gate indexing too.
  //
  // Read the raw value rather than getBuildLocale(): that helper falls back to
  // 'en-us' for anything it does not recognise, so a locale the config accepts
  // but the app's locale list does not would be indexed. Unset, empty and 'en-us'
  // mean the English build, the same rule next.config.mjs uses for the prefix.
  const buildLocale = process.env.NEXT_PUBLIC_DOCS_LOCALE;
  const isProduction =
    process.env.DB_ENV === 'dotcomprd' &&
    parseBooleanEnv(process.env.NEXT_PUBLIC_ALLOW_INDEXING) &&
    (!buildLocale || buildLocale === 'en-us');
  const noindex = !isProduction || noIndexing || !!robots?.includes('noindex');

  const metadata = {
    metadataBase: new URL(DOTCOM_BASE_URL),
    title,
    alternates: {
      canonical,
      // Note: languages are handled separately with custom className via getLocaleLinks
    },
    twitter: {
      card: 'summary_large_image',
      site: twitter.site ?? DEFAULT_TWITTER_SITE,
      title: twitter.title ?? title,
      image: twitter.image ?? metaUrl,
      imageAlt: twitter['image-alt'] ?? 'MongoDB logo featuring a green leaf on a dark green background.',
    },
    openGraph: {
      title,
      description,
      url: canonical,
      images: [
        {
          url: metaUrl,
          alt: 'MongoDB logo featuring a green leaf on a dark green background.',
        },
      ],
      type: 'website',
    },
    description,
    keywords,
    canonical,
    robots: {
      index: !noindex,
      nosnippet,
    },
  };

  return metadata;
};

const getCanonicalUrl = ({
  metadata,
  metaCanonical,
  docset,
  slug,
}: {
  metadata: RemoteMetadata;
  metaCanonical?: string;
  docset: Docset;
  slug: string;
}) => {
  // Check to see if the canonical is provided from the meta directive
  if (metaCanonical) {
    // a canonical from a directive is highest ranked
    return metaCanonical;
  }

  // metadata.branch is the parser's --branch, which is the versionName.
  // Unversioned docsets publish at the prefix with no version segment: their
  // single versionName ("main") is an internal stub, not a URL segment. Same
  // rule the sitemap route applies in docs-nextjs/src/app/api/sitemap.
  const versionName =
    docset.versions.length > 1
      ? (docset.versions.find((version) => version.versionName === metadata.branch)?.versionName ??
        metadata.branch)
      : undefined;
  const pathPrefix = generateVersionedPrefix(docset.prefix, versionName);

  // Strip a trailing "index" path segment (or root "/") so the canonical points
  // to the clean URL (e.g. /docs/ instead of /docs/index/). Only matches "index"
  // at the end of the path, leaving slugs like "index-management" untouched.
  const cleanSlug = slug === '/' ? '' : slug.replace(/(^|\/)index$/, '');

  // Use default logic assuming there is no canonical provided from the meta
  // directive.
  let canonical = `${DOTCOM_BASE_URL}${normalizePath(`${pathPrefix}/${cleanSlug}`)}`;

  // else we check for EOL
  if (metadata.eol && metadata.canonical) {
    // if a canonical is provided by the writers, use it verbatim
    canonical = metadata.canonical;
  }

  // Canonicals always advertise the lowercase URL, including for pages whose
  // source filename is mixed-case (e.g. changeStreams.txt). Trailing slash
  // matches every other HTML page, including dotted slugs.
  return toLowercaseCanonicalUrl(canonical);
};
