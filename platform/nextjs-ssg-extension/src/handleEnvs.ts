import {
  type Environments,
  isBuildEnvironment,
  type SearchDBName,
  type SnootyDBName,
  FRONTEND_SITE_NAME,
} from './util/databaseConnection/types';
import { ENVS_TO_RUN } from './constants';
import type { ConfigEnvironmentVariables } from './util/configEnvironment';

export const isLocalDevelopment = () => {
  return !!process.env.NETLIFY_LOCAL;
};

/** True when this build targets a locale other than English. `DOCS_LOCALE`
 *  unset, empty, or "en-us" all mean the ordinary English build. */
export const isLocaleBuild = (locale?: string): boolean => !!locale && locale !== 'en-us';

/** Persistence and the onSuccess publish steps run in these environments only,
 *  and never for a locale build: a locale site must not overwrite the English
 *  search manifests, llms.txt or offline bundles for the same docset. */
export const shouldPublishArtifacts = (
  config: Pick<ConfigEnvironmentVariables, 'ENV' | 'DOCS_LOCALE'>,
): boolean => ENVS_TO_RUN.includes(config.ENV ?? '') && !isLocaleBuild(config.DOCS_LOCALE);

/** Determine which environment the build will run in
 * @returns The environment the build will run in: stg, prd, dotcomstg, dotcomprd
 */
export const determineEnvironment = (): Environments => {
  // Should have environment set as an env var in netlify.toml file already. If so, use it
  if (isBuildEnvironment(process.env.ENV)) {
    return process.env.ENV as Environments;
  }
  // If not, try to determine the environment programmatically
  // Check if this was a build triggered by a frontend change or a content repo change
  const siteName = process.env.REPOSITORY_URL?.split('/')?.pop() as string;
  const isFrontendBuild = FRONTEND_SITE_NAME.includes(siteName);
  if (isFrontendBuild || isLocalDevelopment()) {
    return 'stg';
  }
  return 'prd';
};

/** Get the names of the databases associated with given build environment */
export const getDbNames = (
  env: Environments,
): { snootyDb: SnootyDBName; searchDb: SearchDBName } => {
  switch (env) {
    case 'dotcomstg':
      return {
        snootyDb: 'snooty_dotcomstg',
        searchDb: 'search-staging',
      };

    case 'prd':
      return {
        snootyDb: 'snooty_prod',
        searchDb: 'search-test',
      };

    case 'dotcomprd':
      return {
        snootyDb: 'snooty_dotcomprd',
        searchDb: 'search',
      };
    // Default to 'stg' databases
    default:
      return {
        snootyDb: 'snooty_dev',
        searchDb: 'search-test',
      };
  }
};
