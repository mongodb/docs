import { localizePath } from './locale';

const SITE_SEARCH_PATH = '/docs/site-search/';

export const getSiteSearchUrl = (query: string) => `${localizePath(SITE_SEARCH_PATH)}?${query}`;
