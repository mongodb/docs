Next.js does support combining a `:version` named parameter with a `:path` in the same rule. Write one entry using both of these variables. The example shows the entry's shape only — match the URL shape of existing entries in the project's redirect JSON. For the Manual, omit `<slug>`: `/docs/:version/<old-path>/:path*`.

```json
{
  "source": "/docs/<slug>/:version/<old-path>/:path*",
  "destination": "/docs/<target-slug>/:version/<new-path>/:path*",
  "statusCode": 301
}
```

Before writing the paths, check the `<project>-redirects.json` for conflicts:
- If any file in the group already has an individual `source` entry (especially with `"force": true`), that file's existing redirect takes precedence. Write the splat anyway for the group — the more-specific entry above it will match first. Do not skip the splat because of one exception.
- If the splat itself (`"source": ".../:path*"`) already exists in the file pointing to the same destination, skip writing it.
- If any existing entry's `destination` is the splat base URL (the `source` with `/:path*` removed), a live page serves that URL. Do not write the splat — write individual entries instead, per the base-URL check in Step 1.

If the directory move only partially applies (some files in the source directory were not renamed), do not use a splat — write individual entries for each renamed file only.

Read each version's `snooty.toml` to determine which versions need entries. Skip any version with `eol = true`.