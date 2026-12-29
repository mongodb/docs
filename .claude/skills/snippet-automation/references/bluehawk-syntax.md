# Bluehawk Syntax for Cross-Docset Snippets

The Bluehawk tags `snip.js` uses to share RST content across docsets.

**Not Grove.** Cross-docset snippets use RST comment tags (`.. :snippet-start:`). Grove test-suite snippets use code comments (`// :snippet-start:`) under `code-examples/tested/` and a separate tool. `snip.js` skips those paths while walking directories (`--sync`, `--register`) and rejects an explicit `--add` or single-file interactive run with `Excluded path`. See the STOP conditions in SKILL.md.

## Tags

| Tag | Rule |
|-----|------|
| `.. :snippet-start: <name>` | Opens the block. The name must be unique within the file. |
| `.. :snippet-output: <paths>` | **Required**, exactly once per block. Attributed to the enclosing block, not a fixed line offset; put it right after `:snippet-start:` by convention. A tag outside any block is ignored. |
| `.. :snippet-end:` | Closes the block. |

`:snippet-output:` takes comma-separated paths relative to the Git repository root. A leading `/` is stripped, so `/content/search/...` equals `content/search/...`.

| Path format | When to use | Example → generated output |
|-------------|-------------|----------------------------|
| Directory-only (ends with `/`) | File has **one snippet**; the source filename is used | `content/search/source/includes/nav/` → `.../nav/list-data-explorer-snippet-from-atlas.rst` (source `list-data-explorer.rst`) |
| Explicit filename | **Required** when a file has **multiple snippets** | `content/search/source/includes/facts/first-fact.rst` → `.../facts/first-fact-snippet-from-atlas.rst` |

Every output filename gets `-snippet-from-<source>` appended automatically, where `<source>` is the source docset name, for example `-snippet-from-atlas`. Do not add it yourself.

## Complete Example

**Source file:** `content/atlas/source/includes/nav/list-data-explorer.rst`

```rst
.. :snippet-start: list-data-explorer
.. :snippet-output: content/search/source/includes/nav/, content/vector-search/source/includes/nav/

In |service|, go to the :guilabel:`Data Explorer` page for your cluster.

#. Click :guilabel:`Database` in the sidebar.

#. Click the database name, then the collection name.

.. :snippet-end:
```

**Generated** in both `content/search/source/includes/nav/` and `content/vector-search/source/includes/nav/` as `list-data-explorer-snippet-from-atlas.rst`, with the tags stripped and a source note prepended:

```rst
.. This file is snippet output generated from content/atlas/source/includes/nav/list-data-explorer.rst.
   Do not modify this file. Edit the source file instead.

In |service|, go to the :guilabel:`Data Explorer` page for your cluster.

#. Click :guilabel:`Database` in the sidebar.

#. Click the database name, then the collection name.
```

Target pages include it by the suffixed name: `.. include:: /includes/nav/list-data-explorer-snippet-from-atlas.rst`

## Validation Rules

`--add` rejects a file that breaks any rule; `--validate` and `--sync` report it as `✗ Invalid` and skip it.

1. Every block has exactly one `:snippet-output:`. Use comma-separated paths for multiple destinations, not repeated tags.
2. Multi-snippet files use explicit filenames, not directory-only paths.
3. Snippet names are unique within a file. Otherwise only the first block is hashed and generated, and the rest silently disappear.
4. Paths under `code-examples/tested/` are excluded (see **Not Grove** above).
5. Every file a snippet includes reaches every target docset (see below).

## Includes Inside Snippets

A block can contain `include`, `literalinclude`, `image`, `figure`, and `io-code-block` `input`/`output` directives that take a file path. `input::` or `output::` with no path holds inline content and is ignored, as is `code-block`, whose content is always inline. For each directive and each target docset, `snip.js` resolves the path, checking these rows in order:

| Situation | Result |
|-----------|--------|
| A file exists at the same docs path in the target, such as `/includes/shared/...` | Kept. A relative path becomes the absolute `/`-prefixed form, because the output lives in a different directory than the source |
| Under `/includes/extracts/` | Rejected: extracts resolve to YAML refs, not files. Move the content into an `.rst` include |
| Missing from the source | Rejected |
| Under `/code-examples/tested/` (Grove output) | Rejected: docsets reach Grove output through a `code-examples/tested` symlink, never a copy. The message gives the `ln -s` command to add it to the target |
| `include` of an `.rst` or `.txt` file whose own snippet block declares exactly one `:snippet-output:` in the target | Rewritten to the dependency's generated `-snippet-from-<source>` file. These files are parsed as RST, so they use markers to get their own nested includes rewritten |
| `include` of an `.rst`/`.txt` file whose snippet declares more than one output in the target | Rejected as ambiguous. Declare one output per docset |
| Any other dependency: an image, a code sample, or an `.rst`/`.txt` file pulled in by `literalinclude`, `input`, or `output` | Copied byte for byte to the same docs path in the target with the suffix, for example `/images/arch.png` → `/images/arch-snippet-from-atlas.png`, and the directive is rewritten to the copy. Options such as `:start-after:` keep working |

URLs, such as an `image::` pointing at `https://...`, are ignored.

Each target can therefore get a different output file. Rewrites and the content of copied files are part of the snippet's hash, so moving a dependency's `:snippet-output:` or editing a copied image or code sample regenerates the snippet; a snippet with neither hashes only its own content.

Copies are recorded as the snippet's outputs in the manifest, so `--remove`, orphan cleanup, and missing-output detection handle them. A copy used by several snippets is deleted only when no remaining snippet lists it (`Kept (still used by another snippet)`).

A marker-shared `include` dependency must be tracked in the manifest, or its output is never generated. `--add`, `--validate`, and `--sync` report `⚠ Untracked dependencies`; run `--add` on each listed file. Copies need no tracking of their own.

**Example.** `self-managed-search`'s `installation/docker.txt` contains `.. include:: /includes/verify-mongot-health.rst`, and that include has its own block:

```rst
.. :snippet-start: verify-mongot-health
.. :snippet-output: content/search/source/includes/tutorial/procedures/verify-mongot-health.rst, content/vector-search/source/includes/quick-start/procedures/verify-mongot-health.rst
...
.. :snippet-end:
```

The `search` output includes `/includes/tutorial/procedures/verify-mongot-health-snippet-from-self-managed-search.rst`; the `vector-search` output includes the `quick-start` path.
