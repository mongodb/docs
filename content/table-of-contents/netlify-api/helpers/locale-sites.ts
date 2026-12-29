// Pure decisions for rebuilding translated Netlify sites after a locale sync.
// No I/O and no imports, so jest can load it and the .mts services can share it.

export interface ChangeSet {
  /** Changed files under content-mdx/, relative to it (for example `voyageai/index.mdx`). */
  contentPaths: string[];
  /** True when anything under table-of-contents/ changed. */
  tocChanged: boolean;
}

export interface EnvVar {
  key: string;
  is_secret?: boolean;
  values?: { value?: string; context?: string }[];
}

const CONTENT_PREFIX = 'content-mdx/';
const TOC_PREFIX = 'table-of-contents/';

/**
 * Sorts the files a locale sync committed into page changes and a TOC change.
 * Anything else (translation-manifest.json, for example) does not affect a site.
 */
export const classifyChangedFiles = (files: string[]): ChangeSet => {
  const contentPaths: string[] = [];
  let tocChanged = false;
  for (const raw of files) {
    const file = raw.trim();
    if (file.startsWith(CONTENT_PREFIX)) {
      contentPaths.push(file.slice(CONTENT_PREFIX.length));
    } else if (file.startsWith(TOC_PREFIX)) {
      tocChanged = true;
    }
  }
  return { contentPaths, tocChanged };
};

/**
 * Reads one env var the way a build would: a production value wins, then `all`,
 * then a lone value with no context. A secret or a key with no readable value
 * gives undefined.
 */
export const readEnv = (vars: EnvVar[], key: string): string | undefined => {
  const found = vars.find((v) => v.key === key);
  if (!found || found.is_secret) return undefined;
  const values = found.values ?? [];
  const byContext = (context: string) =>
    values.find((v) => v.context === context)?.value;
  const value =
    byContext('production') ??
    byContext('all') ??
    (values.length === 1 && !values[0].context ? values[0].value : undefined);
  return value || undefined;
};

/**
 * The content paths a site builds: FORCE_REBUILD_PATHS, or DOCS_PROJECT when it
 * is unset (the same default nextjs-ssg-extension's prepare CLI applies).
 */
export const siteSourcePaths = (env: {
  DOCS_PROJECT?: string;
  FORCE_REBUILD_PATHS?: string;
}): string[] => {
  const split = (s?: string) =>
    (s ?? '')
      .split(',')
      .map((p) => p.trim())
      .filter(Boolean);
  const forced = split(env.FORCE_REBUILD_PATHS);
  return forced.length > 0 ? forced : split(env.DOCS_PROJECT);
};

/**
 * A site rebuilds when the translated TOC changed (every site embeds it) or a
 * changed file equals one of its paths or sits below one, matched on a segment
 * boundary as resolvePathsToBuild does: `manual` covers `manual/v8.0/x.mdx`,
 * `manual/v8.0` does not cover `manual/v8.0.1/x.mdx`.
 */
export const siteNeedsRebuild = (
  change: ChangeSet,
  sitePaths: string[],
): boolean =>
  change.tocChanged ||
  change.contentPaths.some((file) =>
    sitePaths.some((p) => file === p || file.startsWith(`${p}/`)),
  );
