import type { NetlifyAPI } from "@netlify/api";

const SITES_PER_PAGE = 100;
const DOCS_SITE_DIR = "platform/docs-site";

export type NetlifySite = Awaited<ReturnType<NetlifyAPI["listSites"]>>[number];

// A docs site builds the platform/docs-site app, set as its package directory
// (or, on a few sites, its base directory). The API types omit both fields.
export const buildsDocsSite = (site: NetlifySite): boolean => {
  const { base, package_path } = (site.build_settings ?? {}) as {
    base?: string | null;
    package_path?: string | null;
  };
  return [base, package_path].some(
    (dir) => (dir ?? "").replace(/^\/+|\/+$/g, "") === DOCS_SITE_DIR,
  );
};

// listSites returns one page at a time. The account holds several hundred
// sites once translated sites exist, so read every page.
export const listAllSites = async (client: NetlifyAPI) => {
  const allSites: Awaited<ReturnType<NetlifyAPI["listSites"]>> = [];
  for (let page = 1; ; page++) {
    const pageOfSites = await client.listSites({
      filter: "all",
      page,
      per_page: SITES_PER_PAGE,
    });
    allSites.push(...pageOfSites);
    if (pageOfSites.length < SITES_PER_PAGE) {
      return allSites;
    }
  }
};

// Paused in Netlify ("Manually paused by user"; the API sets `disabled`, which
// the API types omit) or builds stopped. Their build hooks do nothing: paused
// sites answer 404, stopped sites answer 200 without building.
export const isInactiveSite = (site: NetlifySite): boolean =>
  (site as { disabled?: boolean | null }).disabled === true ||
  Boolean(site.build_settings?.stop_builds);
