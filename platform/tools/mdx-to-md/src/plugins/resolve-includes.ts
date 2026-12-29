import { visit } from "unist-util-visit";
import { readFile } from "fs/promises";
import { join } from "path";
import { remark } from "remark";
import remarkMdx from "remark-mdx";
import remarkFrontmatter from "remark-frontmatter";
import type { Plugin } from "unified";
import type { Parent, Root, RootContent } from "mdast";
import type { MdxJsxFlowElement, MdxJsxTextElement } from "mdast-util-mdx-jsx";
import type { VFile } from "vfile";
import { fileExists } from "../utils/file-exists.js";
import { collectDefinitions, substituteDefinitions } from "./resolve-defines.js";

type JsxElement = MdxJsxFlowElement | MdxJsxTextElement;

function isJsxElement(node: unknown): node is JsxElement {
  const type = (node as { type?: string } | null)?.type;
  return type === "mdxJsxFlowElement" || type === "mdxJsxTextElement";
}

function getStringAttr(node: JsxElement, name: string): string | undefined {
  for (const attr of node.attributes ?? []) {
    if (attr.type === "mdxJsxAttribute" && attr.name === name) {
      return typeof attr.value === "string" ? attr.value : undefined;
    }
  }
  return undefined;
}

/**
 * Resolve Includes in the MDX file
 * @param contentMdxDir - The directory containing the MDX files
 * @param sourceFilePath - The path to the source file
 * @param includeStack - The stack of includes that have been processed
 * @returns
 */
export function resolveIncludes(
  contentMdxDir: string,
  sourceFilePath?: string,
  includeStack = new Set<string>()
): Plugin<[], Root> {
  const warn = (msg: string, err?: unknown) => console.warn(msg, err);
  // Return a function (the transformer) — this matches the Plugin signature
  return function transformer(): (tree: Root, file: VFile) => Promise<void> {
    return async (tree: Root, _file: VFile) => {
      const nodesToReplace: Array<{
        node: JsxElement;
        index: number;
        parent: Parent;
        src: string;
        replacements: Map<string, RootContent[]>;
      }> = [];

      // Collect all <Include src="..."/> nodes
      visit(tree, (node, index, parent) => {
        if (!node || index === undefined || !parent) return;

        if (isJsxElement(node) && node.name === "Include") {
          const src = getStringAttr(node, "src");
          if (src) {
            // Extract <Replacement name="..."> children so substitution
            // markers in the included file can be resolved
            const replacements = new Map<string, RootContent[]>();
            for (const child of node.children ?? []) {
              if (isJsxElement(child) && child.name === "Replacement") {
                const name = getStringAttr(child, "name");
                if (name) {
                  replacements.set(name, child.children ?? []);
                }
              }
            }
            nodesToReplace.push({
              node,
              index,
              parent,
              src,
              replacements,
            });
          }
        }
      });

      // Helper: read and process included file
      const processInclude = async (
        src: string,
        replacements: Map<string, RootContent[]>
      ): Promise<Root | null> => {
        let normalizedPath =
          src.replace(/^\/+/, "").replace(/\.mdx$/, "") + ".mdx";

        if (sourceFilePath) {
          // Extract context from source file path
          // For versioned projects: {project}/{version}/... (e.g., "manual/upcoming", "manual/v7.0")
          // For non-versioned projects: {project}/... (e.g., "atlas")
          let contextPath: string | null = null;

          // Extract project name (first segment)
          const projectMatch = sourceFilePath.match(/^([^/]+)/);
          if (projectMatch) {
            const project = projectMatch[1];

            // Check if project root has index.mdx - if so, it's non-versioned
            const projectRootIndexPath = join(
              contentMdxDir,
              project,
              "index.mdx"
            );
            const isNonVersioned = await fileExists(projectRootIndexPath);

            if (isNonVersioned) {
              // Non-versioned project: use just the project name
              contextPath = project;
            } else {
              // Versioned project: extract {project}/{version}
              const versionedMatch = sourceFilePath.match(/^([^/]+\/[^/]+)/);
              if (versionedMatch) {
                contextPath = versionedMatch[1]; // e.g., "manual/upcoming"
              } else {
                // Fallback: just use project (shouldn't happen for versioned, but safe fallback)
                contextPath = project;
              }
            }
          }

          // Apply context if we have one and the include path is relative
          if (contextPath) {
            // Apply context if the include path is relative (doesn't already start with project/version)
            // Relative includes typically start with "_includes" or don't have a project prefix
            if (!normalizedPath.startsWith(contextPath)) {
              const firstSegment = normalizedPath.split("/")[0];
              // If the path starts with "_" (like "_includes") or is a single segment,
              // it's likely a relative path that needs the context prepended
              if (
                firstSegment.startsWith("_") ||
                normalizedPath.split("/").length === 1
              ) {
                normalizedPath = join(contextPath, normalizedPath);
              }
              // If it starts with a different project/version, leave it as is (absolute path)
            }
          }
        }

        const filePath = join(contentMdxDir, normalizedPath);

        // Circular detection
        if (includeStack.has(filePath)) {
          const msg = `Circular include detected: ${[
            ...includeStack,
            filePath,
          ].join(" → ")}`;
          warn(msg);
          return null;
        }

        // Create a new stack for this branch
        const nextStack = new Set(includeStack);
        nextStack.add(filePath);

        try {
          const content = await readFile(filePath, "utf-8");

          const parsed = remark()
            .use(remarkFrontmatter, ["yaml"])
            .use(remarkMdx)
            .use(resolveIncludes(contentMdxDir, normalizedPath, nextStack))
            .parse(content);

          // Read before nested includes are inlined, so this is only what this file defines itself.
          const ownDefinitions = collectDefinitions(parsed);

          const processed = await remark()
            .use(remarkFrontmatter, ["yaml"])
            .use(remarkMdx)
            .use(resolveIncludes(contentMdxDir, normalizedPath, nextStack))
            .run(parsed);

          // Apply caller-provided <Replacement> values to any
          // <Reference type="substitution" refKey="..."> nodes in the
          // included file's resolved tree.
          if (replacements.size > 0) {
            const substitutionNodes: Array<{
              index: number;
              parent: Parent;
              nodes: RootContent[];
            }> = [];

            visit(processed as Root, (node, idx, parent) => {
              if (!parent || idx === undefined) return;
              if (isJsxElement(node) && node.name === "Reference") {
                const type = getStringAttr(node, "type");
                const refKey = getStringAttr(node, "refKey");
                if (
                  (type === "substitution" || type === "replacement") &&
                  refKey &&
                  replacements.has(refKey)
                ) {
                  substitutionNodes.push({
                    index: idx,
                    parent,
                    nodes: replacements.get(refKey) ?? [],
                  });
                }
              }
            });

            // Apply in reverse order to preserve correct indices
            for (let i = substitutionNodes.length - 1; i >= 0; i--) {
              const { index: idx, parent, nodes } = substitutionNodes[i];
              parent.children.splice(idx, 1, ...nodes);
            }
          }

          // After the caller's <Replacement> slots, so a slot wins. A file's own definition then
          // applies to every reference left in it, including those from the includes nested inside.
          substituteDefinitions(processed as Root, ownDefinitions);

          return processed as Root;
        } catch (err) {
          warn(`Failed to include file: ${src}`, err);
          return null;
        }
      };

      // Phase 1: resolve all <Include> nodes (NO mutation here)
      const resolved = await Promise.all(
        nodesToReplace.map(async (item) => {
          const replacement = await processInclude(item.src, item.replacements);
          return { ...item, replacement };
        })
      );

      // Phase 2: apply replacements synchronously, in reverse order
      for (let i = resolved.length - 1; i >= 0; i--) {
        const { parent, index, replacement } = resolved[i];

        if (!parent || typeof index !== "number") continue;

        if (replacement?.children?.length) {
          parent.children.splice(
            index,
            1,
            ...replacement.children.filter(Boolean)
          );
        } else {
          parent.children.splice(index, 1);
        }
      }
    };
  };
}
