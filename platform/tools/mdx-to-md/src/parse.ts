import { remark } from "remark";
import remarkMdx from "remark-mdx";
import remarkFrontmatter from "remark-frontmatter";
import remarkStringify from "remark-stringify";

import { stripEsm } from "./plugins/strip-esm.js";
import { resolveIncludes } from "./plugins/resolve-includes.js";
import { resolveReferences } from "./plugins/resolve-references.js";
import { resolveDefines } from "./plugins/resolve-defines.js";
import { transformImage } from "./plugins/transform-image.js";
import { transformHeading } from "./plugins/transform-heading.js";
import { transformTabs } from "./plugins/transform-tabs.js";
import { collectTabInfo } from "./plugins/collect-tab-info.js";
import type { TabInfoSink } from "./plugins/collect-tab-info.js";
import { transformProcedure } from "./plugins/transform-procedure.js";
import { transformAbbr } from "./plugins/transform-abbr.js";
import { transformAdmonitions } from "./plugins/transform-admonitions.js";
import type { AdmonitionLabels } from "./plugins/transform-admonitions.js";
import { transformVersionDirectives } from "./plugins/transform-version-directives.js";
import { transformDescribe } from "./plugins/transform-describe.js";
import { transformCollapsible } from "./plugins/transform-collapsible.js";
import { transformIoCodeBlock } from "./plugins/transform-io-code-block.js";
import { transformTable } from "./plugins/transform-table.js";
import { cleanCodeInfo } from "./plugins/clean-code-info.js";
import { normalizeTableCells } from "./plugins/normalize-table-cells.js";
import { stripCustomMdx } from "./plugins/strip-custom-mdx.js";
import { stripFrontmatter } from "./plugins/strip-frontmatter.js";
import { ensureBlockChildren } from "./plugins/ensure-block-children.js";
import { preprocessTableRows } from "./plugins/preprocess-table-rows.js";
import type { ResolveReferencesOptions } from "./plugins/resolve-references.js";

interface MdxToMarkdownOptions extends ResolveReferencesOptions {
  /**
   * Stable `tabid` values to keep when converting tabs. When provided, only
   * matching tabs are emitted; all others are dropped. Omit or leave empty
   * to emit every tab (the default behavior).
   */
  tabFilters?: string[];
  /** When true, keep only one tab per <Tabs> (the default, else the first). */
  defaultTabsOnly?: boolean;
  /** Map of `tabset` name -> default `tabid`, used only in defaults mode. */
  tabsetDefaults?: Record<string, string>;
  /**
   * Wrap each emitted tab in HTML-comment markers (see utils/tab-markers).
   * Set this on an all-tabs export so a consumer that cannot run remark can
   * still select tabs from the finished markdown.
   */
  tabMarkers?: boolean;
  /** Route-supplied preamble; when set and the page has tabs, the output is
   *  prefixed with an HTML comment listing available tabs and this preamble. */
  tabInfoComment?: string;
  /** Localized admonition labels; omitted keys stay English. */
  admonitionLabels?: AdmonitionLabels;
}

export async function mdxToMarkdown(
  source: string,
  contentMdxDir?: string,
  sourceFilePath?: string,
  options: MdxToMarkdownOptions = {}
) {
  const { tabFilters, defaultTabsOnly, tabsetDefaults, tabMarkers, tabInfoComment, admonitionLabels, ...referenceOptions } =
    options;
  // Pre-process table rows before parsing
  source = preprocessTableRows()(source);

  const tabInfo: TabInfoSink = { groups: [] };

  const processor = remark()
    .use(remarkFrontmatter, ["yaml"])
    .use(remarkMdx)
    .use(stripEsm);

  // Only use resolveIncludes and resolveReferences if contentMdxDir is provided
  if (contentMdxDir) {
    processor.use(
      resolveIncludes(contentMdxDir, sourceFilePath, undefined)
    );
  }
  // Runs without contentMdxDir too, so a <Define> never reaches stripCustomMdx and prints its body.
  processor.use(resolveDefines());
  if (contentMdxDir) {
    processor.use(
      resolveReferences(contentMdxDir, sourceFilePath, referenceOptions)
    );
  }

  processor
    .use(transformImage)
    .use(transformHeading)
    .use(collectTabInfo(tabInfo))
    .use(transformTabs({ tabFilters, defaultTabsOnly, tabsetDefaults, tabMarkers }))
    .use(transformProcedure)
    .use(transformAbbr)
    .use(transformAdmonitions, { labels: admonitionLabels })
    .use(transformVersionDirectives)
    .use(transformDescribe)
    .use(transformCollapsible)
    .use(transformIoCodeBlock)
    .use(transformTable)
    .use(cleanCodeInfo)
    .use(normalizeTableCells)
    .use(stripCustomMdx)
    .use(stripFrontmatter)
    .use(ensureBlockChildren)
    .use(remarkStringify, {
      // Ensure proper spacing and formatting
      bullet: "-",
      emphasis: "*",
      strong: "*",
      fences: true,
      listItemIndent: "one",
    });

  const file = await processor.process(source);
  let result = String(file);

  // Post-process: Collapse whitespace inside link text
  // Source MDX often has link text that spans a line break; remark-stringify
  // preserves those newlines verbatim, producing invalid-looking markdown links.
  result = result.replace(/\[([^\]]*?)\]\(([^)]+)\)/gs, (_, text: string, url: string) => {
    return `[${text.replace(/\s+/g, " ").trim()}](${url})`;
  });

  // Post-process: Trim trailing whitespace from table rows
  // This removes excessive spaces that can accumulate in table cells
  result = result.replace(
    /^(\|[^\n]*)\s+(\|)$/gm,
    (match, rowContent, finalPipe) => {
      // Trim all trailing whitespace from the row content, then add back the pipe with one space
      const trimmed = rowContent.replace(/\s+$/, "");
      return trimmed + " " + finalPipe;
    }
  );

  // Post-process: Normalize table separator rows (the row with dashes)
  // Use a standard 3 dashes per column for cleaner output
  result = result.replace(/^\|(\s*-+\s*\|)+$/gm, (match) => {
    // Count how many columns there are (number of pipes minus 1)
    const columnCount = (match.match(/\|/g) || []).length - 1;
    // Create normalized separators (3 dashes per column, standard Markdown format)
    const normalized = Array(columnCount).fill(" --- ");
    return "|" + normalized.join("|") + "|";
  });

  if (tabInfoComment && tabInfo.groups.length > 0) {
    const list = tabInfo.groups
      .map((g) => `  ${g.name}: ${g.ids.join(", ")}`)
      .join("\n");
    const comment = `<!--\n${tabInfoComment}\n\nAvailable tabs:\n${list}\n-->`;
    result = `${comment}\n\n${result}`;
  }

  return result;
}
