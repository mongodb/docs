import { NetlifyAPI } from "@netlify/api";
import { tableOfContentApiOptions } from "./helpers/argv.js";
import * as dotenv from "dotenv";
import { triggerBranchDeploy } from "./services/branch-deploy.mjs";
import { triggerAllSitesDeploys } from "./services/all-site-deploys.mjs";
import { triggerLocaleSiteDeploys } from "./services/locale-site-deploys.mjs";
import { PROD_PREPROD_BRANCH_NAMES } from "./configs.js";
import { readFileSync } from "node:fs";

dotenv.config();

const client = new NetlifyAPI(process.env.NETLIFY_ACCESS_TOKEN);
const siteId = "d08bd0f0-b557-41b8-b3a6-1d033e9bcb6f"; // The ID for MongoDB VSCode Site



(async () => {
  const { branch, allPredprod, allProd, skipTranslated, locale, changedFiles, dryRun } =
    await tableOfContentApiOptions;

  console.log(
    `
    Running this command with the following options:
      - Branch: ${branch}
      - Running all preprod sites: ${allPredprod}
      - Running all prod sites: ${allProd}
      - Skipping translated sites: ${skipTranslated}
    `
  );

  // both all-prod and all-preprod can't be true, if so error out with a message
  if(allPredprod && allProd) { 
    console.warn(
      `Ending script before running, both all preprod and prod flags were set to true. Only one can be set to true per session.`
    )
    return; 
  }

  if (locale) {
    if (allPredprod || allProd) {
      console.warn('Ending script before running, --locale cannot be combined with --all-prod or --all-predprod.');
      return;
    }
    if (!changedFiles) {
      throw new Error('--locale needs --changed-files');
    }
    console.log(`Running a locale deploy for ${locale}`);
    await triggerLocaleSiteDeploys({
      client,
      locale,
      changedFiles: readFileSync(changedFiles, 'utf8').split('\n').filter(Boolean),
      dryRun,
    });
    return;
  }

  // if all-prod is true trigger the build all workflow for prod sites
  if(allPredprod) {
    console.log('Running a build all preprod deploy');
    await triggerAllSitesDeploys({ client, branchName: PROD_PREPROD_BRANCH_NAMES.PREPRD, skipTranslated });

  } else if(allProd) {
    console.log('Running a build all prod deploy');
    await triggerAllSitesDeploys({ client, branchName: PROD_PREPROD_BRANCH_NAMES.MAIN, skipTranslated });
    
  } else {
    console.log('Running a branch deploy');
    await triggerBranchDeploy({
      siteId,
      branch,
      client
    });
  }

  
})().catch((_error) => {
  console.error(_error instanceof Error ? _error.message : _error);
  console.error('');
  console.error('======================================');
  console.error('  ❌ DEPLOY FAILED');
  console.error('======================================');
  console.error('');
  console.error('See error details above. If this is an authentication');
  console.error('issue (401/403), the token may need to be regenerated.');
  console.error('');
  process.exit(1);
});
