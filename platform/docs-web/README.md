# MongoDB Docs Next.js (ISR)

This app serves shared pages that are not writer content: site search, 404, AI Assistant, Product Updates, and similar. Writer content is moving off it onto [`docs-site`](../docs-site/README.md), which statically generates pages from `content-mdx/`.

## Prerequisites

- Node 24 and pnpm 10 (see `platform/.nvmrc` and the `packageManager` field in `platform/package.json`)
- AWS SSO access and an exported `NPM_AWS_AUTH` token — private `@mdb/*` packages are pulled from AWS CodeArtifact. See [platform README](../README.md) for how to get this.

## Setup

Install from `platform/`:

```bash
cd platform
pnpm i
```

Copy `.env.sample` in this directory to `.env`. The app validates required variables at startup (including `MONGODB_URI`). Ask the Documentation Platform team for values.

You can start the dev server from `platform/` if you want to run both `docs-site` and `docs-web` locally, otherwise you can `cd docs-web` before running:

```bash
pnpm dev
```

That runs `next dev` on port 3000.

### Local blobs

Docs pages read their content from a private Vercel Blob store at runtime. In local development they read an on-disk store in `.blobs/` instead (gitignored), which you seed after the dev server is up:

```bash
pnpm blobs:seed    # copy content-mdx/ into the local blob store
pnpm blobs:watch   # re-seed when content-mdx/ files change
pnpm blobs:clear   # empty the local blob store
```

`blobs:seed` and `blobs:clear` call the dev server at `http://localhost:3000` and fail if it is not running.

On a branch, pages read keys under `branches/<branch>/` first and fall back to the production keys.

Turbo can still run lint, tests, and builds from `platform/`. Run `pnpm dev` from this directory when you need to bypass those extra checks.

### Product Updates Page

If you would like to test Aha! integration, grab the `CONTENTSTACK_WEBHOOK_TOKEN` value from the Vercel project environment variables.

## Styling conventions

Next.js supports module [css](https://nextjs.org/docs/app/getting-started/css#css-modules)/[scss](https://nextjs.org/docs/app/guides/sass) out of the box. Prefer CSS/SCSS modules for layouts and server components that do not have to hydrate on the client.

The design system is moving from [LeafyGreen](https://github.com/mongodb/leafygreen-ui) to Via (`@via-ds/components`, `@via-ds/icons`, `@via-ds/tokens`). This app still uses LeafyGreen, which is built on [Emotion](https://emotion.sh/docs/introduction); pass styles with `className`. `docs-site` is migrating first — follow that pattern when this app's LeafyGreen-to-Via work starts. Do not add new LeafyGreen usage if a Via equivalent already exists there.

## Deploy on Vercel

This application deploys to the Vercel project defined in [platform/infra/vercel](../infra/vercel/README.md). The health check runs as a Vercel cron job (`/api/health-check`, schedule in `vercel.json`) and needs the `CRON_SECRET` and `SLACK_HEALTH_CHECK_PRIVATE_WEBHOOK` environment variables.
