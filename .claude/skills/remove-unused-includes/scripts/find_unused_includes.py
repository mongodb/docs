#!/usr/bin/env python3
"""List unused includes files in ONE docs version directory (read-only).

An "includes file" is any file under a directory named `includes` inside the
version's source/ directory. A file is "unused" when nothing in the same version
references it, using the same rules as the Snooty parser
(docs-platform/snooty-parser/snooty):

  include         resolved by slug against the version's page map. The argument has
                  its .txt/.rst/.yaml extension and leading "/" stripped. Paths are
                  never resolved relative to the referencing file.
                  Giza YAML maps to generated pages:
                    includes/steps-X.yaml        -> includes/steps/X.rst
                    includes/extracts-X.yaml     -> includes/extracts/<ref>.rst
                    includes/release-X.yaml      -> includes/release/<ref>.rst
                  (refs starting with "_" generate no page).
  literalinclude, input, output, figure, image, atf-image
                  "/x" resolves from the source root; "x" resolves relative to the
                  referencing file; there is no fallback.
  giza inherit    `file:` entries in YAML source:/inherit: stanzas, matched by
                  basename within the version.

Directives inside comments, code-blocks and "::" literal blocks do not count.

Anything else in the repo that names a file keeps it out of the SAFE group: every
snooty.toml, other projects and versions, CI, tooling, and direct GitHub links. A
mention of a directory (for example a sample-app URL constant) protects every file
beneath it.

Labels: Snooty registers labels only from .txt pages (after includes are expanded), so
a label in an include that nothing includes is in no build and no published inventory,
and deleting the file cannot change where any :ref: resolves. A file that defines a
label (".. _name:") is still kept out of SAFE when some reference to that label
resolves NOWHERE today: no page in the referencing file's own version defines it and
no published intersphinx inventory listed in that version's snooty.toml has it. That
is a broken link whose only definition sits in an unused file. References are :ref:,
:std:ref:, :numref: or :std:label: roles in any project or version, and
"#std-label-name" link fragments in MDX, redirects, or platform code. Inventories are
downloaded (cached for a day); an inventory that cannot be fetched keeps the file.
This script never modifies or deletes anything.

Usage:
  find_unused_includes.py <version-dir> [--json OUT.json] [--paths-only]
    <version-dir>  e.g. manual/upcoming, atlas, content/golang/current
"""
import argparse
import collections
import json
import os
import posixpath
import re
import subprocess
import sys

try:
    import tomllib
except ImportError:  # Python < 3.11
    tomllib = None

TEXT_EXT = {".txt", ".rst", ".yaml"}
MENTION_EXT = TEXT_EXT | {".yml", ".md", ".mdx", ".toml", ".json", ".py", ".js", ".ts", ".sh"}
KNOWN_SUFFIX = (".txt", ".rst", ".yaml", ".ast")
DIRECTIVES = "include|literalinclude|sharedinclude|input|output|figure|image|atf-image"
LIST_PREFIX = r"(?:(?:[-*+]|#\.|\d+\.|[a-zA-Z]\.|\(\w+\))\s+)*"  # "- ", "#. ", "* - ", "a. " before a directive
DIR_RE = re.compile(r"^(\s*" + LIST_PREFIX + r")\.\.\s+(%s)\s?::\s*(.*?)\s*$" % DIRECTIVES)
ANY_DIRECTIVE_RE = re.compile(r"^\s*" + LIST_PREFIX + r"\.\.\s+[\w:.+-]+\s?::")
COMMENT_RE = re.compile(r"^(\s*)\.\.(\s.*)?$")
CODE_DIRECTIVES = re.compile(r"^\s*\.\.\s+(code-block|code|sourcecode|cc-code|literal)::")
CONST_RE = re.compile(r"\{\+([\w-]+)\+\}")
DYNAMIC_RE = re.compile(r"\{\{.*?\}\}")
DYNAMIC_VAR_RE = re.compile(r"\{\{([\w-]+)\}\}")
MENTION_RE = re.compile(r"[\w./@+\-]*includes/[\w./@+\-]*\w")
YAML_FILE_RE = re.compile(r"^\s+file:\s*['\"]?([\w.\-]+\.yaml)['\"]?\s*$")
# Label definitions and label references. Labels compare case-insensitively with runs of
# whitespace collapsed, as Snooty does.
LABEL_DEF_RE = re.compile(r"^[ \t]*\.\.[ \t]+_([^_:\n][^:\n]*?):[ \t]*$", re.M)
LABEL_ROLE_RE = re.compile(r":(?:std:)?(?:ref|numref|label):`([^`]+)`", re.S)
# Only a "#std-label-name" URL fragment is a link. 'id="std-label-name"' is a definition.
LABEL_ANCHOR_RE = re.compile(r"#std-label-([\w.+-]+)")
YAML_REF_RE = re.compile(r"^ref:\s*['\"]?([^'\"\s]+)['\"]?\s*$")
SKIP_DIRS = {"node_modules", ".git", ".next", "worktrees", "__pycache__"}
# Policy: trees that are never proposed for deletion, keyed by project (the directory under
# content/). Paths are relative to the version's source/. An entry without glob characters
# is a directory: it protects every file beneath it. An entry with * or ? is a glob matched
# against the whole path, where * and ? stay within one path segment and ** crosses
# directories. "includes/examples/*" protects files directly in includes/examples/ but not
# files in its subdirectories.
# These files land in the
# "protected tree" REVIEW group when nothing references them. This check runs before the
# mention checks, so a protected file is always reported as protected.
#
# TODO (revisit): manual's includes/generated/ holds generated sample apps (CSFLE and
# Queryable Encryption tutorials) that look unused to the audit but are tooling-written and
# partly linked on GitHub. Some of these files may be safe to delete, but we have not
# verified which, so for now none are. Investigate how they are generated and linked, then
# narrow or remove this entry.
#
# atlas-operator's includes/generated-crds/ is also generated (CRD reference docs), so no
# file under it is ever proposed for deletion either. So is atlas's includes/command/ (Atlas CLI
# command reference, regenerated by the atlas-cli-release skill).
#
# includes/examples/* in atlas-cli and atlas: API example scripts (atlas-api-*.sh and
# <operation>-preview-default.sh) that content/tools/atlas-cli-commands-toc/
# generate-cli-commands.ts (copyExamplesFromGit) copies from the mongodb-atlas-cli repo's
# docs/command/includes/ at each release, into atlas-cli/{upcoming,current} and atlas. A
# version promotion carries them into archived atlas-cli versions. The upstream directory is
# flat, so the generator only writes files directly in includes/examples/. The copy never
# deletes old examples, so stale ones look unused; protect them until the generator's
# output is cleaned up deliberately. atlas's includes/examples/sp-agg-source/ is
# hand-written (Atlas Stream Processing examples) and stays auditable.
PROTECTED_TREES = {
    "manual": ["includes/generated"],
    "atlas-operator": ["includes/generated-crds"],
    "atlas": ["includes/command", "includes/examples/*"],
    "atlas-cli": ["includes/examples/*"],
}

# The skill's own docs mention example paths; never count them as references.
SELF_DIR = ".claude/skills/remove-unused-includes"
# content/ is the source of truth. content-mdx/ is generated from it by the MDX migration
# (and mostly untracked), so it is never scanned: its mentions and refs mirror content/,
# can be stale, and would make results depend on whose working tree runs the audit.
SKIP_TREES = ("content-mdx/",)
# Files outside the version's source/ are scanned repo-wide. These extensions are read as text.
REPO_EXT = MENTION_EXT | {".html", ".cfg", ".ini", ".yml", ".mjs", ".cjs", ".tsx", ".jsx", ".go", ".cs", ".java", ".rb", ".php"}


def repo_files(repo_root):
    """Every file in the repo (tracked and untracked, not ignored), repo-relative."""
    try:
        out = subprocess.run(["git", "-C", repo_root, "ls-files", "-z", "--cached", "--others", "--exclude-standard"],
                             capture_output=True, check=True).stdout.decode("utf-8", "replace")
        return [x for x in out.split("\0") if x]
    except (OSError, subprocess.CalledProcessError):
        res = []
        for base, dirs, files in os.walk(repo_root):
            dirs[:] = [d for d in dirs if d not in SKIP_DIRS]
            res += [os.path.relpath(os.path.join(base, fn), repo_root) for fn in files]
        return res


REPL_ENTRY_RE = re.compile(r"^(\s+)([\w-]+):\s*(.*?)\s*$")


def parse_replacements(text):
    """Map each giza replacement variable to the set of values it takes anywhere in this YAML file.

    A file holds many documents (separated by ---), and an entry that inherits from a template
    often overrides the template's values. Taking the union over the whole file counts every
    value as a use, which keeps files in use when in doubt.
    """
    out = collections.defaultdict(set)
    in_block, block_indent = False, 0
    for line in text.split("\n"):
        if re.match(r"^\s*replacement:\s*$", line):
            in_block, block_indent = True, len(line) - len(line.lstrip())
            continue
        if not in_block:
            continue
        if not line.strip():
            continue
        if len(line) - len(line.lstrip()) <= block_indent:
            in_block = False
            continue
        m = REPL_ENTRY_RE.match(line)
        if m:
            val = m.group(3).strip().strip("'\"")
            out[m.group(2)].add(val)
    return out


def expand_vars(arg, repl, limit=500):
    """Substitute every {{var}} in arg with each combination of its values. None if a variable
    has no value in repl, or if there would be too many combinations."""
    names = DYNAMIC_VAR_RE.findall(arg)
    if not names or any(n not in repl for n in names):
        return None
    results = [arg]
    for n in dict.fromkeys(names):
        results = [r.replace("{{" + n + "}}", v) for r in results for v in sorted(repl[n])]
        if len(results) > limit:
            return None
    return [r.strip().strip("'\"") for r in results]


def norm_label(s):
    return " ".join(s.split()).lower()


def label_refs_in(text):
    """Yield (normalized label, line number) for every label reference in text."""
    if ":ref:" in text or ":numref:" in text or ":label:" in text:
        for m in LABEL_ROLE_RE.finditer(text):
            body = m.group(1)
            inner = re.search(r"<([^<>]+)>\s*$", body)
            target = (inner.group(1) if inner else body).strip().lstrip("~!")
            yield norm_label(target), text.count("\n", 0, m.start()) + 1
    if "#std-label-" in text:
        for m in LABEL_ANCHOR_RE.finditer(text):
            yield norm_label(m.group(1)), text.count("\n", 0, m.start()) + 1


INVENTORY_CACHE = os.path.expanduser("~/.cache/docs-mongodb-internal/remove-unused-includes/inventories")
INVENTORY_TTL = 24 * 3600
_inventories = {}  # url -> set of normalized std:label names, or None when unavailable


def inventory_labels(url, offline=False):
    """Return the std:label names in a published intersphinx inventory (objects.inv).

    Downloads each URL at most once per day (cached on disk) and returns None when the
    inventory cannot be fetched or parsed, or when offline is set and nothing is cached.
    Callers treat None as "cannot verify", which keeps the file out of SAFE.
    """
    if url in _inventories:
        return _inventories[url]
    import hashlib
    import time
    import urllib.request
    import zlib
    path = os.path.join(INVENTORY_CACHE, hashlib.sha1(url.encode()).hexdigest() + ".inv")
    raw = None
    try:
        if os.path.exists(path) and (offline or time.time() - os.path.getmtime(path) < INVENTORY_TTL):
            with open(path, "rb") as fh:
                raw = fh.read()
        elif not offline:
            req = urllib.request.Request(url, headers={"User-Agent": "docs-unused-includes-audit"})
            raw = urllib.request.urlopen(req, timeout=20).read()
            os.makedirs(INVENTORY_CACHE, exist_ok=True)
            with open(path, "wb") as fh:
                fh.write(raw)
    except Exception:
        raw = None
    labels = None
    if raw and raw.startswith(b"# Sphinx inventory version 2"):
        try:
            body = zlib.decompress(raw.split(b"\n", 4)[4]).decode("utf-8", "replace")
            labels = set()
            for row in body.splitlines():
                parts = row.split(" ", 2)
                if len(parts) >= 2 and parts[1] == "std:label":
                    labels.add(norm_label(parts[0]))
        except Exception:
            labels = None
    _inventories[url] = labels
    return labels


def indent_of(s):
    return len(s) - len(s.lstrip(" \t"))


def clean_slug(s):
    s = s.strip("/")
    root, ext = os.path.splitext(s)
    return root if ext in KNOWN_SUFFIX else s


def scan(text):
    """Yield (lineno, directive, argument, skipped_reason or None)."""
    lines = text.split("\n")
    n = len(lines)
    opaque_base = opaque_kind = None
    for i, line in enumerate(lines):
        if not line.strip():
            continue
        ind = indent_of(line)
        if opaque_base is not None:
            if ind > opaque_base:
                m = DIR_RE.match(line)
                if m:
                    yield (i + 1, m.group(2), m.group(3), opaque_kind)
                continue
            opaque_base = None
        m = DIR_RE.match(line)
        if m:
            arg = m.group(3)
            if not arg:  # argument may sit on the next line
                for j in range(i + 1, min(i + 3, n)):
                    nxt = lines[j]
                    if nxt.strip():
                        if indent_of(nxt) > ind and not nxt.strip().startswith(":"):
                            arg = nxt.strip()
                        break
            yield (i + 1, m.group(2), arg, None)
            continue
        if CODE_DIRECTIVES.match(line):
            opaque_base, opaque_kind = ind, "code-block"
            continue
        if ANY_DIRECTIVE_RE.match(line):
            continue
        s = line.strip()
        if s.startswith((".. _", ".. |", ".. [")):
            continue
        if COMMENT_RE.match(line):
            # A commented-out directive often sits on the comment's own line:
            # ".. .. include:: /includes/x.rst" or "..      .. include:: ...". Peel off each
            # leading ".." and report a directive found there, marked as inside a comment.
            rest = line
            while True:
                mc = re.match(r"^(\s*)\.\.(\s+)(?=\S)", rest)
                if not mc:
                    break
                rest = " " * len(mc.group(0)) + rest[len(mc.group(0)):]
                md = DIR_RE.match(rest)
                if md:
                    yield (i + 1, md.group(2), md.group(3), "comment")
                    break
            opaque_base, opaque_kind = ind, "comment"
            continue
        if s.endswith("::") and not s.startswith(".."):
            opaque_base, opaque_kind = ind, "literal-block"


def load_constants(toml_path):
    if tomllib is None:
        return {}
    with open(toml_path, "rb") as f:
        cfg = tomllib.load(f)
    return {k: str(v) for k, v in cfg.get("constants", {}).items()}, cfg


def resolve_version_dir(arg, repo_root):
    """Accept manual/upcoming, content/manual/upcoming, or an absolute path."""
    cands = [arg, os.path.join(repo_root, arg), os.path.join(repo_root, "content", arg)]
    for c in cands:
        c = os.path.abspath(c)
        if os.path.isfile(os.path.join(c, "snooty.toml")):
            return c
    return None


def analyze(version_dir, repo_root, offline=False):
    consts, cfg = load_constants(os.path.join(version_dir, "snooty.toml")) if tomllib else ({}, {})
    src = os.path.join(version_dir, cfg.get("source", "source"))
    if not os.path.isdir(src):
        sys.exit(f"error: no source directory at {src}")

    rel_src = os.path.relpath(src, repo_root).replace(os.sep, "/")
    allfiles = []
    symlinked_dirs = []
    for base, dirs, files in os.walk(src):  # symlinks are not followed
        dirs[:] = [d for d in dirs if d not in SKIP_DIRS]
        for d in dirs:
            if os.path.islink(os.path.join(base, d)):
                symlinked_dirs.append(os.path.relpath(os.path.join(base, d), src))
        for fn in files:
            allfiles.append(os.path.relpath(os.path.join(base, fn), src).replace(os.sep, "/"))
    cands = {f for f in allfiles if "includes" in f.split("/")[:-1]}
    # Every directory that contains at least one candidate. A mention of a directory
    # (a GitHub tree URL, a snooty.toml constant) protects every file beneath it.
    cand_dirs = set()
    for f in cands:
        d = posixpath.dirname(f)
        while d:
            cand_dirs.add(d)
            d = posixpath.dirname(d)

    def resolve(raw, bases, qualified_prefix=None, bare=True):
        """Map a path-like token to ('file', t) or ('dir', t) inside this version, or None.

        qualified_prefix: a full repo path of this version's source/, e.g.
        content/manual/v7.0/source. A token containing it is a precise match.
        bases: directories (relative to source/) to try for relative tokens.
        bare: also accept tokens that name only a source-relative path.
        """
        raw = raw.strip().rstrip("/")
        if qualified_prefix:
            i = raw.find(qualified_prefix + "/")
            if i >= 0:
                t = posixpath.normpath(raw[i + len(qualified_prefix) + 1:])
                return ("file", t) if t in cands else (("dir", t) if t in cand_dirs else None)
            if raw.lstrip("/").startswith("content/"):
                return None  # names a different project or version
        if not bare:
            return None
        parts = raw.lstrip("/").split("/")
        tried = [posixpath.normpath("/".join(parts[k:])) for k in range(len(parts))]
        for b in bases:
            tried.append(posixpath.normpath(posixpath.join(b, raw)))
        for t in tried:
            if t in cands:
                return ("file", t)
        for t in tried:
            if t in cand_dirs:
                return ("dir", t)
        return None

    # slug -> candidate files that generate a page with that slug
    slugmap = collections.defaultdict(list)
    yaml_by_base = collections.defaultdict(list)
    for f in cands:
        ext = os.path.splitext(f)[1]
        d, b = posixpath.split(f)
        if ext in (".txt", ".rst"):
            slugmap[clean_slug(f)].append(f)
        elif ext == ".yaml":
            yaml_by_base[b].append(f)
            cat = b.split("-", 1)[0]
            if cat == "steps":
                slugmap[posixpath.join(d, "steps", b[len("steps-"):-len(".yaml")])].append(f)
            elif cat in ("extracts", "release"):
                with open(os.path.join(src, f), encoding="utf-8", errors="replace") as fh:
                    for line in fh:
                        m = YAML_REF_RE.match(line.rstrip("\n"))
                        if m and not m.group(1).startswith("_"):
                            slugmap[posixpath.join(d, cat, m.group(1))].append(f)

    # Giza replacement: values per YAML file, and which YAML files inherit from which (file:).
    # A template such as extracts-atlas-cli-source-tabs.yaml holds {{commandWithDashes}} while the
    # files that inherit it supply the values, so a file's variables take values from itself and
    # from every YAML file that inherits it, directly or through a chain.
    own_repl, inherits_from = {}, collections.defaultdict(set)  # file -> {var: values}; file -> {basenames}
    for f in allfiles:
        if not f.endswith(".yaml"):
            continue
        try:
            with open(os.path.join(src, f), encoding="utf-8", errors="replace") as fh:
                ytext = fh.read()
        except OSError:
            continue
        if "replacement:" in ytext:
            own_repl[f] = parse_replacements(ytext)
        for yline in ytext.split("\n"):
            ym = YAML_FILE_RE.match(yline)
            if ym:
                inherits_from[f].add(ym.group(1))

    def repl_for(f):
        merged = collections.defaultdict(set)
        seen, queue = set(), [f]
        while queue:
            cur = queue.pop()
            if cur in seen:
                continue
            seen.add(cur)
            for var, vals in own_repl.get(cur, {}).items():
                merged[var] |= vals
            base = posixpath.basename(cur)
            queue += [g for g, bases in inherits_from.items() if base in bases]
        return merged

    # Labels each candidate defines. A reference to one of them keeps the candidate out of
    # SAFE only when that reference resolves nowhere today (see "label resolution" below).
    label_owners = collections.defaultdict(set)  # normalized label -> candidate files that define it
    for f in cands:
        if os.path.splitext(f)[1] not in TEXT_EXT:
            continue
        try:
            with open(os.path.join(src, f), encoding="utf-8", errors="replace") as fh:
                ctext = fh.read()
        except OSError:
            continue
        for lbl in LABEL_DEF_RE.findall(ctext):
            label_owners[norm_label(lbl)].add(f)
    label_refs = collections.defaultdict(list)  # normalized label -> [(repo-relative file, line)]
    # Snooty registers labels only from .txt pages (after includes are expanded), so a label
    # defined on a page is defined in that page's version. normalized label -> {version dirs}
    label_page_versions = collections.defaultdict(set)

    def collect_label_refs(text, rel_path):
        if not label_owners:
            return
        for lbl, lineno in label_refs_in(text):
            if lbl in label_owners:
                label_refs[lbl].append((rel_path, lineno))
        if rel_path.endswith(".txt") and "/source/" in rel_path and ".. _" in text:
            ver = rel_path.split("/source/", 1)[0]
            for lbl in LABEL_DEF_RE.findall(text):
                if norm_label(lbl) in label_owners:
                    label_page_versions[norm_label(lbl)].add(ver)

    refs = {f: [] for f in cands}  # target -> [(referrer, line, kind)]
    mentions = {f: [] for f in cands}
    dir_mentions = collections.defaultdict(list)  # directory -> [mention locations] from inside source/
    dynamic_patterns = []  # (referrer, line, regex)
    notes = collections.Counter()

    def credit(targets, referrer, line, kind):
        for t in targets:
            if t != referrer:
                refs[t].append((referrer, line, kind))

    def use_target(name, arg, referrer, fdir, lineno):
        """Credit the file a directive argument (a plain path, no substitutions) points at."""
        if name == "include":
            tg = slugmap.get(clean_slug(arg)) or slugmap.get(arg.strip("/"))
            if tg:
                credit(tg, referrer, lineno, "include")
        else:
            t = posixpath.normpath(arg[1:] if arg.startswith("/") else posixpath.join(fdir, arg))
            if t in cands:
                credit([t], referrer, lineno, "literal" if name in ("literalinclude", "input", "output") else "asset")

    def mention_target(name, arg, referrer, fdir, lineno, where):
        """Record the file a commented-out or code-block directive points at as a mention.

        Uses the same resolution as use_target (slugs, giza steps/extracts/release, optional
        extension, relative paths), so "/includes/steps/x.rst" finds steps-x.yaml. A mention
        keeps the file in the "mentioned in source/" REVIEW group, never SAFE.
        """
        if name == "include":
            targets = slugmap.get(clean_slug(arg)) or slugmap.get(arg.strip("/")) or []
        else:
            t = posixpath.normpath(arg[1:] if arg.startswith("/") else posixpath.join(fdir, arg))
            targets = [t] if t in cands else []
        for t in targets:
            if t != referrer:
                mentions[t].append(f"{referrer}:{lineno} ({name} inside a {where})")

    for f in allfiles:
        ext = os.path.splitext(f)[1]
        if ext not in MENTION_EXT:
            continue
        full = os.path.join(src, f)
        try:
            if os.path.getsize(full) > 3_000_000:
                continue
            text = open(full, encoding="utf-8", errors="replace").read()
        except OSError:
            continue
        collect_label_refs(text, f"{rel_src}/{f}")
        fdir = posixpath.dirname(f)
        repl = repl_for(f) if ext == ".yaml" else {}
        directive_lines = set()
        if ext in TEXT_EXT:
            for lineno, name, arg, skip in scan(text):
                directive_lines.add(lineno)
                arg = CONST_RE.sub(lambda m: consts.get(m.group(1), m.group(0)), arg).strip().strip("'\"")
                if skip:
                    # Not a use, but keep the target: someone may uncomment it, and refactors
                    # stage includes this way before turning them on.
                    notes[f"directives inside {skip} kept as mentions"] += 1
                    if arg and name != "sharedinclude" and not arg.startswith(("http://", "https://")) \
                            and not (DYNAMIC_RE.search(arg) or CONST_RE.search(arg)):
                        mention_target(name, arg, f, fdir, lineno, skip)
                    continue
                if not arg or name == "sharedinclude" or arg.startswith(("http://", "https://")):
                    continue
                if DYNAMIC_RE.search(arg) or CONST_RE.search(arg):
                    # A giza YAML file sets {{var}} values in its replacement: blocks. When every
                    # variable in the path has values there, resolve each combination exactly.
                    expanded = expand_vars(arg, repl) if repl else None
                    if expanded is not None:
                        notes["{{var}} paths resolved from replacement: blocks"] += 1
                        for arg2 in expanded:
                            use_target(name, arg2, f, fdir, lineno)
                        continue
                    parts = re.split(r"(\{\{.*?\}\}|\{\+[\w-]+\+\})", arg.lstrip("/") if name == "include" or arg.startswith("/") else posixpath.join(fdir, arg))
                    rx = "".join("[^/]+" if p.startswith("{") else re.escape(p) for p in parts)
                    dynamic_patterns.append((f, lineno, re.compile(rx)))
                    continue
                use_target(name, arg, f, fdir, lineno)
            if ext == ".yaml":
                for lineno, line in enumerate(text.split("\n"), 1):
                    m = YAML_FILE_RE.match(line)
                    if m and yaml_by_base.get(m.group(1)):
                        credit(yaml_by_base[m.group(1)], f, lineno, "inherit")
        if "includes/" in text:
            for lineno, line in enumerate(text.split("\n"), 1):
                if "includes/" not in line or lineno in directive_lines:
                    continue
                for mm in MENTION_RE.finditer(line):
                    r = resolve(mm.group(0), [fdir], rel_src)
                    if not r:
                        continue
                    kind, t = r
                    if kind == "file" and t != f:
                        mentions[t].append(f"{f}:{lineno}")
                    elif kind == "dir":
                        dir_mentions[t].append(f"{f}:{lineno}")

    # Mentions from anywhere else in the repo: every snooty.toml, other projects and versions,
    # CI, tooling, tests, docs, and direct GitHub links. Files inside another docset's source/
    # tree only count when they name THIS version by its full path, because their bare
    # "includes/..." paths refer to their own includes. All other files also count bare paths.
    external = collections.defaultdict(list)
    ext_dir_mentions = collections.defaultdict(list)
    skip_prefix = rel_src + "/"
    for rel in repo_files(repo_root):
        rel = rel.replace(os.sep, "/")
        if rel.startswith(skip_prefix) or rel.startswith(SELF_DIR + "/") or rel.startswith(SKIP_TREES):
            continue
        if os.path.splitext(rel)[1] not in REPO_EXT:
            continue
        p = os.path.join(repo_root, rel)
        try:
            if os.path.islink(p) or os.path.getsize(p) > 1_500_000:
                continue
            text = open(p, encoding="utf-8", errors="replace").read()
        except OSError:
            continue
        collect_label_refs(text, rel)
        if "includes/" not in text:
            continue
        in_other_source = rel.startswith("content/") and "/source/" in rel
        for lineno, line in enumerate(text.split("\n"), 1):
            if "includes/" not in line:
                continue
            for mm in MENTION_RE.finditer(line):
                r = resolve(mm.group(0), [], rel_src, bare=not in_other_source)
                if not r:
                    continue
                kind, t = r
                if kind == "dir" and rel_src not in mm.group(0) and not (rel.endswith("snooty.toml") or "://" in line):
                    # A bare directory in prose (for example in tooling docs about another
                    # project) cannot be tied to this version. Only a full path, a URL, or a
                    # snooty.toml value counts as a directory link.
                    continue
                (external if kind == "file" else ext_dir_mentions)[t].append(f"{rel}:{lineno}")

    def covering_dirs(f):
        d = posixpath.dirname(f)
        while d:
            yield d
            d = posixpath.dirname(d)

    project = os.path.relpath(version_dir, os.path.join(repo_root, "content")).split(os.sep)[0]
    def glob_re(pattern):
        """Glob to regex: ** crosses directories, * and ? stay within one path segment."""
        out = []
        for tok in re.split(r"(\*\*|\*|\?)", pattern):
            out.append({"**": ".*", "*": "[^/]*", "?": "[^/]"}.get(tok, re.escape(tok)))
        return re.compile("^" + "".join(out) + "$")

    protected_dirs, protected_globs = [], []
    for t in PROTECTED_TREES.get(project, []):
        if "*" in t or "?" in t:
            protected_globs.append(glob_re(t))
        else:
            protected_dirs.append(t.rstrip("/") + "/")

    def is_protected(path):
        return any(path.startswith(d) for d in protected_dirs) or any(g.match(path) for g in protected_globs)
    # Label resolution. Snooty registers labels only from .txt pages after their includes are
    # expanded, so a label in an include that nothing includes is in no build and no published
    # inventory: deleting the file cannot change where any :ref: goes. The one case worth
    # keeping is a broken link that this file is the only candidate to fix: a ref in THIS
    # version that resolves nowhere today.
    #
    # Only refs in this version matter. Each version builds on its own, so a ref in another
    # version or project can only be satisfied by its own version's pages or by a published
    # inventory, never by this file. Such refs are counted in the notes and otherwise ignored.
    #
    # Each ref in this version is checked in Snooty's own order:
    #   dead        the ref is inside another unused include of this version (never built)
    #   local       a .txt page in this version, or an include in this version that is used,
    #               defines the label (a local definition always wins in Snooty)
    #   intersphinx a published inventory listed in this version's snooty.toml has the label
    # Anything else keeps the file, including an inventory that could not be fetched.
    unused_here = {f"{rel_src}/{f}" for f in cands if not refs[f]}
    used_here_labels = {lbl for lbl, owners in label_owners.items() if any(refs[o] for o in owners)}
    version_rel = os.path.relpath(version_dir, repo_root).replace(os.sep, "/")
    own_intersphinx = list(cfg.get("intersphinx", [])) if isinstance(cfg, dict) else []

    def version_of(loc):
        """Version directory a referencing file builds in, or None for non-docs files."""
        if loc.startswith("content/") and "/source/" in loc:
            return loc.split("/source/", 1)[0]
        return None

    def resolve_label_ref(lbl, loc):
        """(resolved, how) for one ref to lbl from loc, which is in this version."""
        if loc in unused_here:
            return True, "dead: inside another unused include"
        if version_rel in label_page_versions.get(lbl, ()) or lbl in used_here_labels:
            return True, f"local: defined on a page or used include in {version_rel}"
        unknown = []
        for url in own_intersphinx:
            inv = inventory_labels(url, offline)
            if inv is None:
                unknown.append(url)
            elif lbl in inv:
                return True, f"intersphinx: {url}"
        if unknown:
            return False, f"cannot verify: inventory unavailable ({unknown[0]})"
        return False, f"resolves nowhere: no page or used include in {version_rel} defines it, and no inventory in its snooty.toml has it"

    label_hits = collections.defaultdict(list)  # candidate -> ["label <- file:line (why)"] for unresolved refs
    label_resolved = collections.Counter()      # how refs in this version were satisfied, for the notes
    for lbl, owners in label_owners.items():
        for f in owners:
            if refs[f]:
                continue  # used file: never a SAFE candidate anyway
            here = f"{rel_src}/{f}"
            for loc, ln in label_refs.get(lbl, []):
                if loc == here:
                    continue
                if version_of(loc) != version_rel:
                    label_resolved["other version or project, cannot depend on this file"] += 1
                    continue
                ok, how = resolve_label_ref(lbl, loc)
                if ok:
                    label_resolved[how.split(":", 1)[0]] += 1
                else:
                    label_hits[f].append(f"{lbl} <- {loc}:{ln} ({how})")
    for kind, n in label_resolved.items():
        notes[f"label refs to unused files, not blocking ({kind})"] += n

    result = {"safe": [], "review_mentioned": [], "review_dynamic": [], "review_external": [],
              "review_label_ref": [], "review_txt_page": [], "review_protected": []}
    for f in sorted(cands):
        if refs[f]:
            continue
        entry = {"path": f, "size": os.path.getsize(os.path.join(src, f))}
        if is_protected(f):  # policy, see PROTECTED_TREES: checked first
            result["review_protected"].append(entry)
        elif any(rx.fullmatch(f) for (_, _, rx) in dynamic_patterns):
            result["review_dynamic"].append(entry)
        elif external.get(f) or any(ext_dir_mentions.get(d) for d in covering_dirs(f)):
            locs = list(external.get(f, []))
            for d in covering_dirs(f):
                locs += [f"{m} (directory {d})" for m in ext_dir_mentions.get(d, [])]
            entry["mentioned_in"] = sorted(set(locs))[:5]
            result["review_external"].append(entry)
        elif mentions[f] or any(dir_mentions.get(d) for d in covering_dirs(f)):
            locs = list(mentions[f])
            for d in covering_dirs(f):
                locs += [f"{m} (directory {d})" for m in dir_mentions.get(d, [])]
            entry["mentioned_in"] = sorted(set(locs))[:5]
            result["review_mentioned"].append(entry)
        elif label_hits.get(f):
            entry["mentioned_in"] = sorted(set(label_hits[f]))[:5]
            entry["label_ref_count"] = len(label_hits[f])
            result["review_label_ref"].append(entry)
        elif f.endswith(".txt"):  # .txt is a page extension to Snooty: may be a published URL
            result["review_txt_page"].append(entry)
        else:
            result["safe"].append(entry)
    return {
        "version_dir": os.path.relpath(version_dir, repo_root),
        "source_dir": os.path.relpath(src, repo_root),
        "includes_files": len(cands),
        "symlinked_dirs_not_scanned": sorted(symlinked_dirs),
        "dynamic_patterns": sorted({rx.pattern for (_, _, rx) in dynamic_patterns}),
        "notes": dict(notes),
        **result,
    }


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("version_dir")
    ap.add_argument("--json", help="write the full result to this file")
    ap.add_argument("--paths-only", action="store_true",
                    help="print only the repo-relative paths of the SAFE files, one per line")
    ap.add_argument("--offline", action="store_true",
                    help="do not download intersphinx inventories (use the cache only); refs that need one stay in REVIEW")
    ap.add_argument("--repo-root", default=os.path.abspath(os.path.join(os.path.dirname(__file__), "../../../..")))
    a = ap.parse_args()

    vd = resolve_version_dir(a.version_dir, a.repo_root)
    if not vd:
        sys.exit(f"error: {a.version_dir!r} is not a version directory (no snooty.toml found). "
                 "Use a path like manual/upcoming or atlas.")
    r = analyze(vd, a.repo_root, offline=a.offline)
    if a.json:
        with open(a.json, "w") as fh:
            json.dump(r, fh, indent=2)
    if a.paths_only:
        for e in r["safe"]:
            print(os.path.join(r["source_dir"], e["path"]))
        return
    print(f"Version: {r['version_dir']}   includes files: {r['includes_files']}")
    for key, label in [("safe", "SAFE to remove (0 uses, no mentions)"),
                       ("review_mentioned", "REVIEW: 0 uses, path or parent directory mentioned in source/ text"),
                       ("review_external", "REVIEW: 0 uses, path or parent directory mentioned elsewhere in the repo (snooty.toml, GitHub links, CI, other projects)"),
                       ("review_label_ref", "REVIEW: 0 uses, but a label it defines has a :ref: that resolves nowhere today (likely a broken link)"),
                       ("review_dynamic", "REVIEW: 0 literal uses, matches a dynamic {{var}} path"),
                       ("review_txt_page", "REVIEW: 0 uses, .txt file (Snooty treats .txt as a page)"),
                       ("review_protected", "REVIEW: protected tree (policy, never deleted; see PROTECTED_TREES)")]:
        items = r[key]
        print(f"\n{label}: {len(items)} files, {sum(e['size'] for e in items):,} bytes")
        for e in items[:15]:
            extra = f"   <- {', '.join(e['mentioned_in'][:2])}" if e.get("mentioned_in") else ""
            print(f"  {e['path']}{extra}")
        if len(items) > 15:
            print(f"  ... and {len(items) - 15} more (use --json for the full list)")
    if r["symlinked_dirs_not_scanned"]:
        print(f"\nNote: symlinked directories not scanned: {', '.join(r['symlinked_dirs_not_scanned'])}")
    if r["dynamic_patterns"]:
        print(f"Note: dynamic include patterns: {', '.join(r['dynamic_patterns'])}")


if __name__ == "__main__":
    main()
