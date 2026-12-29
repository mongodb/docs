# check-blob-meta

Prints the metadata (size, content type, `uploadedAt`, and so on) for a single blob in the Vercel Blob store.

## Prerequisites

- Dependencies installed from the platform workspace root (`pnpm install`)
- A `BLOB_READ_WRITE_TOKEN` for the store, exported in your shell

## Usage

Run from `platform/docs-web/`:

```bash
pnpm blobs:check-meta <pathname>
```

Production content lives at the key itself, and branch content under `branches/<branch>/`.

### Example

```bash
pnpm blobs:check-meta "atlas/api/api-upgrades.mdx"
```

If the blob does not exist, the script prints a message and exits cleanly.
