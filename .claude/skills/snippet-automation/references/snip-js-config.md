# snip.js Configuration Reference

Each snippet source docset has its own `snip.js` with docset-specific configuration.

## Configured Docsets

Only **source** docsets — those holding files with `:snippet-start:` markers — have a `snip.js`, a `package.json`, and a manifest. Run every command from the docset's path below: `cd <path> && npm run snip -- --<flag>`.

| Docset | Path |
|--------|------|
| Atlas | `content/atlas/source/` |
| Self-Managed Search | `content/self-managed-search/current/source/` |

**Destination** docsets have none of these files. `search`, `vector-search`, and `kubernetes/upcoming` only receive generated `-snippet-from-*` output, which the source docset's sync writes directly into them. There is nothing to run in a destination, so do not add `snip.js` there or list it in the sync workflow.

To make a destination into a source, follow the "Set up a new snippet source docset" workflow in SKILL.md (copy `snip.js`, add `package.json`, register in the sync workflow, then `--init`).

## Versioned Docsets: Only One Version Can Be a Source

Output filenames carry the docset name but not the version: `extractSourceDocset` returns `parts[1]` of `content/<docset>/<version>/source/...`, so `current` and `upcoming` both produce `-snippet-from-self-managed-search`. Two versions declaring the same `:snippet-output:` path would therefore write to the **same** generated file, and whichever synced last would silently win.

Consequently, exactly one version per versioned docset acts as the snippet source. For `self-managed-search` that version is `current` — the only one with a `snip.js` and the only one listed in the sync workflow.

Snippet markers in any other version are inert: no `snip.js`, no workflow coverage, and no `:snippet-output:` tags. They generate nothing and are not errors.

### At version flip

When a version becomes the new `current`, snippet sharing does not carry over automatically. Follow the "Set up a new snippet source docset" workflow in SKILL.md, which covers the flip case — including the flip-specific step of restoring the `:snippet-output:` tags that are dropped when content is branched forward.

## Configuration Constants

Each `snip.js` has these configuration values at the top:

```javascript
// Files/directories to skip during traversal
const IGNORE_PATTERNS = new Set([
  "node_modules",
  "snip.js",
  "package.json",
  "package-lock.json",
  "shared-content",
  "snippet-manifest.json"
]);

// Paths containing these substrings are excluded
const IGNORE_PATH_PATTERNS = ["code-examples/tested"];

// Default directory to scan when no input is provided
const DEFAULT_START_DIRECTORY = "content/<docset>/source";

// Marker that identifies files containing snippets
const SNIPPET_MARKER = "snippet-start";

// Manifest file that tracks monitored snippets, stored under DEFAULT_START_DIRECTORY
const MANIFEST_FILE = "snippet-manifest.json";
```

## Running snip.js

### CLI Commands

| Command | Description |
|---------|-------------|
| `npm run snip -- --sync` | Regenerate changed snippets |
| `npm run snip -- --add <file>` | Add file to manifest |
| `npm run snip -- --remove <file>` | Remove file and delete output files |
| `npm run snip -- --register <dir>` | Bulk-add all snippet files in directory |
| `npm run snip -- --list` | Show all monitored files |
| `npm run snip -- --init` | Create empty manifest |
| `npm run snip -- --reset` | Clear manifest (remove all tracked files) |
| `npm run snip -- --validate` | Check manifest integrity |
| `npm run snip` | Interactive mode (no tracking) |

### Interactive Mode (default)

```bash
cd content/atlas/source && npm run snip
```

Press Enter to process all files in `DEFAULT_START_DIRECTORY`, or paste a specific file/directory path to process only that location.

## What snip.js Does

It finds files with `:snippet-start:` markers, validates them, extracts each block with Bluehawk, strips the tags, and writes the content to every `:snippet-output:` path with the `-snippet-from-<source>` suffix. Images and code samples the block references are copied to each target with the same suffix. Missing target directories are created automatically.

## Error Messages

### Marker problems

`--add` rejects the file and prints these under `Invalid snippet markers in <file>:`. `--sync` and `--validate` print them under `✗ Invalid: <file>` and skip the file; `--sync` then exits non-zero. Fix the markers and re-run.

| Message (prefix) | Fix |
|------------------|-----|
| `missing :snippet-output: for snippets: <names>` | Add one `:snippet-output:` inside each listed block |
| `files with multiple snippets require explicit filenames in :snippet-output:` | Replace directory-only paths (ending in `/`) with filenames |
| `:snippet-output: paths require a file extension` | Add the extension, for example `.rst`; otherwise the output file has none |
| `duplicate :snippet-start: names` | Rename so every name in the file is unique; otherwise only the first block is generated |
| `multiple :snippet-output: tags in one snippet block` | Merge into one tag with comma-separated paths |
| `<snippet>: <directive> <path> is not available in <target>…` or `cannot rewrite …` | An included file cannot reach a target docset. Apply the fix in the message; see "Includes Inside Snippets" in `bluehawk-syntax.md` |

### Other messages

| Message | Meaning and fix |
|---------|-----------------|
| `Excluded path, not added: <file>` (or `Excluded path` in a one-off run) | The file is under `IGNORE_PATH_PATTERNS` (`code-examples/tested`) and belongs to Grove. Do not register it |
| `⚠ Untracked snippet(s)` | Blocks added to the source since the last sync. `--sync` adds them |
| `⚠ Orphaned outputs` | Snippets removed from the source. `--sync` deletes their outputs |
| `⚠ Output path changed` | A `:snippet-output:` path no longer matches the manifest. `--sync` deletes the stale output and regenerates at the new path |
| `⚠ Missing output(s)` | A generated file was deleted. `--sync` regenerates it |
| `⚠ Out of sync` | Snippet content changed (hash mismatch). `--sync` regenerates it |
| `Kept (still used by another snippet): <path>` | A copied file is no longer needed by this snippet but another snippet still uses it, so it was not deleted. No action needed |
| `⚠ Untracked dependencies` | An included file is not in the manifest, so its output is never generated. `--add` each listed file |

## Dependencies

Bluehawk is installed globally, not as a docset dependency:

```bash
npm install -g bluehawk
```

Each docset needs `package.json` with the `snip` script and `"type": "module"`, which `snip.js` requires for its ESM `import` syntax:

```json
{
  "name": "<docset>",
  "private": true,
  "type": "module",
  "scripts": {
    "snip": "node snip.js"
  }
}
```

No `npm install` step is needed, because no dependencies are declared.
