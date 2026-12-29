import type { NetlifyAPI } from '@netlify/api' with {
  'resolution-mode': 'import',
};

const POST_TIMEOUT_MS = 30_000;

// fetch reports every network failure as "fetch failed"; the reason is in
// `cause`.
const reasonOf = (error: unknown): string => {
  if (!(error instanceof Error)) return String(error);
  const cause = error.cause as { code?: string; message?: string } | undefined;
  const detail = cause?.code ?? cause?.message;
  return detail ? `${error.message} (${detail})` : error.message;
};

// Creates a temporary build hook per site, calls it, then removes it so the
// sites' hook configs stay clean. One site's error never stops the others.
// Returns "<site name>: <reason>" for each build that was not triggered.
export const fireBuildHooks = async ({
  client,
  sites,
  branchName,
  title,
}: {
  client: NetlifyAPI;
  sites: { siteId: string; name: string }[];
  branchName: string;
  title: string;
}): Promise<string[]> => {
  // Each allSettled result keeps its site's position, so names stay paired.
  const hooks = await Promise.allSettled(
    sites.map(async (site) => {
      console.log(`creating a hook for ${site.name}`);
      return client.createSiteBuildHook({
        siteId: site.siteId,
        body: { title, branch: branchName },
      });
    }),
  );

  const triggers = await Promise.allSettled(
    hooks.map(async (created, index) => {
      if (created.status === 'rejected') {
        throw created.reason;
      }
      const siteName = sites[index].name;
      const hook = created.value;
      if (!hook?.url) {
        throw new Error('hook has no URL');
      }
      console.log(`Build hook url ${hook.url} for ${siteName}`);
      console.log(
        `Calling ${hook.title} webhook to trigger a build on ${hook.branch} for ${siteName}`,
      );
      const response = await fetch(hook.url, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({}),
        // A stuck POST would otherwise hold up removing every site's hook.
        signal: AbortSignal.timeout(POST_TIMEOUT_MS),
      });
      console.log(
        `Status code: ${response.status} for triggering a deploy via webhook for ${siteName}`,
      );
      if (!response.ok) {
        throw new Error(`hook answered ${response.status}`);
      }
    }),
  );

  // A hook that cannot be removed is only a warning: its build was triggered.
  await Promise.all(
    hooks.map(async (created, index) => {
      if (created.status === 'rejected' || !created.value?.id) return;
      const { id, title: hookTitle } = created.value;
      const { siteId, name } = sites[index];
      console.log(`Removing ${hookTitle} webhook from ${name}`);
      try {
        await client.deleteSiteBuildHook({ siteId, id });
      } catch (error) {
        console.warn(
          `Could not remove build hook ${id} from ${name}: ${reasonOf(error)}`,
        );
      }
    }),
  );

  return triggers.flatMap((result, index) =>
    result.status === 'rejected'
      ? [`${sites[index].name}: ${reasonOf(result.reason)}`]
      : [],
  );
};
