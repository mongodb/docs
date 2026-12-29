import type { NetlifyAPI } from "@netlify/api";
import { PROD_PREPROD_BRANCH_NAMES, isTranslatedSite } from "../configs.js";
import {
  buildsDocsSite,
  isInactiveSite,
  listAllSites,
} from "../helpers/sites.mjs";
import { fireBuildHooks } from "../helpers/build-hooks.js";

export const triggerAllSitesDeploys = async ({
  client,
  branchName,
  skipTranslated = false,
}: {
  client: NetlifyAPI;
  branchName: PROD_PREPROD_BRANCH_NAMES;
  skipTranslated?: boolean;
}) => {
  try {

    const HOOK_NAME = branchName === PROD_PREPROD_BRANCH_NAMES.MAIN ? 'PROD' : 'PREPRD';
    // Fetch the list of sites
    const sitesFromNetlify = await listAllSites(client);

    const skippedTranslatedSites: string[] = [];
    const skippedInactiveSites: string[] = [];
    let skippedOtherSitesCount = 0;

    const sites = sitesFromNetlify.reduce((sites: {siteId: string; name: string;}[], site) => {
      if (skipTranslated && site.name && isTranslatedSite(site.name)) {
        skippedTranslatedSites.push(site.name);
        return sites;
      }

      // Only docs sites: the ones that build the platform/docs-site app. This
      // leaves out the other apps and legacy sites in the Netlify account.
      if (!buildsDocsSite(site)) {
        skippedOtherSitesCount++;
        return sites;
      }

      // Skip docs sites that cannot build (see isInactiveSite).
      if (isInactiveSite(site)) {
        if (site.name) skippedInactiveSites.push(site.name);
        return sites;
      }

      const allowedBranches = site.build_settings?.allowed_branches;
      // Only include sites that are either preprd or prod and have an id and name
      if((allowedBranches?.includes(branchName) || branchName ===   'main') && site.id && site.name) {
        sites.push({
          siteId: site.id,
          name: site.name,
        })
      }

      return sites;
    }, []);

    if (skipTranslated) {
      console.log(`Skipped ${skippedTranslatedSites.length} translated sites`);
    }
    console.log(`Skipped ${skippedOtherSitesCount} sites that do not build platform/docs-site`);
    console.log(
      `Skipped ${skippedInactiveSites.length} docs sites that are paused or have builds stopped:`,
      skippedInactiveSites.sort().join(', '),
    );
    console.log(`The total sites that will build for ${branchName} is:`, sites.length);

    if(!sites.length) {
      // End script early if the site's array is empty
      return;
    }

    const failures = await fireBuildHooks({
      client,
      sites,
      branchName,
      title: `DOP_CUSTOM_${HOOK_NAME}_BUILD_HOOK`,
    });
    if (failures.length > 0) {
      throw new Error(
        `Could not trigger a build for ${failures.length} site(s):\n${failures.join("\n")}`,
      );
    }
  } catch (error) {
    // Check for specific Netlify API errors
    if (error instanceof Error && 'status' in error) {
      const status = (error as { status: number }).status;
      if (status === 401 || status === 403) {
        console.error('');
        console.error('⚠️  Possible authentication issue detected.');
        console.error('   This may indicate the NETLIFY_ACCESS_TOKEN has expired or is invalid.');
        console.error('');
        console.error('   To fix, check if the token needs to be regenerated:');
        console.error('   1. Generate a new token: https://app.netlify.com/user/applications');
        console.error('   2. Update the secret: https://github.com/10gen/docs-mongodb-internal/settings/secrets/actions');
        console.error('');
      }
    }
    console.error("Error triggering all site deploys:", error);
    throw error; // Re-throw to fail the GitHub Action
  }
};
