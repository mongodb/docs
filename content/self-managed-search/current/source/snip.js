import fs from "fs";
import os from "os";
import path from "path";
import crypto from "crypto";
import readline from "readline/promises";
import { stdin as input, stdout as output } from "process";
import { execSync, spawnSync } from "child_process";

// ------ CONFIGURATION: Set these values for your language/project ----------
const IGNORE_PATTERNS = new Set(["node_modules", "snip.js", "package.json", "package-lock.json", "shared-content", "snippet-manifest.json"]);
// Paths containing these substrings are excluded from snippet generation.
// These files use snippet markers for other purposes (e.g., Grove test suite).
const IGNORE_PATH_PATTERNS = ["code-examples/tested"];

const DEFAULT_START_DIRECTORY = "content/self-managed-search/current/source";
// Only process files containing this marker; files without it are skipped.
const SNIPPET_MARKER = "snippet-start";
// Manifest file for tracking monitored snippets
const MANIFEST_FILE = "snippet-manifest.json";
// ------ END CONFIGURATION --------------------------------------------------

// Resolve the Git repository root once. The path helpers below run inside
// per-file and per-output-path loops, so shelling out on every call is costly.
let cachedGitRoot = null;
function getGitRoot() {
  if (cachedGitRoot === null) {
    cachedGitRoot = execSync("git rev-parse --show-toplevel", { encoding: "utf8" }).trim();
  }
  return cachedGitRoot;
}

// Prompt for a directory, falling back to the default when no value is entered.
async function promptDirectory(promptLabel, defaultDirectory) {
  const rl = readline.createInterface({ input, output });
  try {
    const answer = await rl.question(`${promptLabel} [${defaultDirectory}]: `);
    return answer.trim() || defaultDirectory;
  } finally {
    rl.close();
  }
}

// Extract the source docset name from a file path.
// e.g., "content/atlas/source/includes/foo.rst" -> "atlas"
// e.g., "content/self-managed-search/current/source/includes/foo.rst" -> "self-managed-search"
function extractSourceDocset(filePath) {
  const relativePath = path.relative(getGitRoot(), filePath);
  const parts = relativePath.split(path.sep);

  // Path format: content/<docset>/source/... or content/<docset>/<version>/source/...
  if (parts[0] === "content" && parts.length >= 3) {
    // Check if parts[2] is "source" (non-versioned) or a version directory
    if (parts[2] === "source") {
      return parts[1]; // e.g., "atlas"
    } else if (parts.length >= 4 && parts[3] === "source") {
      return parts[1]; // e.g., "self-managed-search" (versioned docset)
    }
  }
  // Fallback: use the directory name containing the source
  return path.basename(path.dirname(filePath));
}

// Append "-snippet-from-<source>" suffix to a file path.
// e.g., "content/search/source/includes/foo.rst" + "atlas" -> "content/search/source/includes/foo-snippet-from-atlas.rst"
function appendFromSuffix(outputPath, sourceDocset) {
  const dir = path.dirname(outputPath);
  const ext = path.extname(outputPath);
  const base = path.basename(outputPath, ext);
  return path.join(dir, `${base}-snippet-from-${sourceDocset}${ext}`);
}

// Parse the output file paths from Bluehawk's stdout. Bluehawk emits one
// line per generated file, e.g.
// "wrote text file based on <src> -> <dest>". When a "->" is present, the
// destination path follows the last arrow; otherwise the path follows "wrote".
function parseWrittenPaths(stdout) {
  return stdout
    .split("\n")
    .map((line) => line.trim())
    .filter((line) => line.toLowerCase().startsWith("wrote "))
    .map((line) => {
      const arrowIndex = line.lastIndexOf("->");
      const value = arrowIndex !== -1
        ? line.slice(arrowIndex + "->".length)
        : line.slice("wrote ".length);
      return value.trim();
    })
    .filter(Boolean);
}

// Extract the snippet name from a Bluehawk-generated file path. Generated
// filenames follow the pattern "<basename>.snippet.<name>.<ext>".
function extractSnippetName(writtenPath) {
  const match = path.basename(writtenPath).match(/\.snippet\.(.+)\.[^.]+$/);
  return match ? match[1] : null;
}

// Scan a source file's content for ":snippet-output:" tags and associate
// each with the name from the nearest preceding ":snippet-start:" tag. The
// tag value is a comma-separated list of git-root-relative paths. Each path
// can be either:
//   - A full path with filename: content/search/source/includes/shared/my-snippet.rst
//   - A directory path only: content/search/source/includes/shared/
// If only a directory is provided (ends with /), the source filename is used.
// The "-snippet-from-<source>" suffix is always appended automatically.
// e.g.:
//   .. :snippet-start: my-snippet
//   .. :snippet-output: content/search/source/includes/shared/, content/vector-search/source/includes/shared/my-snippet.rst
// With source file "list-data-explorer.rst" and source docset "atlas", generates:
//   content/search/source/includes/shared/list-data-explorer-snippet-from-atlas.rst
//   content/vector-search/source/includes/shared/my-snippet-snippet-from-atlas.rst
//
// Returns { outputs: Map<snippetName, paths[]>, directoryOnlySnippets: string[],
//           duplicateOutputSnippets: string[] }
function parseSnippetOutputs(content, sourceFilename) {
  const outputs = new Map();
  const directoryOnlySnippets = [];
  const duplicateOutputSnippets = [];
  let currentName = null;
  for (const rawLine of content.split("\n")) {
    const line = rawLine.trim();
    const startMatch = line.match(/:snippet-start:\s*(\S+)/);
    if (startMatch) {
      currentName = startMatch[1];
      continue;
    }
    // Close the block. Without this, a stray ":snippet-output:" after
    // ":snippet-end:" is still attributed to the preceding snippet and
    // silently replaces its real destinations.
    if (/:snippet-end:/.test(line)) {
      currentName = null;
      continue;
    }
    const outputMatch = line.match(/:snippet-output:\s*(.+)/);
    if (outputMatch && currentName) {
      let hasDirectoryOnly = false;
      const paths = outputMatch[1]
        .split(",")
        .map((p) => p.trim())
        .filter(Boolean)
        // Paths are git-root-relative. A leading slash makes path.resolve treat
        // the value as absolute and discard the repo root, so the output would
        // be written outside the repository. Normalize instead of failing.
        .map((p) => p.replace(/^\/+/, ""))
        .map((p) => {
          // If path ends with / (directory only), append the source filename
          if (p.endsWith("/")) {
            hasDirectoryOnly = true;
            return p + sourceFilename;
          }
          return p;
        });
      // A second ":snippet-output:" in the same block used to overwrite the
      // first, silently discarding destinations. Keep the first and report the
      // duplicate so validation rejects the file instead.
      if (outputs.has(currentName)) {
        duplicateOutputSnippets.push(currentName);
        continue;
      }
      outputs.set(currentName, paths);
      if (hasDirectoryOnly) {
        directoryOnlySnippets.push(currentName);
      }
    }
  }
  return { outputs, directoryOnlySnippets, duplicateOutputSnippets };
}

// Matches a ref label definition such as ".. _my-label:". Hyperlink targets
// that carry a URL after the colon are not labels and do not match.
const REF_LABEL_PATTERN = /^\.\.\s+_([^\s:][^:]*):\s*$/;

// Strip the ":snippet-output:" tag and any ref label definitions from
// generated content, then prepend a note identifying the source file. A label
// copied into a target docset would duplicate the source's label, so it is
// dropped along with the blank line that follows it. Generated files are
// overwritten on every sync, so the note directs editors to the source file
// instead. Returns the formatted content and the labels that were removed.
function formatGeneratedSnippet(content, sourceRelativePath) {
  const removedLabels = [];
  const lines = content.split("\n");
  const kept = [];
  for (let i = 0; i < lines.length; i++) {
    const trimmed = lines[i].trim();
    if (/^\.\.\s*:snippet-output:/.test(trimmed)) continue;
    const labelMatch = trimmed.match(REF_LABEL_PATTERN);
    if (labelMatch) {
      removedLabels.push(labelMatch[1]);
      if (i + 1 < lines.length && lines[i + 1].trim() === "") i++;
      continue;
    }
    kept.push(lines[i]);
  }
  const body = kept.join("\n").replace(/^\n+/, "");
  const header = [
    `.. This file is snippet output generated from ${sourceRelativePath}.`,
    "   Do not modify this file. Edit the source file instead.",
    "",
    "",
  ].join("\n");
  return { content: header + body, removedLabels };
}

// Extract every named snippet identifier declared via ":snippet-start:" in a
// source file's content.
function extractSnippetNames(content) {
  const names = new Set();
  for (const rawLine of content.split("\n")) {
    const match = rawLine.trim().match(/:snippet-start:\s*(\S+)/);
    if (match) names.add(match[1]);
  }
  return names;
}

// Find snippet names declared by more than one ":snippet-start:" in a file.
// extractSnippetNames returns a Set, so duplicates collapse: only the first
// block would be hashed and generated, and the rest vanish without an error.
function findDuplicateSnippetNames(content) {
  const seen = new Set();
  const duplicates = new Set();
  for (const rawLine of content.split("\n")) {
    const match = rawLine.trim().match(/:snippet-start:\s*(\S+)/);
    if (!match) continue;
    if (seen.has(match[1])) duplicates.add(match[1]);
    seen.add(match[1]);
  }
  return [...duplicates];
}

// Validate that every snippet in a file has a corresponding ":snippet-output:" tag.
// Also validates that files with multiple snippets don't use directory-only paths
// (which would cause filename conflicts), and that every explicit output path
// carries a file extension.
// Returns { missing: string[], directoryOnlyInMultiSnippet: string[],
//           missingExtension: string[], duplicateOutputs: string[],
//           duplicateNames: string[] }
function validateSnippetOutputs(filePath) {
  const content = fs.readFileSync(filePath, "utf8");
  const sourceFilename = path.basename(filePath);
  const names = extractSnippetNames(content);
  const duplicateNames = findDuplicateSnippetNames(content);
  const { outputs, directoryOnlySnippets, duplicateOutputSnippets } = parseSnippetOutputs(content, sourceFilename);

  const missing = [];
  const missingExtension = [];
  for (const name of names) {
    const paths = outputs.get(name);
    if (!paths || paths.length === 0) {
      missing.push(name);
      continue;
    }
    // An extensionless path yields an extensionless output file, because
    // appendFromSuffix splits on the extension.
    for (const outputPath of paths) {
      if (!path.extname(outputPath)) {
        missingExtension.push(`${name} -> ${outputPath}`);
      }
    }
  }

  // If file has multiple snippets, directory-only paths are not allowed
  // (they would all resolve to the same filename)
  const directoryOnlyInMultiSnippet = names.size > 1 ? directoryOnlySnippets : [];

  return {
    missing,
    directoryOnlyInMultiSnippet,
    missingExtension,
    duplicateOutputs: duplicateOutputSnippets,
    duplicateNames,
  };
}

// Describe every snippet marker problem in a file as human-readable messages.
// Returns an empty array when the file's markers are valid.
function describeSnippetOutputProblems(filePath) {
  const { missing, directoryOnlyInMultiSnippet, missingExtension, duplicateOutputs, duplicateNames } = validateSnippetOutputs(filePath);
  const problems = [];
  if (duplicateNames.length > 0) {
    problems.push(`duplicate :snippet-start: names (each name must be unique within a file): ${duplicateNames.join(", ")}`);
  }
  // Two blocks sharing a name also look like a duplicate output tag on that
  // name. Report only the root cause, because the comma-separated-paths advice
  // below does not apply to that case.
  if (duplicateNames.length === 0 && duplicateOutputs.length > 0) {
    problems.push(`multiple :snippet-output: tags in one snippet block (use one tag with comma-separated paths): ${duplicateOutputs.join(", ")}`);
  }
  if (missing.length > 0) {
    problems.push(`missing :snippet-output: for snippets: ${missing.join(", ")}`);
  }
  if (directoryOnlyInMultiSnippet.length > 0) {
    problems.push(`files with multiple snippets require explicit filenames in :snippet-output:. Affected snippets: ${directoryOnlyInMultiSnippet.join(", ")}`);
  }
  if (missingExtension.length > 0) {
    problems.push(`:snippet-output: paths require a file extension: ${missingExtension.join(", ")}`);
  }
  // Included files must also reach every target docset, or the generated
  // output carries a broken include
  const content = fs.readFileSync(filePath, "utf8");
  for (const name of extractSnippetNames(content)) {
    problems.push(...resolveSnippetDependencies(filePath, content, name).problems);
  }
  return problems;
}

function isBluehawkInstalled() {
  const result = spawnSync("which", ["bluehawk"], { encoding: "utf-8" });
  if (result.status !== 0) {
    console.error(
      'This script requires Bluehawk. Please run "npm install -g bluehawk" in the terminal, and then re-run this script.'
    );
    return false;
  }
  return true;
}

// Resolve a repo-relative path to an absolute path via the Git repository root.
function resolvePathFromGitRoot(relativePath) {
  return path.resolve(getGitRoot(), relativePath);
}

// Resolve the start directory input. Tries the path relative to the Git root
// first, then relative to DEFAULT_START_DIRECTORY, so a value like
// "installation" resolves to a subdirectory of the default source tree.
function resolveStartDirectory(inputPath) {
  const fromRoot = resolvePathFromGitRoot(inputPath);
  if (fs.existsSync(fromRoot)) return fromRoot;
  const fromDefault = resolvePathFromGitRoot(path.join(DEFAULT_START_DIRECTORY, inputPath));
  if (fs.existsSync(fromDefault)) return fromDefault;
  return fromRoot;
}

// Check if a path should be excluded based on IGNORE_PATH_PATTERNS.
function shouldIgnorePath(filePath) {
  return IGNORE_PATH_PATTERNS.some((pattern) => filePath.includes(pattern));
}

// Recursively collect file paths under dirPath, skipping any entry whose name
// is present in ignorePatterns. Handles broken symlinks gracefully.
// Also skips paths matching IGNORE_PATH_PATTERNS.
function getAllFiles(dirPath, ignorePatterns, collected = []) {
  for (const entry of fs.readdirSync(dirPath)) {
    if (ignorePatterns.has(entry)) continue;
    const absolutePath = path.join(dirPath, entry);
    // Skip paths matching ignore patterns (e.g., code-examples/tested)
    if (shouldIgnorePath(absolutePath)) continue;
    try {
      const stat = fs.statSync(absolutePath);
      if (stat.isDirectory()) {
        getAllFiles(absolutePath, ignorePatterns, collected);
      } else {
        collected.push(absolutePath);
      }
    } catch (err) {
      // Skip broken symlinks or inaccessible files
      if (err.code === "ENOENT") continue;
      throw err;
    }
  }
  return collected;
}

// -------------------- MANIFEST FUNCTIONS --------------------

// Get the path to the manifest file
function getManifestPath() {
  return resolvePathFromGitRoot(path.join(DEFAULT_START_DIRECTORY, MANIFEST_FILE));
}

// Load the manifest, creating an empty one if it doesn't exist
function loadManifest() {
  const manifestPath = getManifestPath();
  if (fs.existsSync(manifestPath)) {
    return JSON.parse(fs.readFileSync(manifestPath, "utf8"));
  }
  return { version: 1, files: {} };
}

// Save the manifest in a canonical form so concurrent branches only conflict
// on real changes: file and snippet keys are sorted, so entries added on
// different branches land on different lines instead of all appending at the
// end, and no timestamps are stored, since a timestamp changes on every run.
// The legacy "lastModified" field is dropped on save.
function saveManifest(manifest) {
  const manifestPath = getManifestPath();
  const files = {};
  for (const filePath of Object.keys(manifest.files).sort()) {
    const snippets = {};
    const fileSnippets = manifest.files[filePath].snippets;
    for (const name of Object.keys(fileSnippets).sort()) {
      snippets[name] = { outputs: fileSnippets[name].outputs, hash: fileSnippets[name].hash };
    }
    files[filePath] = { snippets };
  }
  const canonical = { version: manifest.version, files };
  fs.writeFileSync(manifestPath, JSON.stringify(canonical, null, 2) + "\n");
}

// Escape regex metacharacters so a snippet name can be used as a literal match in a RegExp.
function escapeRegExp(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

// Return the text captured between a snippet's ":snippet-start:" and
// ":snippet-end:" tags, or null when the snippet is absent. The name is
// anchored so a snippet named "foo" does not match a "foo-bar" block declared
// elsewhere in the same file.
function getSnippetSpan(content, snippetName) {
  const regex = new RegExp(`:snippet-start:\\s*${escapeRegExp(snippetName)}(?=\\s|$)([\\s\\S]*?):snippet-end:`, "g");
  const match = regex.exec(content);
  return match ? match[1] : null;
}

// Calculate a hash of snippet content for change detection. When filePath is
// given and the snippet pulls in dependencies whose paths are rewritten for a
// target docset, the rewrites are hashed too, so moving a dependency's output
// regenerates the snippet that includes it. The content of every copied file
// is hashed as well, so editing an image or code sample refreshes its copies.
// Snippets without rewrites hash only their span.
function hashSnippetContent(content, snippetName, filePath) {
  const span = getSnippetSpan(content, snippetName);
  if (span === null) return null;
  const hash = crypto.createHash("md5").update(span);
  if (filePath) {
    const { rewrites, copies } = resolveSnippetDependencies(filePath, content, snippetName);
    const entries = [];
    for (const [targetRoot, map] of rewrites) {
      for (const [from, to] of map) entries.push(`${targetRoot} ${from} -> ${to}`);
    }
    if (entries.length > 0) hash.update("\n" + entries.sort().join("\n"));
    const copiedSources = [...new Set(copies.map((c) => c.from))].sort();
    for (const source of copiedSources) hash.update(fs.readFileSync(source));
  }
  return hash.digest("hex").slice(0, 8);
}

// Directives whose argument is a file that must exist in the docset that
// builds the generated output. "input" and "output" are the file-backed
// sub-directives of io-code-block; written without an argument, their content
// is inline and nothing is resolved. code-block content is always inline.
const DEPENDENCY_DIRECTIVE_PATTERN = /^(\s*\.\.\s+(include|literalinclude|image|figure|input|output)::\s+)(\S+)\s*$/;
// Files pulled in with "include" and one of these extensions are parsed as
// RST, so their own nested includes need rewriting too. They are shared
// through their own snippet markers. Every other dependency, such as an image
// or a code sample, is displayed as-is and is copied byte for byte instead.
const SNIPPABLE_EXTENSIONS = new Set([".rst", ".txt"]);
// Grove output, which docsets reach through a code-examples/tested symlink
// into the shared content/code-examples/tested directory.
const GROVE_DOCS_PREFIX = "/code-examples/tested/";

// Return the docset source root of a git-root-relative path, for example
// "content/search/source" or "content/self-managed-search/current/source".
function getDocsetRoot(repoRelativePath) {
  const match = repoRelativePath.replace(/^\/+/, "").match(/^(content\/(?:[^/]+\/)+?source)\//);
  return match ? match[1] : null;
}

// Convert an absolute path inside a docset root to the "/"-prefixed form that
// include directives use.
function toDocsPath(root, absolutePath) {
  return "/" + path.relative(root, absolutePath).split(path.sep).join("/");
}

// Resolve the files a snippet pulls in through include, literalinclude,
// image, figure, and io-code-block input/output directives, for each docset
// the snippet is written to. A dependency is usable in a target docset when:
//   - a file already exists at the same docs path in the target, or
//   - it is pulled in with "include", is an .rst or .txt file, and its own
//     snippet block declares exactly one :snippet-output: in the target. The
//     directive is rewritten to the dependency's generated path, or
//   - it is any other file. It is copied byte for byte to the same docs path
//     in the target with the "-snippet-from-<source>" suffix, and the
//     directive is rewritten to the copy.
// Grove output is never copied: the target needs its code-examples/tested
// symlink instead.
// Returns { rewrites: Map<targetRoot, Map<literalPath, rewrittenPath>>,
//           problems: string[], dependencies: string[],
//           copies: { from, to, targetRoot }[] } where dependencies are the
// absolute paths of source files whose snippet outputs are used, and each
// copy maps an absolute source path to a git-root-relative destination.
function resolveSnippetDependencies(filePath, content, snippetName) {
  const result = { rewrites: new Map(), problems: [], dependencies: [], copies: [] };
  const span = getSnippetSpan(content, snippetName);
  if (span === null) return result;

  // Derived from the file rather than DEFAULT_START_DIRECTORY, because a
  // one-off run can point at any docset
  const sourceRoot = resolvePathFromGitRoot(
    getDocsetRoot(path.relative(getGitRoot(), filePath)) || DEFAULT_START_DIRECTORY
  );
  const sourceDocset = extractSourceDocset(filePath);
  const { outputs } = parseSnippetOutputs(content, path.basename(filePath));
  const targetRoots = [...new Set((outputs.get(snippetName) || []).map(getDocsetRoot).filter(Boolean))];
  const dependencies = new Set();
  const addProblem = (message) => result.problems.push(message);

  for (const line of span.split("\n")) {
    const match = line.match(DEPENDENCY_DIRECTIVE_PATTERN);
    if (!match) continue;
    const [, , directive, literal] = match;
    if (/^[a-z][a-z0-9+.-]*:\/\//i.test(literal)) continue;

    // A leading "/" is relative to the docset's source directory; anything
    // else is relative to the file containing the directive.
    const dependencyPath = literal.startsWith("/")
      ? path.join(sourceRoot, literal)
      : path.resolve(path.dirname(filePath), literal);
    const docsPath = toDocsPath(sourceRoot, dependencyPath);

    for (const targetRoot of targetRoots) {
      const setRewrite = (to) => {
        if (to === literal) return;
        if (!result.rewrites.has(targetRoot)) result.rewrites.set(targetRoot, new Map());
        result.rewrites.get(targetRoot).set(literal, to);
      };

      // Present at the same docs path, for example a shared includes
      // directory. A relative literal still needs the absolute form, because
      // the output lives in a different directory than the source.
      if (fs.existsSync(path.join(resolvePathFromGitRoot(targetRoot), docsPath))) {
        setRewrite(docsPath);
        continue;
      }

      const missing = `${snippetName}: ${directive} ${literal} is not available in ${targetRoot}`;
      if (docsPath.startsWith("/includes/extracts/")) {
        addProblem(`${missing}. Extracts resolve to YAML refs and cannot be shared with snippet markers. Move the content into an .rst include and wrap it in snippet markers.`);
        continue;
      }
      if (!fs.existsSync(dependencyPath)) {
        addProblem(`${missing}, and no file exists at ${path.relative(getGitRoot(), dependencyPath)}.`);
        continue;
      }
      if (docsPath.startsWith(GROVE_DOCS_PREFIX)) {
        // The link sits in <targetRoot>/code-examples, one level below the root
        const depth = path.relative(resolvePathFromGitRoot(targetRoot), resolvePathFromGitRoot("content")).split(path.sep).length + 1;
        addProblem(`${missing}. Grove output is shared through a symlink, not copied. Add it: mkdir -p ${targetRoot}/code-examples && ln -s ${"../".repeat(depth)}code-examples/tested ${targetRoot}/code-examples/tested`);
        continue;
      }
      if (directive !== "include" || !SNIPPABLE_EXTENSIONS.has(path.extname(dependencyPath))) {
        const copyPath = appendFromSuffix(path.join(targetRoot, docsPath), sourceDocset);
        // A file used twice in one snippet, such as by literalinclude and
        // io-code-block input, is copied once
        if (!result.copies.some((c) => c.to === copyPath)) {
          result.copies.push({ from: dependencyPath, to: copyPath, targetRoot });
        }
        setRewrite(toDocsPath(resolvePathFromGitRoot(targetRoot), resolvePathFromGitRoot(copyPath)));
        continue;
      }

      const dependencyContent = fs.readFileSync(dependencyPath, "utf8");
      const { outputs: dependencyOutputs } = parseSnippetOutputs(dependencyContent, path.basename(dependencyPath));
      const candidates = [...dependencyOutputs.values()].flat().filter((p) => getDocsetRoot(p) === targetRoot);
      if (candidates.length === 0) {
        addProblem(`${missing}. Wrap ${docsPath} in snippet markers with a :snippet-output: in ${targetRoot}.`);
        continue;
      }
      if (candidates.length > 1) {
        addProblem(`${snippetName}: cannot rewrite ${directive} ${literal} for ${targetRoot}, because ${docsPath} declares more than one :snippet-output: there. Declare one output per docset.`);
        continue;
      }
      const generated = resolvePathFromGitRoot(appendFromSuffix(candidates[0], sourceDocset));
      setRewrite(toDocsPath(resolvePathFromGitRoot(targetRoot), generated));
      dependencies.add(dependencyPath);
    }
  }

  result.dependencies = [...dependencies];
  return result;
}

// Return every file a snippet writes, as git-root-relative paths: its declared
// :snippet-output: paths with the suffix, followed by its copied dependencies.
// Recording copies as outputs lets --remove, orphan cleanup, and missing-output
// detection handle them like any other generated file.
function getSnippetOutputPaths(filePath, content, snippetName, declaredOutputs, sourceDocset) {
  const declared = (declaredOutputs.get(snippetName) || []).map((p) => appendFromSuffix(p, sourceDocset));
  const { copies } = resolveSnippetDependencies(filePath, content, snippetName);
  return [...new Set([...declared, ...copies.map((c) => c.to)])];
}

// Rewrite dependency paths in generated content for one target docset.
function applyDependencyRewrites(content, rewrites) {
  if (!rewrites || rewrites.size === 0) return content;
  return content
    .split("\n")
    .map((line) => {
      const match = line.match(DEPENDENCY_DIRECTIVE_PATTERN);
      if (!match || !rewrites.has(match[3])) return line;
      return `${match[1]}${rewrites.get(match[3])}`;
    })
    .join("\n");
}

// Return the dependencies of every snippet in a file that are not tracked in
// the manifest. An untracked dependency is never generated, so the rewritten
// directive would point at a file that does not exist.
function findUntrackedDependencies(filePath, content, manifest) {
  const untracked = new Set();
  for (const name of extractSnippetNames(content)) {
    for (const dependency of resolveSnippetDependencies(filePath, content, name).dependencies) {
      if (!manifest.files[getRelativePath(dependency)]) untracked.add(getRelativePath(dependency));
    }
  }
  return [...untracked].sort();
}

// Get relative path from docset source directory
function getRelativePath(absolutePath) {
  const sourceDir = resolvePathFromGitRoot(DEFAULT_START_DIRECTORY);
  return path.relative(sourceDir, absolutePath);
}

// Add a file to the manifest
function addFileToManifest(filePath) {
  const absolutePath = resolveStartDirectory(filePath);
  if (!fs.existsSync(absolutePath)) {
    console.error(`File not found: ${filePath}`);
    return false;
  }

  // getAllFiles filters these during traversal, but an explicit --add would
  // otherwise register a file that every later --sync silently skips.
  if (shouldIgnorePath(absolutePath)) {
    console.error(`Excluded path, not added: ${filePath}`);
    console.error(`  Paths matching ${IGNORE_PATH_PATTERNS.join(", ")} use a separate snippet system.`);
    return false;
  }

  const content = fs.readFileSync(absolutePath, "utf8");
  if (!content.includes(SNIPPET_MARKER)) {
    console.error(`File does not contain snippet markers: ${filePath}`);
    return false;
  }

  // Reject anything --sync and --validate would later flag as invalid, so a
  // file cannot be registered only to fail on every subsequent sync.
  const problems = describeSnippetOutputProblems(absolutePath);
  if (problems.length > 0) {
    console.error(`Invalid snippet markers in ${filePath}:`);
    problems.forEach((p) => console.error(`  ${p}`));
    return false;
  }

  const manifest = loadManifest();
  const relativePath = getRelativePath(absolutePath);
  const sourceFilename = path.basename(absolutePath);
  const sourceDocset = extractSourceDocset(absolutePath);
  const { outputs } = parseSnippetOutputs(content, sourceFilename);
  const snippetNames = extractSnippetNames(content);

  const snippets = {};
  for (const name of snippetNames) {
    snippets[name] = {
      outputs: getSnippetOutputPaths(absolutePath, content, name, outputs, sourceDocset),
      hash: hashSnippetContent(content, name, absolutePath),
    };
  }

  manifest.files[relativePath] = { snippets };

  saveManifest(manifest);
  console.log(`Added to manifest: ${relativePath}`);
  console.log(`  Snippets: ${[...snippetNames].join(", ")}`);
  const untracked = findUntrackedDependencies(absolutePath, content, manifest);
  if (untracked.length > 0) {
    console.log(`  ⚠ Untracked dependencies (run --add for each, or their outputs are never generated): ${untracked.join(", ")}`);
  }
  return true;
}

// Return every output path recorded in the manifest, skipping the snippets for
// which exclude(file, name) is true. A copied dependency can be shared by
// several snippets, so it is deleted only once no remaining snippet lists it.
function outputsInUse(manifest, exclude) {
  const inUse = new Set();
  for (const [file, info] of Object.entries(manifest.files)) {
    for (const [name, snippet] of Object.entries(info.snippets)) {
      if (!exclude(file, name)) snippet.outputs.forEach((p) => inUse.add(p));
    }
  }
  return inUse;
}

// Delete generated output files, reporting each one removed. Paths in keep
// are still used by another snippet and are left in place.
function deleteOutputFiles(outputPaths, keep = new Set()) {
  let deletedCount = 0;
  for (const outputPath of outputPaths) {
    if (keep.has(outputPath)) {
      console.log(`  Kept (still used by another snippet): ${outputPath}`);
      continue;
    }
    const absoluteOutputPath = resolvePathFromGitRoot(outputPath);
    if (fs.existsSync(absoluteOutputPath)) {
      fs.unlinkSync(absoluteOutputPath);
      console.log(`  Deleted: ${outputPath}`);
      deletedCount++;
    }
  }
  return deletedCount;
}

// Remove a file from the manifest
function removeFileFromManifest(filePath) {
  const manifest = loadManifest();
  const absolutePath = resolveStartDirectory(filePath);
  const relativePath = getRelativePath(absolutePath);

  if (!manifest.files[relativePath]) {
    console.error(`File not in manifest: ${relativePath}`);
    return false;
  }

  // Collect output files to delete
  const outputFiles = [];
  for (const [snippetName, snippetInfo] of Object.entries(manifest.files[relativePath].snippets)) {
    for (const outputPath of snippetInfo.outputs) {
      outputFiles.push(outputPath);
    }
  }

  const deletedCount = deleteOutputFiles(
    outputFiles,
    outputsInUse(manifest, (file) => file === relativePath)
  );

  const snippetCount = Object.keys(manifest.files[relativePath].snippets).length;
  delete manifest.files[relativePath];
  saveManifest(manifest);
  console.log(`Removed from manifest: ${relativePath} (${snippetCount} snippet${snippetCount !== 1 ? 's' : ''}, ${deletedCount} output file${deletedCount !== 1 ? 's' : ''} deleted)`);
  return true;
}

// List all monitored files
function listMonitoredFiles() {
  const manifest = loadManifest();
  const files = Object.keys(manifest.files);

  if (files.length === 0) {
    console.log("No files are currently monitored.");
    console.log(`Use --add <file> or --register <directory> to add files.`);
    return;
  }

  console.log(`Monitored files (${files.length}):\n`);
  for (const file of files.sort()) {
    const info = manifest.files[file];
    console.log(`  ${file}`);
    for (const [name, snippet] of Object.entries(info.snippets)) {
      console.log(`    └─ ${name} (hash: ${snippet.hash})`);
      for (const output of snippet.outputs) {
        console.log(`       → ${output}`);
      }
    }
  }
}

// Initialize an empty manifest
function initManifest() {
  const manifestPath = getManifestPath();
  if (fs.existsSync(manifestPath)) {
    console.log(`Manifest already exists: ${manifestPath}`);
    console.log("Use --reset to clear and reinitialize.");
    return false;
  }

  const manifest = { version: 1, files: {} };
  saveManifest(manifest);
  console.log(`✓ Created empty manifest: ${manifestPath}`);
  return true;
}

// Reset (clear) the manifest
function resetManifest() {
  const manifestPath = getManifestPath();
  const manifest = { version: 1, files: {} };
  saveManifest(manifest);
  console.log(`✓ Reset manifest: ${manifestPath}`);
  console.log("All monitored files have been cleared.");
  return true;
}

// Validate manifest integrity (check that files exist and hashes match)
function validateManifest() {
  const manifest = loadManifest();
  const files = Object.keys(manifest.files);

  if (files.length === 0) {
    console.log("Manifest is empty. Nothing to validate.");
    return true;
  }

  console.log(`Validating ${files.length} monitored file(s)...\n`);

  let errors = 0;
  let warnings = 0;
  let valid = 0;

  for (const relativePath of files.sort()) {
    const absolutePath = resolvePathFromGitRoot(path.join(DEFAULT_START_DIRECTORY, relativePath));
    const fileInfo = manifest.files[relativePath];

    // Check if file exists
    if (!fs.existsSync(absolutePath)) {
      console.log(`  ✗ Missing: ${relativePath}`);
      errors++;
      continue;
    }

    // Malformed markers are an error, not something --sync can repair
    const problems = describeSnippetOutputProblems(absolutePath);
    if (problems.length > 0) {
      console.log(`  ✗ Invalid: ${relativePath}`);
      problems.forEach((p) => console.log(`      ${p}`));
      errors++;
      continue;
    }

    const content = fs.readFileSync(absolutePath, "utf8");
    const sourceFilename = path.basename(absolutePath);
    const sourceDocset = extractSourceDocset(absolutePath);
    const { outputs: declaredOutputs } = parseSnippetOutputs(content, sourceFilename);
    const outputsFor = (name) =>
      getSnippetOutputPaths(absolutePath, content, name, declaredOutputs, sourceDocset);

    let hashMismatch = false;
    const removedSnippets = [];
    const missingOutputs = [];
    const staleOutputs = [];

    // Check each snippet's hash, that its recorded outputs are still declared
    // in the source, and that its output files still exist
    for (const [name, snippet] of Object.entries(fileInfo.snippets)) {
      const currentHash = hashSnippetContent(content, name, absolutePath);
      if (currentHash === null) {
        removedSnippets.push(name);
        continue;
      }
      if (currentHash !== snippet.hash) {
        hashMismatch = true;
      }
      const declared = outputsFor(name);
      for (const outputPath of snippet.outputs) {
        if (!declared.includes(outputPath)) {
          staleOutputs.push(outputPath);
        }
      }
      for (const outputPath of declared) {
        if (!fs.existsSync(resolvePathFromGitRoot(outputPath))) {
          missingOutputs.push(outputPath);
        }
      }
    }

    // Snippets present in the source but absent from the manifest
    const addedSnippets = [...extractSnippetNames(content)].filter(
      (name) => !fileInfo.snippets[name]
    );
    const untrackedDependencies = findUntrackedDependencies(absolutePath, content, manifest);

    if (untrackedDependencies.length > 0) {
      console.log(`  ⚠ Untracked dependencies: ${relativePath} (${untrackedDependencies.join(", ")}; run --add for each)`);
      warnings++;
    } else if (removedSnippets.length > 0) {
      console.log(`  ⚠ Orphaned outputs: ${relativePath} (snippets removed from source: ${removedSnippets.join(", ")}; run --sync to delete)`);
      warnings++;
    } else if (addedSnippets.length > 0) {
      console.log(`  ⚠ Untracked snippet(s): ${relativePath} (${addedSnippets.join(", ")}; run --sync to add)`);
      warnings++;
    } else if (staleOutputs.length > 0) {
      console.log(`  ⚠ Output path changed: ${relativePath} (${staleOutputs.join(", ")} no longer declared; run --sync to delete)`);
      warnings++;
    } else if (missingOutputs.length > 0) {
      console.log(`  ⚠ Missing output(s): ${relativePath} (${missingOutputs.join(", ")}; run --sync to regenerate)`);
      warnings++;
    } else if (hashMismatch) {
      console.log(`  ⚠ Out of sync: ${relativePath} (run --sync to update)`);
      warnings++;
    } else {
      console.log(`  ✓ Valid: ${relativePath}`);
      valid++;
    }
  }

  console.log(`\nValidation complete:`);
  console.log(`  ${valid} valid, ${warnings} out of sync, ${errors} missing or invalid`);

  return errors === 0;
}

// Register all snippet files in a directory.
// Returns { added, skipped } counts.
function registerDirectory(dirPath) {
  const absolutePath = resolveStartDirectory(dirPath);
  if (!fs.existsSync(absolutePath)) {
    console.error(`Directory not found: ${dirPath}`);
    return { added: 0, skipped: 1 };
  }

  const isDir = fs.statSync(absolutePath).isDirectory();
  if (!isDir) {
    console.error(`Not a directory: ${dirPath}`);
    return { added: 0, skipped: 1 };
  }

  const allFiles = getAllFiles(absolutePath, IGNORE_PATTERNS);
  const markedFiles = allFiles.filter((f) => {
    try {
      return fs.readFileSync(f, "utf8").includes(SNIPPET_MARKER);
    } catch {
      return false;
    }
  });

  let added = 0;
  let skipped = 0;
  for (const file of markedFiles) {
    if (addFileToManifest(file)) {
      added++;
    } else {
      skipped++;
    }
  }

  console.log(`\nRegistered ${added} file(s) from ${dirPath}`);
  if (skipped > 0) {
    console.error(`${skipped} file(s) skipped because of invalid snippet markers.`);
  }
  return { added, skipped };
}

// Sync monitored files - regenerate only changed snippets
async function syncMonitoredFiles() {
  const manifest = loadManifest();
  const files = Object.keys(manifest.files);

  if (files.length === 0) {
    console.log("No files are monitored. Use --add or --register first.");
    return;
  }

  console.log(`Checking ${files.length} monitored file(s) for changes...\n`);

  const outputDirectory = fs.mkdtempSync(path.join(os.tmpdir(), "snip-"));
  let changedCount = 0;
  let totalWritten = 0;
  let totalDeleted = 0;
  let invalidCount = 0;
  let failedCount = 0;

  for (const relativePath of files) {
    const absolutePath = resolvePathFromGitRoot(path.join(DEFAULT_START_DIRECTORY, relativePath));

    if (!fs.existsSync(absolutePath)) {
      console.log(`  ⚠ File missing: ${relativePath}`);
      continue;
    }

    // Skip files whose markers are malformed rather than generating bad outputs
    const problems = describeSnippetOutputProblems(absolutePath);
    if (problems.length > 0) {
      console.log(`  ✗ Invalid: ${relativePath}`);
      problems.forEach((p) => console.log(`      ${p}`));
      invalidCount++;
      continue;
    }

    const content = fs.readFileSync(absolutePath, "utf8");
    const fileInfo = manifest.files[relativePath];
    const sourceFilename = path.basename(absolutePath);
    const sourceDocset = extractSourceDocset(absolutePath);
    const { outputs: declaredOutputs } = parseSnippetOutputs(content, sourceFilename);
    const outputsFor = (name) =>
      getSnippetOutputPaths(absolutePath, content, name, declaredOutputs, sourceDocset);

    const untrackedDependencies = findUntrackedDependencies(absolutePath, content, manifest);
    if (untrackedDependencies.length > 0) {
      console.log(`  ⚠ Untracked dependencies: ${relativePath} (${untrackedDependencies.join(", ")}; run --add for each, or the rewritten includes point at files that are never generated)`);
    }

    let fileChanged = false;
    const removedSnippets = [];
    // Recorded so a failed Bluehawk run can be rolled back, leaving the
    // manifest describing what is actually on disk
    const hashesBefore = new Map(
      Object.entries(fileInfo.snippets).map(([name, snippet]) => [name, snippet.hash])
    );

    // Check each snippet for changes. A null hash means the snippet is gone
    // from the source file, leaving its generated outputs orphaned.
    for (const [name, snippet] of Object.entries(fileInfo.snippets)) {
      const currentHash = hashSnippetContent(content, name, absolutePath);
      if (currentHash === null) {
        removedSnippets.push(name);
        continue;
      }
      if (currentHash !== snippet.hash) {
        fileChanged = true;
        snippet.hash = currentHash;
      }
      // Delete outputs the source no longer declares, e.g. after a
      // ":snippet-output:" path is renamed
      const declared = outputsFor(name);
      const stale = snippet.outputs.filter((p) => !declared.includes(p));
      if (stale.length > 0) {
        console.log(`  ⚠ Output path changed: ${relativePath} (${name})`);
        totalDeleted += deleteOutputFiles(
          stale,
          outputsInUse(manifest, (file, other) => file === relativePath && other === name)
        );
        snippet.outputs = declared;
        fileChanged = true;
      }
      // Regenerate when an output was deleted even though the source is unchanged
      const outputMissing = snippet.outputs.some(
        (outputPath) => !fs.existsSync(resolvePathFromGitRoot(outputPath))
      );
      if (outputMissing) {
        fileChanged = true;
      }
    }

    // Drop snippets that no longer exist and delete their output files
    for (const name of removedSnippets) {
      console.log(`  ⚠ Removed from source: ${relativePath} (${name})`);
      totalDeleted += deleteOutputFiles(
        fileInfo.snippets[name].outputs,
        outputsInUse(manifest, (file, other) => file === relativePath && other === name)
      );
      delete fileInfo.snippets[name];
    }

    // Track snippets added to the source since the last sync
    for (const name of extractSnippetNames(content)) {
      if (fileInfo.snippets[name]) continue;
      console.log(`  ⚠ Added to source: ${relativePath} (${name})`);
      fileInfo.snippets[name] = {
        outputs: outputsFor(name),
        hash: hashSnippetContent(content, name, absolutePath),
      };
      fileChanged = true;
    }

    if (fileChanged) {
      const written = snipFile(absolutePath, outputDirectory, sourceDocset);
      // A failed run leaves nothing generated, so roll back the recorded
      // hashes to keep the file marked out of sync for the next run
      if (written === null) {
        console.log(`  ✗ Failed: ${relativePath}`);
        for (const name of Object.keys(fileInfo.snippets)) {
          if (hashesBefore.has(name)) {
            fileInfo.snippets[name].hash = hashesBefore.get(name);
          } else {
            delete fileInfo.snippets[name];
          }
        }
        failedCount++;
        fileChanged = false;
      } else {
        changedCount++;
        console.log(`  ✓ Changed: ${relativePath}`);
        totalWritten += written;
      }
    }

    // A file with no snippets left is no longer a snippet source
    if (Object.keys(fileInfo.snippets).length === 0) {
      delete manifest.files[relativePath];
      console.log(`  ⚠ No snippets remain in ${relativePath}; removed from manifest`);
    }
  }

  // Clean up temp directory
  fs.rmSync(outputDirectory, { recursive: true, force: true });

  saveManifest(manifest);

  console.log(`\nSync complete: ${changedCount} file(s) changed, ${totalWritten} snippet(s) written, ${totalDeleted} orphaned output(s) deleted.`);

  if (invalidCount > 0) {
    console.error(`\n${invalidCount} file(s) skipped because of invalid snippet markers.`);
    process.exitCode = 1;
  }

  if (failedCount > 0) {
    console.error(`\n${failedCount} file(s) failed to generate. Re-run --sync after fixing the errors above.`);
    process.exitCode = 1;
  }
}

// -------------------- END MANIFEST FUNCTIONS --------------------

// Run `bluehawk snip` for a single file. Each snippet must have a
// ":snippet-output:" tag declaring its destination path(s). The "-snippet-from-<source>"
// suffix is automatically appended to each output filename.
// Returns the number of files written, or null when Bluehawk itself failed.
function snipFile(filePath, outputDirectory, sourceDocset) {
  fs.mkdirSync(outputDirectory, { recursive: true });

  const result = spawnSync(
    "bluehawk",
    ["snip", "--output", outputDirectory, filePath],
    { encoding: "utf-8" }
  );

  if (result.status !== 0) {
    console.error(`Failed to snip ${filePath}:\n${result.stderr}`);
    return null;
  }

  // Bluehawk emits one "wrote" line per output file.
  const writtenPaths = parseWrittenPaths(result.stdout);
  const sourceFilename = path.basename(filePath);
  const sourceRelativePath = path.relative(resolvePathFromGitRoot("."), filePath);
  const sourceContent = fs.readFileSync(filePath, "utf8");
  const { outputs: customOutputs } = parseSnippetOutputs(sourceContent, sourceFilename);
  let copiedCount = 0;

  writtenPaths.forEach((writtenPath) => {
    const snippetName = extractSnippetName(writtenPath);
    const customPaths = snippetName ? customOutputs.get(snippetName) : null;

    if (customPaths && customPaths.length > 0) {
      const { content: generatedContent, removedLabels } = formatGeneratedSnippet(
        fs.readFileSync(writtenPath, "utf8"),
        sourceRelativePath
      );
      if (removedLabels.length > 0) {
        console.warn(
          `  ⚠ Ref label(s) in snippet "${snippetName}" of ${sourceRelativePath} not copied to output: ${removedLabels.join(", ")}. Move labels outside the :snippet-start:/:snippet-end: block.`
        );
      }
      // Dependency paths can differ per target docset, so each target gets
      // its own rewritten copy
      const { rewrites, copies } = resolveSnippetDependencies(filePath, sourceContent, snippetName);
      for (const customPath of customPaths) {
        // Append "-snippet-from-<source>" suffix to the output path
        const targetPath = resolvePathFromGitRoot(appendFromSuffix(customPath, sourceDocset));
        fs.mkdirSync(path.dirname(targetPath), { recursive: true });
        fs.writeFileSync(targetPath, applyDependencyRewrites(generatedContent, rewrites.get(getDocsetRoot(customPath))));
        console.log(`  -> ${path.relative(resolvePathFromGitRoot("."), targetPath)}`);
        copiedCount++;
      }
      // Images and code samples are copied verbatim, so they carry no
      // generated-file header and stay usable by literalinclude options
      for (const copy of copies) {
        const destination = resolvePathFromGitRoot(copy.to);
        fs.mkdirSync(path.dirname(destination), { recursive: true });
        fs.copyFileSync(copy.from, destination);
        console.log(`  -> ${copy.to} (copied from ${path.relative(getGitRoot(), copy.from)})`);
      }
    }
    // Always clean up intermediate Bluehawk output
    fs.unlinkSync(writtenPath);
  });

  return copiedCount;
}

function printUsage() {
  console.log(`
Usage: npm run snip [-- <options>]

Options:
  --sync                    Check monitored files and regenerate changed snippets
  --add <file>              Add a file to snippet monitoring
  --remove <file>           Remove file from manifest and delete output files
  --register <directory>    Bulk-register all files with snippets in a directory
  --list                    List all monitored files and their outputs
  --init                    Create an empty manifest file
  --reset                   Clear the manifest (remove all monitored files)
  --validate                Check manifest integrity (files exist, hashes match)
  --help                    Show this help message

Without options, runs in interactive mode to process files directly.
`);
}

async function main() {
  const args = process.argv.slice(2);

  // Handle CLI options
  if (args.includes("--help") || args.includes("-h")) {
    printUsage();
    process.exit(0);
  }

  if (args.includes("--list")) {
    listMonitoredFiles();
    process.exit(0);
  }

  if (args.includes("--init")) {
    const created = initManifest();
    process.exit(created ? 0 : 1);
  }

  if (args.includes("--reset")) {
    resetManifest();
    process.exit(0);
  }

  if (args.includes("--validate")) {
    const valid = validateManifest();
    process.exit(valid ? 0 : 1);
  }

  if (args.includes("--sync")) {
    if (!isBluehawkInstalled()) process.exit(1);
    await syncMonitoredFiles();
    process.exit(process.exitCode ?? 0);
  }

  const addIndex = args.indexOf("--add");
  if (addIndex !== -1) {
    const filePath = args[addIndex + 1];
    if (!filePath) {
      console.error("Error: --add requires a file path");
      process.exit(1);
    }
    const added = addFileToManifest(filePath);
    process.exit(added ? 0 : 1);
  }

  const removeIndex = args.indexOf("--remove");
  if (removeIndex !== -1) {
    const filePath = args[removeIndex + 1];
    if (!filePath) {
      console.error("Error: --remove requires a file path");
      process.exit(1);
    }
    const removed = removeFileFromManifest(filePath);
    process.exit(removed ? 0 : 1);
  }

  const registerIndex = args.indexOf("--register");
  if (registerIndex !== -1) {
    const dirPath = args[registerIndex + 1];
    if (!dirPath) {
      console.error("Error: --register requires a directory path");
      process.exit(1);
    }
    const { skipped } = registerDirectory(dirPath);
    process.exit(skipped > 0 ? 1 : 0);
  }

  // Default: interactive mode (original behavior)
  if (!isBluehawkInstalled()) {
    process.exit(1);
  }

  const startDirectoryInput = await promptDirectory(
    "Enter the file or directory to generate snippets from",
    DEFAULT_START_DIRECTORY
  );

  const startPath = resolveStartDirectory(startDirectoryInput);

  if (!fs.existsSync(startPath)) {
    console.error(`Start path does not exist: ${startPath}`);
    process.exit(1);
  }

  // Accept either a single file or a directory. getAllFiles applies
  // IGNORE_PATH_PATTERNS itself; a single file bypasses it, so check here.
  const isDirectory = fs.statSync(startPath).isDirectory();
  if (!isDirectory && shouldIgnorePath(startPath)) {
    console.error(`Excluded path: ${startPath}`);
    console.error(`  Paths matching ${IGNORE_PATH_PATTERNS.join(", ")} use a separate snippet system.`);
    process.exit(1);
  }
  const allFiles = isDirectory ? getAllFiles(startPath, IGNORE_PATTERNS) : [startPath];

  console.log(`Processing ${isDirectory ? "files in" : "file"} ${startPath}`);

  const markedFiles = allFiles.filter((filePath) => {
    try {
      return fs.readFileSync(filePath, "utf8").includes(SNIPPET_MARKER);
    } catch {
      return false;
    }
  });

  if (markedFiles.length === 0) {
    console.log(`No files found containing "${SNIPPET_MARKER}"`);
    process.exit(0);
  }

  // Apply the same marker validation as --add, --sync, and --validate. Routed
  // through describeSnippetOutputProblems so every entry point reports an
  // identical set of problems.
  const errors = [];
  for (const filePath of markedFiles) {
    for (const problem of describeSnippetOutputProblems(filePath)) {
      errors.push(`${filePath}: ${problem}`);
    }
  }

  if (errors.length > 0) {
    console.error("Error: Snippet validation failed.\n");
    errors.forEach((e) => console.error(`  ${e}`));
    process.exit(1);
  }

  // Use a temp directory for Bluehawk's intermediate output
  const outputDirectory = fs.mkdtempSync(path.join(os.tmpdir(), "snip-"));

  let totalWritten = 0;
  let failedCount = 0;
  for (const filePath of markedFiles) {
    const sourceDocset = extractSourceDocset(filePath);
    console.log(`\nSnipping ${path.relative(resolvePathFromGitRoot("."), filePath)} (source: ${sourceDocset})`);
    const written = snipFile(filePath, outputDirectory, sourceDocset);
    if (written === null) {
      failedCount++;
    } else {
      totalWritten += written;
    }
  }

  // Clean up temp directory
  fs.rmSync(outputDirectory, { recursive: true, force: true });

  console.log(`\nScanned ${allFiles.length} file(s); ${markedFiles.length} contained "${SNIPPET_MARKER}"`);
  console.log(`Wrote ${totalWritten} snippet file(s) with "-snippet-from-<source>" suffix`);

  if (failedCount > 0) {
    console.error(`${failedCount} file(s) failed to generate.`);
    process.exitCode = 1;
  }
}

main().catch((err) => {
  console.error(err.message);
  process.exit(1);
});
