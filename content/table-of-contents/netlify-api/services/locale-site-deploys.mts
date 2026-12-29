import type { NetlifyAPI } from "@netlify/api";
import { PROD_PREPROD_BRANCH_NAMES } from "../configs.js";
import {
  buildsDocsSite,
  isInactiveSite,
  listAllSites,
} from "../helpers/sites.mjs";
import { fireBuildHooks } from "../helpers/build-hooks.js";
import {
  classifyChangedFiles,
  readEnv,
  siteNeedsRebuild,
  siteSourcePaths,
  type EnvVar,
} from "../helpers/locale-sites.js";

/**
 * Rebuilds the translated sites of one locale that a locale sync changed: every
 * site of the locale when the TOC changed, otherwise those whose pages changed.
 * A site is a match on its own env vars (DOCS_LOCALE, then FORCE_REBUILD_PATHS
 * or DOCS_PROJECT), not on its name; the name only narrows what is looked up.
 */
export const triggerLocaleSiteDeploys = async ({
  client,
  locale,
  changedFiles,
  dryRun = false,
}: {
  client: NetlifyAPI;
  locale: string;
  changedFiles: string[];
  dryRun?: boolean;
}) => {
  const change = classifyChangedFiles(changedFiles);
  if (change.contentPaths.length === 0 && !change.tocChanged) {
    console.log("No page or table of contents changes; no sites to rebuild.");
    return;
  }
  console.log(
    `Locale ${locale}: ${change.contentPaths.length} changed page files, TOC changed: ${change.tocChanged}`,
  );

  const sitesFromNetlify = await listAllSites(client);
  const matches: { siteId: string; name: string }[] = [];
  const unchecked: string[] = [];

  for (const site of sitesFromNetlify) {
    const name = site.name;
    if (!site.id || !name || !name.endsWith(`-${locale}`) || !buildsDocsSite(site)) {
      continue;
    }
    if (isInactiveSite(site)) {
      console.log(`skip ${name}: paused or builds stopped`);
      continue;
    }

    let vars: EnvVar[];
    try {
      vars = (await client.getSiteEnvVars({ site_id: site.id })) as EnvVar[];
    } catch (error) {
      const reason = (error as Error).message;
      console.warn(`skip ${name}: could not read env vars (${reason})`);
      unchecked.push(`${name}: ${reason}`);
      continue;
    }

    const siteLocale = readEnv(vars, "DOCS_LOCALE");
    if (siteLocale !== locale) {
      console.log(`skip ${name}: DOCS_LOCALE is ${siteLocale ?? "not readable"}, not ${locale}`);
      continue;
    }

    const paths = siteSourcePaths({
      DOCS_PROJECT: readEnv(vars, "DOCS_PROJECT"),
      FORCE_REBUILD_PATHS: readEnv(vars, "FORCE_REBUILD_PATHS"),
    });
    if (!siteNeedsRebuild(change, paths)) {
      console.log(`skip ${name}: nothing changed under ${paths.join(", ") || "(no paths)"}`);
      continue;
    }

    console.log(`rebuild ${name}: ${change.tocChanged ? "TOC changed" : `pages changed under ${paths.join(", ")}`}`);
    matches.push({ siteId: site.id, name });
  }

  console.log(`Sites to rebuild for ${locale}: ${matches.length}`);
  let failures: string[] = [];
  if (matches.length === 0) {
    console.warn(`No ${locale} site matched the changes; nothing was triggered.`);
  } else if (dryRun) {
    console.log("Dry run: no builds triggered.");
  } else {
    failures = await fireBuildHooks({
      client,
      sites: matches,
      branchName: PROD_PREPROD_BRANCH_NAMES.MAIN,
      title: `DOP_CUSTOM_LOCALE_${locale.toUpperCase()}_BUILD_HOOK`,
    });
  }

  // A site whose env vars could not be read was never checked, and one whose
  // hook failed was not built, so both may be stale. The other sites are done by
  // now; fail the run so they are not missed.
  const problems: string[] = [];
  if (unchecked.length > 0) {
    problems.push(
      `Could not read the env vars of ${unchecked.length} ${locale} site(s), so they were not checked and may need a manual deploy:\n${unchecked.join("\n")}`,
    );
  }
  if (failures.length > 0) {
    problems.push(
      `Could not trigger a build for ${failures.length} ${locale} site(s); run Trigger deploy for them in Netlify:\n${failures.join("\n")}`,
    );
  }
  if (problems.length > 0) {
    throw new Error(problems.join("\n\n"));
  }
};
