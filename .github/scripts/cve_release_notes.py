"""
cve_release_notes.py — opens draft PRs that add CVE admonitions to driver
release notes.

Reads DOCSP tickets labeled `cve` in any status, because the DBX "Docs not
Needed" rule auto-closes some of them. Security's ScriptRunner listener appends
`*CVE ID:* CVE-...` lines to each ticket's description and links the ticket
`documents` -> fix ticket. The fix ticket's project key selects the product
config in .github/cve-release-notes-config.yml, and its fixVersions are the versions
to document. CVEs that the CVE Services API has not published are skipped
until a later run, as are fixVersions that Jira doesn't mark released.

Edits are idempotent: CVE IDs already in a file are never added twice, so
re-runs only pick up newly appended or newly published CVEs. Each docset gets
one draft PR. If that PR is still open, new CVEs are committed on top of it.
A PR that was closed without merging is left alone.

Usage:
  python .github/scripts/cve_release_notes.py [--issue DOCSP-N ...] [--dry-run | --write]

  --issue    Process these tickets instead of the `cve` label query. The
             label is not required.
  --dry-run  Print the diffs; touch nothing.
  --write    Apply edits to the working tree; no git, GitHub, or Jira writes.

Env: JIRA_BASE_URL, JIRA_API_TOKEN; GH_TOKEN unless --dry-run/--write (a dry
run uses it, if set, to check open PRs for sections it would otherwise stub).
ISSUE_KEYS (space-separated) and DRY_RUN=true mirror the flags.
JIRA_COMMENTS=false opens PRs without commenting on the tickets.
SLACK_WEBHOOK_URL, if set, gets a post for each new PR, each PR that gains CVEs,
and each ticket that needs a writer. A ticket is posted once: the Jira comment
explaining why marks it as done, so nothing is posted when JIRA_COMMENTS=false.
Tickets with unpublished CVEs get one Jira comment saying the automation is
waiting, and no Slack post. So does a ticket whose fix version's section is
being added by another open PR: the automation waits for that PR to merge,
then adds any CVEs the section still lacks.
"""

import argparse
import difflib
import functools
import json
import os
import re
import subprocess
import sys
import textwrap
from dataclasses import dataclass, field
from pathlib import Path

import requests
import yaml

ROOT = Path(__file__).resolve().parents[2]
CONTENT = ROOT / "content"
CONFIG = ROOT / ".github" / "cve-release-notes-config.yml"
# The description marker predates the label; the date excludes older hand-labeled tickets.
JQL = ('project = DOCSP AND component = Drivers '
       'AND (labels = cve OR description ~ "\\"Affected Product Versions\\"") '
       'AND created >= 2026-11-01 ORDER BY key ASC')
CVE_API = "https://cveawg.mitre.org/api/cve/"
JIRA_BROWSE = "https://jira.mongodb.org/browse/"
TIMEOUT = 20
WIDTH = 72

CVE_FIELD_RE = re.compile(r"CVE ID:\**\s*(CVE-\d{4}-\d{4,})")
CVE_LINK_RE = re.compile(r"CVERecord\?id=(CVE-\d{4}-\d+)")
INTRO_RE = re.compile(r"(includes|contains) (a fix|fixes) for")
FIX_VERSION_RE = re.compile(r"v?(\d+\.\d+(?:\.\d+)?)")
INTRO_VER_RE = re.compile(r"(?<![\w.])v?(\d+\.\d+(?:\.\d+)?)(?![.\d])")
SKIP_LINK_PROJECTS = {"CVE", "DOCSP", "DRIVERS", "SECBUG"}


# --- Jira / CVE Services -----------------------------------------------------

class Jira:
    def __init__(self):
        self.base = os.environ["JIRA_BASE_URL"].rstrip("/")
        self.s = requests.Session()
        self.s.headers.update({
            "Authorization": f"Bearer {os.environ['JIRA_API_TOKEN']}",
            "Accept": "application/json",
        })

    def search(self, jql, fields):
        issues, start = [], 0
        while True:
            r = self.s.get(f"{self.base}/rest/api/2/search", timeout=TIMEOUT, params={
                "jql": jql, "fields": fields, "startAt": start, "maxResults": 100})
            r.raise_for_status()
            page = r.json()
            issues += page["issues"]
            start += len(page["issues"])
            if not page["issues"] or start >= page["total"]:
                return issues

    def issue(self, key, fields):
        r = self.s.get(f"{self.base}/rest/api/2/issue/{key}",
                       params={"fields": fields}, timeout=TIMEOUT)
        r.raise_for_status()
        return r.json()

    def comment(self, key, body):
        if os.environ.get("JIRA_COMMENTS") == "false":
            print(f"Skipped Jira comment on {key}: {body}")
            return
        r = self.s.post(f"{self.base}/rest/api/2/issue/{key}/comment",
                        json={"body": body}, timeout=TIMEOUT)
        r.raise_for_status()

    def commented(self, key, text):
        """True if a comment on `key` already contains `text`."""
        comments = self.issue(key, "comment")["fields"]["comment"]["comments"]
        return any(text in (c.get("body") or "") for c in comments)


_cve_state = {}


def cve_state(cve):
    """The CVE record's state, such as PUBLISHED or REJECTED (withdrawn); None if there's no record yet."""
    if cve not in _cve_state:
        r = requests.get(CVE_API + cve, timeout=TIMEOUT)
        if r.status_code == 404:
            _cve_state[cve] = None
        else:
            r.raise_for_status()
            _cve_state[cve] = r.json().get("cveMetadata", {}).get("state")
    return _cve_state[cve]


# --- Work collection ---------------------------------------------------------

@dataclass
class Item:
    project: str
    version: str
    cves: dict = field(default_factory=dict)  # CVE ID -> DOCSP keys that carry it

    @property
    def tickets(self):
        return set().union(*self.cves.values())


def collect(jira, products, issue_keys, report, manual=None, waiting=None):
    """Return {(project, version): Item} for published CVEs on automatable products.

    Tickets a writer must document are added to `manual` as (key, reason), and
    tickets with unpublished CVEs to `waiting` as (key, cves). Products with a
    `skip` reason are only reported.
    """
    manual = [] if manual is None else manual
    waiting = [] if waiting is None else waiting
    jql = f"key in ({','.join(issue_keys)})" if issue_keys else JQL
    items = {}
    for docsp in jira.search(jql, "description,issuelinks"):
        key = docsp["key"]
        cves = sorted(set(CVE_FIELD_RE.findall(docsp["fields"].get("description") or "")))
        if not cves:
            report.append(f"{key}: no `CVE ID:` value in the description yet; retrying next run.")
            continue
        unpublished, rejected, unreachable = [], [], []
        for c in cves:
            try:
                state = cve_state(c)
            except requests.RequestException as e:
                # Not the same as unpublished: the record may exist, so no "waiting" comment.
                report.append(f"{key}: couldn't reach CVE Services for {c}, which may already be "
                              f"published ({e}); retrying next run.")
                unreachable.append(c)
                continue
            if state == "REJECTED":
                rejected.append(c)
            elif state != "PUBLISHED":
                unpublished.append(c)
        if rejected:
            report.append(f"{key}: withdrawn (REJECTED), so not documented: {', '.join(rejected)}.")
        if unpublished:
            report.append(f"{key}: not yet published, retrying next run: {', '.join(unpublished)}.")
            waiting.append((key, tuple(unpublished)))
        cves = [c for c in cves if c not in unpublished + rejected + unreachable]
        if not cves:
            continue

        fixes = []
        for link in docsp["fields"].get("issuelinks", []):
            if link["type"]["name"] != "Documented":
                continue
            other = link.get("outwardIssue") or link.get("inwardIssue")
            if other and other["key"].split("-")[0] not in SKIP_LINK_PROJECTS:
                fixes.append(other["key"])
        if not fixes:
            report.append(f"{key}: no `Documented` link to a fix ticket; skipped.")
            manual.append((key, "it has no `Documented` link to a fix ticket"))
            continue

        for fix in fixes:
            project = fix.split("-")[0]
            cfg = products.get(project)
            if cfg is None:
                report.append(f"{key}: {fix} is in {project}, which has no config entry; document by hand.")
                manual.append((key, f"{fix} is in {project}, which the automation doesn't cover"))
                continue
            if "skip" in cfg:
                report.append(f"{key}: {fix} is in {project}, which isn't documented ({cfg['skip'].rstrip('.')}); skipped.")
                continue
            fix_versions = jira.issue(fix, "fixVersions")["fields"]["fixVersions"]
            versions = [v["name"] for v in fix_versions]
            if "manual" in cfg:
                report.append(f"{key}: {fix} ({', '.join(versions) or 'no fixVersions yet'}) is manual "
                              f"({cfg['manual']}); CVEs: {', '.join(cves)}.")
                manual.append((key, f"{fix} ({', '.join(versions) or 'no fixVersions yet'}) is manual. {cfg['manual']}"))
                continue
            if not versions:
                report.append(f"{key}: {fix} has no fixVersions yet; skipped.")
                continue
            # A published CVE doesn't mean the fix shipped; a stub's release link needs the tag.
            unreleased = [v["name"] for v in fix_versions if not v.get("released")]
            if unreleased:
                report.append(f"{key}: {fix} fixVersion not released yet, retrying next run: {', '.join(unreleased)}.")
            for name in (v["name"] for v in fix_versions if v.get("released")):
                m = FIX_VERSION_RE.fullmatch(name.strip())
                if not m:
                    report.append(f"{key}: {fix} fixVersion `{name}` isn't a release number; document by hand.")
                    manual.append((key, f"{fix} fixVersion `{name}` isn't a release number"))
                    continue
                version = m.group(1)
                item = items.setdefault((project, version), Item(project, version))
                for cve in cves:
                    item.cves.setdefault(cve, set()).add(key)
    return items


def files_for(cfg, version):
    for line in cfg["lines"]:
        if re.search(line["match"], version):
            return line["files"]
    return []


# --- RST editing -------------------------------------------------------------

def vtuple(v):
    parts = [int(p) for p in v.split(".")]
    return tuple(parts + [0] * (3 - len(parts)))


def wrap(text, indent=""):
    return textwrap.wrap(" ".join(text.split()), WIDTH, initial_indent=indent,
                         subsequent_indent=indent, break_long_words=False,
                         break_on_hyphens=False)


def cve_link(cve):
    return f"`{cve} <https://www.cve.org/CVERecord?id={cve}>`__"


def cve_key(cve):
    return tuple(int(p) for p in cve.split("-")[1:])


def cve_paragraphs(product, display, cves):
    cves = sorted(cves, key=cve_key)
    if len(cves) == 1:
        return [wrap(f"{product} v{display} includes a fix for", "   ") + [f"   {cve_link(cves[0])}."]]
    return [wrap(f"{product} v{display} includes fixes for the following security issues:", "   "),
            [f"   - {cve_link(c)}" for c in cves]]


def admonition(paras):
    out = [".. important::"]
    for para in paras:
        out += ["", *para]
    return out


def render_admonition(product, display, cves, bulletins):
    return (admonition(cve_paragraphs(product, display, cves))
            + ["", "   For the latest information about MongoDB security updates, see",
               "   `MongoDB Security Bulletins", f"   <{bulletins}>`__."])


def block_end(lines, start):
    """Index after a col-0 directive starting at `start` and its indented body."""
    i = start + 1
    while i < len(lines) and (not lines[i].strip() or lines[i].startswith(" ")):
        i += 1
    while i > start + 1 and not lines[i - 1].strip():
        i -= 1
    return i


def paragraphs(block):
    paras, cur = [], []
    for ln in block:
        if ln.strip():
            cur.append(ln)
        elif cur:
            paras.append(cur)
            cur = []
    if cur:
        paras.append(cur)
    return paras


def is_cve_list(p):
    return all(ln.strip().startswith("- `CVE-") for ln in p)


def flat(p):
    return " ".join(" ".join(p).split())


def link_tail(p):
    """Writer prose after the last link (anonymous or named) in a flattened paragraph."""
    parts = re.split(r"`__?", flat(p))
    return parts[-1].lstrip(" .,;:") if len(parts) > 1 else ""


def label_re(anchor):
    return re.compile(rf"^\.\. _{re.escape(anchor)}(\d+(?:\.\d+)+):\s*$")


class PendingSection(Exception):
    """Another open PR adds the section this edit needs; retried after that PR merges."""

    def __init__(self, url, version, missing):
        self.url, self.version, self.missing = url, version, sorted(missing, key=cve_key)
        super().__init__(str(self))

    def __str__(self):
        if self.missing:
            return (f"{self.url} adds a {self.version} section; the automation adds "
                    f"{', '.join(self.missing)} to it after that PR merges")
        return f"{self.url} adds a {self.version} section that already includes the CVEs; nothing to do until it merges"


def edit_file(text, cfg, version, cves, bulletins, pending=None):
    """Return (new_text, notes). new_text is None when the file needs no change.

    `pending`, if given, returns {version: (PR URL, CVEs that PR adds)} for sections
    other open PRs add to this file. Raises PendingSection when one adds this version's.
    """
    lines = text.split("\n")
    lre = label_re(cfg["anchor"])
    sections = [(i, m.group(1)) for i, ln in enumerate(lines) if (m := lre.match(ln))]
    major, mnr, patch = vtuple(version)
    # A minor-granularity file can still have a section for this exact patch.
    minor = cfg["granularity"] == "minor" and version not in {v for _, v in sections}
    display = f"{major}.{mnr}" if patch == 0 and len(version.split(".")) == 3 else version
    wanted = {f"{major}.{mnr}", f"{major}.{mnr}.0"} if minor else {version, display}
    notes = []

    target = next((i for i, (_, v) in enumerate(sections) if v in wanted), None)
    if target is None:
        if minor or not cfg.get("stub"):
            return None, [f"no section for {version}; add one by hand"]
        # A second stub would merge as a duplicate label and heading.
        other = next((p for v, p in (pending() if pending else {}).items() if v in wanted), None)
        if other:
            url, added = other
            raise PendingSection(url, version, set(cves) - added)
        new, has_toc = insert_stub(lines, sections, cfg, version, cves, bulletins)
        notes = [f"created a stub section for {version}; fill in the rest of the release"]
        if not has_toc:
            notes.append(f"found no version list to add {version} to; add a link by hand if the page has one")
        return new, notes

    start = sections[target][0]
    end = sections[target + 1][0] if target + 1 < len(sections) else len(lines)
    while end > start and lines[end - 1].strip() == "":
        end -= 1
    while end > start and lines[end - 1].startswith(".. _"):
        end -= 1

    for i in range(start, end):
        if lines[i].strip() != ".. important::":
            continue
        j = block_end(lines, i)
        existing = set(CVE_LINK_RE.findall("\n".join(lines[i:j])))
        if not existing:
            continue
        if set(cves) <= existing:
            return None, []
        # Group each CVE intro with the list that follows it. A minor-version
        # section holds one admonition with a group per patch version.
        paras = paragraphs(lines[i + 1:j])
        groups, owner = [], {}
        for k, p in enumerate(paras):
            if INTRO_RE.search(" ".join(p)):
                v = INTRO_VER_RE.search(flat(p))
                groups.append({"paras": [k], "version": v and v.group(1)})
            elif is_cve_list(p) and groups and owner.get(k - 1) is groups[-1] and len(groups[-1]["paras"]) == 1:
                groups[-1]["paras"].append(k)
            elif is_cve_list(p):
                groups.append({"paras": [k], "version": None})
            else:
                continue
            owner[k] = groups[-1]
        kept = [p for k, p in enumerate(paras) if k not in owner]
        if not groups or any(CVE_LINK_RE.search(" ".join(p)) for p in kept):
            return None, [f"the existing {display} admonition doesn't use the standard CVE format; "
                          f"add {', '.join(sorted(set(cves) - existing))} by hand"]
        if minor:
            matched = [g for g in groups if g["version"] and vtuple(g["version"]) == vtuple(display)]
        else:
            matched = groups
        tgt_paras = [paras[k] for g in matched for k in g["paras"]]
        tgt_cves = set(CVE_LINK_RE.findall(" ".join(flat(p) for p in tgt_paras)))
        dropped = [p for p in tgt_paras if not is_cve_list(p)]
        # Sentences after the last CVE link in an inline intro are writer prose.
        tails = [t for p in dropped if CVE_LINK_RE.search(flat(p)) and (t := link_tail(p))]
        merged = cve_paragraphs(cfg["product"], display, tgt_cves | set(cves)) + [wrap(t, "   ") for t in tails]
        if matched:
            at = matched[0]["paras"][0]
        else:
            later = [g for g in groups if g["version"] and vtuple(g["version"]) > vtuple(display)]
            at = later[0]["paras"][0] if later else groups[-1]["paras"][-1] + 1
        skip = {k for g in matched for k in g["paras"]}
        new_paras = []
        for k in range(len(paras) + 1):
            if k == at:
                new_paras += merged
            if k < len(paras) and k not in skip:
                new_paras.append(paras[k])
        lines[i:j] = admonition(new_paras)
        added = ", ".join(sorted(set(cves) - existing))
        if not matched:
            section = f"{major}.{mnr}"
            other = [p for p in kept if not flat(p).startswith("For the latest information")]
            notes.append(f"added a v{display} paragraph for {added} to the existing {section} admonition"
                         + ("; check that the rest of its prose still applies" if other else ""))
            return "\n".join(lines), notes
        standard = {flat(p).rstrip(".") for p in cve_paragraphs(cfg["product"], display, tgt_cves)}
        intros = [flat(p).removesuffix(link_tail(p)).rstrip()
                  if CVE_LINK_RE.search(flat(p)) else flat(p)
                  for p in dropped]
        lost = [x for x in intros if x.rstrip(".") not in standard]
        notes.append(f"added {added} to the existing {display} admonition"
                     + (f"; its intro was rewritten, so check this prose: {' | '.join(lost)}" if lost else ""))
        return "\n".join(lines), notes

    if any(c in "\n".join(lines[start:end]) for c in cves):
        return None, [f"{display} section mentions the CVE outside an admonition; check by hand"]

    i = start + 1
    while i < end and (not lines[i].strip() or lines[i].startswith(".. _")):
        i += 1
    i += 2  # heading text + underline
    while i < end and not lines[i].strip():
        i += 1
    adm = render_admonition(cfg["product"], display, cves, bulletins)
    lines[i:i] = adm + [""]
    nxt = next((ln for ln in lines[i + len(adm) + 1:] if ln.strip()), "")
    if re.match(r"\.\. (important|warning|note|tip)::", nxt):
        notes.append(f"the new {display} admonition sits directly above another callout; consider combining them")
    return "\n".join(lines), notes


def insert_stub(lines, sections, cfg, version, cves, bulletins):
    heading = f"What's New in {version}"
    stub = [f".. _{cfg['anchor']}{version}:", "", heading, "-" * len(heading), "",
            *render_admonition(cfg["product"], version, cves, bulletins), "",
            *wrap(cfg["release_link"].replace("{v}", version)), ""]
    below = [(i, v) for i, v in sections if vtuple(v) < vtuple(version)]
    lower = max(below, key=lambda s: vtuple(s[1]))[0] if below else None
    if lower is None:
        at = len(lines)
        while at > 0 and not lines[at - 1].strip():
            at -= 1
        lines[at:at] = [""] + stub[:-1]
    else:
        while True:
            k = lower
            while k > 0 and not lines[k - 1].strip():
                k -= 1
            if k > 0 and lines[k - 1].startswith(".. _"):
                lower = k - 1
            else:
                break
        lines[lower:lower] = stub

    toc_re = re.compile(rf"^\* :ref:`Version (\S+) <{re.escape(cfg['anchor'])}\S+>`\s*$")
    toc = [(i, m.group(1)) for i, ln in enumerate(lines) if (m := toc_re.match(ln))]
    if toc:
        bullet = f"* :ref:`Version {version} <{cfg['anchor']}{version}>`"
        below = [(i, v) for i, v in toc if vtuple(v) < vtuple(version)]
        at = max(below, key=lambda t: vtuple(t[1]))[0] if below else toc[-1][0] + 1
        lines.insert(at, bullet)
    return "\n".join(lines), bool(toc)


def plan_ops(items, products, report, manual=None):
    """Group (rel, cfg, item) edit operations by docset."""
    manual = [] if manual is None else manual
    groups = {}
    for item in sorted(items.values(), key=lambda it: (it.project, vtuple(it.version))):
        cfg = products[item.project]
        paths = files_for(cfg, item.version)
        if not paths:
            report.append(f"{', '.join(sorted(item.tickets))}: no config line matches "
                          f"{item.project} {item.version}; document by hand.")
            manual += [(t, f"no configured release-notes file covers {item.project} {item.version}")
                       for t in sorted(item.tickets)]
        for rel in paths:
            groups.setdefault(rel.split("/")[0], []).append((rel, cfg, item))
    return groups


def apply_ops(ops, bulletins, skip=frozenset(), stuck=None, pending=None, held=None):
    """Apply ops to the files on disk, leaving out `skip` CVEs. Returns (edits, notes, versions, tickets).

    Each ticket whose op left a note but made no edit is added to `stuck` as (key, note),
    and each whose section another open PR is adding to `held` as (key, PendingSection).
    """
    edits, notes, versions, tickets = {}, [], {}, set()
    stuck = [] if stuck is None else stuck
    for rel, cfg, item in ops:
        path = CONTENT / rel
        cves = set(item.cves) - skip
        owners = sorted(set().union(*(item.cves[c] for c in cves)))
        if not path.exists():
            notes.append(f"`{rel}` does not exist; skipped")
            stuck += [(t, notes[-1]) for t in owners]
            continue
        if not cves:
            continue
        old = edits.get(rel) or path.read_text()
        try:
            new, msgs = edit_file(old, cfg, item.version, cves, bulletins,
                                  pending and (lambda: pending(rel, cfg["anchor"])))
        except PendingSection as p:
            notes.append(f"`{rel}`: {p}")
            if held is not None:
                held += [(t, p) for t in owners]
            continue
        notes += [f"`{rel}`: {m}" for m in msgs]
        if new is None:
            stuck += [(t, f"`{rel}`: {m}") for t in owners for m in msgs]
        else:
            edits[rel] = new
            # Credit only the CVEs this edit added, so tickets whose CVEs
            # already shipped in an earlier PR don't name or join this one.
            added = (set(CVE_LINK_RE.findall(new)) - set(CVE_LINK_RE.findall(old))) & cves
            versions.setdefault(item.version, set()).update(added)
            for cve in added:
                tickets |= item.cves[cve]
    return edits, notes, versions, tickets


# --- Git / GitHub ------------------------------------------------------------

def run(*cmd, check=True):
    return subprocess.run(cmd, cwd=ROOT, check=check, capture_output=True, text=True).stdout.strip()


BRANCH_SUFFIX = "-cve-release-notes"
PR_LABEL = "cve-release-notes"
BODY_VERSION_RE = re.compile(r"^- v(\S+): (.+)$", re.M)
BODY_TICKET_RE = re.compile(rf"^{re.escape(JIRA_BROWSE)}(DOCSP-\d+)$", re.M)


def docset_prs(docset):
    """This docset's automation PRs: (open PR or None, CVEs from PRs closed without merging)."""
    prs = json.loads(run("gh", "pr", "list", "--state", "all", "--limit", "200", "--label", PR_LABEL,
                         "--json", "number,state,url,headRefName,body"))
    prs = [p for p in prs if p["headRefName"].endswith(f"-{docset}{BRANCH_SUFFIX}")]
    open_pr = next((p for p in prs if p["state"] == "OPEN"), None)
    rejected = set()
    for p in prs:
        if p["state"] == "CLOSED":
            # Only the version lines; **Check:** notes can name CVEs the PR never added.
            for _, cves in BODY_VERSION_RE.findall(p["body"] or ""):
                rejected |= set(cves.split(", "))
    return open_pr, rejected


@functools.cache
def open_prs():
    # Slow (~30s for ~400 PRs), so only fetched when a stub is about to be created.
    return json.loads(run("gh", "pr", "list", "--state", "open", "--limit", "1000",
                          "--json", "number,url,files,labels"))


@functools.cache
def pending_sections(rel, anchor):
    """{version: (PR URL, CVEs the PR adds)} for release-notes sections that open non-automation PRs add to `rel`."""
    lre, found = label_re(anchor), {}
    for pr in open_prs():
        if PR_LABEL in {lb["name"] for lb in pr["labels"]}:
            continue
        if f"content/{rel}" not in {f["path"] for f in pr["files"]}:
            continue
        patch = run("gh", "api", "--paginate", f"repos/{{owner}}/{{repo}}/pulls/{pr['number']}/files",
                    "--jq", f'.[] | select(.filename == "content/{rel}") | .patch')
        added = [ln[1:] for ln in patch.splitlines() if ln.startswith("+")]
        cves = set(CVE_LINK_RE.findall("\n".join(added)))
        for ln in added:
            if m := lre.match(ln):
                found.setdefault(m.group(1), (pr["url"], cves))
    return found


def open_pr_on(branch):
    """The open PR whose head is `branch`, if any. Guards against someone removing the label."""
    prs = json.loads(run("gh", "pr", "list", "--state", "open", "--head", branch,
                         "--json", "number,state,url,headRefName,body"))
    return next((p for p in prs if p["headRefName"] == branch and p["state"] == "OPEN"), None)


def pr_body(docset, versions, tickets, notes):
    body = [f"Adds CVE admonitions to the {docset} release notes. Generated by "
            "`.github/scripts/cve_release_notes.py`; review before marking ready.", ""]
    body += [f"- v{v}: {', '.join(sorted(versions[v], key=cve_key))}" for v in sorted(versions, key=vtuple)]
    if notes:
        body += ["", "**Check:**", *[f"- {n}" for n in notes]]
    return "\n".join(body + ["", "### JIRA Ticket", "", *[f"{JIRA_BROWSE}{t}" for t in tickets]])


def notify_slack(text):
    """Post to SLACK_WEBHOOK_URL; return a report line if the post fails."""
    url = os.environ.get("SLACK_WEBHOOK_URL")
    if not url:
        return None
    try:
        requests.post(url, json={"text": text}, timeout=TIMEOUT).raise_for_status()
    except requests.RequestException as e:
        # The exception text can include the webhook URL, which is a secret.
        code = getattr(e.response, "status_code", None)
        return f"Slack post failed ({code or type(e).__name__}): {text}"
    return None


def to_check(notes):
    return f" ({len(notes)} item{'s' * (len(notes) != 1)} to check)" if notes else ""


def comment_once(jira, key, prefix, message):
    """Comment `message` unless a comment containing `prefix` exists or the ticket is resolved Done.

    Won't Do isn't skipped, because the "Docs not Needed" rule closes CVE tickets
    that still need release notes. Returns True if it commented.
    """
    if os.environ.get("JIRA_COMMENTS") == "false":
        return False
    fields = jira.issue(key, "resolution,comment")["fields"]
    if (fields.get("resolution") or {}).get("name") == "Done":
        return False
    if any(prefix in (c.get("body") or "") for c in fields["comment"]["comments"]):
        return False
    jira.comment(key, message)
    return True


def notify_manual(jira, manual):
    """Tell each ticket a writer must document, once, in Jira and Slack."""
    report = []
    prefix = "The CVE release-notes automation can't document this ticket."
    reasons = {}
    for key, reason in manual:
        reasons.setdefault(key, {})[reason.rstrip(".")] = None
    for key, rs in reasons.items():
        message = f"{prefix} Add the release notes by hand. Reason: {'; '.join(rs)}."
        if comment_once(jira, key, prefix, message):
            summary = jira.issue(key, "summary")["fields"]["summary"]
            failure = notify_slack(f"<{JIRA_BROWSE}{key}|{key}> {summary} needs CVE release notes by hand. "
                                   f"Reason: {'; '.join(rs)}.")
            report += [f"{key}: {failure}"] if failure else []
    return report


def notify_held(jira, held):
    """Tell each ticket whose section another open PR is adding, once, which PR to watch."""
    prefix = "The CVE release-notes automation found an open PR that adds the"
    messages = {}
    for key, p in held:
        tail = (f"It adds {', '.join(p.missing)} to that section on the first weekday run after the PR merges."
                if p.missing else "That PR already includes the CVEs, so nothing more is needed once it merges.")
        messages.setdefault(key, {})[f"{prefix} {p.version} section: {p.url}. {tail}"] = None
    for key, ms in messages.items():
        comment_once(jira, key, prefix, " ".join(ms))


def notify_waiting(jira, waiting):
    """Tell each ticket with unpublished CVEs, once, that the automation is waiting on them."""
    prefix = "The CVE release-notes automation is waiting for"
    for key, cves in dict.fromkeys(waiting):
        verb = "is" if len(cves) == 1 else "are"
        comment_once(jira, key, prefix, f"{prefix} {', '.join(cves)} to be published at cve.org. "
                                        f"It picks this ticket up on the first weekday run after the CVE {verb} published.")


def by_key(tickets):
    return sorted(tickets, key=lambda k: int(k.split("-")[1]))


def open_or_update_pr(docset, ops, bulletins, jira, manual, held):
    """Apply a docset's ops and open its draft PR, or add to the one already open.

    There is at most one open automation PR per docset, found by branch suffix
    rather than by ticket key, so a later ticket always joins the open PR
    instead of opening a second PR that edits the same lines.
    """
    open_pr, rejected = docset_prs(docset)
    # Against main: every CVE and ticket that belongs in this docset's PR.
    stuck = []
    _, notes, versions, tickets = apply_ops(ops, bulletins, rejected, stuck, pending_sections, held)
    # Tickets the PR won't link get the once-per-ticket Jira comment and Slack post instead.
    manual += [(t, n) for t, n in stuck if t not in tickets]
    if not tickets:
        held = sorted({c for _, _, item in ops for c in item.cves} & rejected, key=cve_key)
        done = f"held back by a closed PR: {', '.join(held)}." if held else "already documented."
        return [f"{docset}: {n}" for n in notes] or [f"{docset}: {done}"]

    branch = open_pr["headRefName"] if open_pr else f"{by_key(tickets)[0]}-{docset}{BRANCH_SUFFIX}"
    if not open_pr:
        # Never force-push over an open PR that the body search missed.
        open_pr = open_pr_on(branch)
    # Replay against the open PR's branch, if any, so writer edits there are kept.
    base = f"origin/{branch}" if open_pr else "origin/main"
    run("git", "fetch", "origin", base.removeprefix("origin/"))
    run("git", "checkout", "-B", branch, base)
    edits, notes, _, _ = apply_ops(ops, bulletins, rejected, pending=pending_sections)
    known = set(BODY_TICKET_RE.findall(open_pr["body"] or "")) if open_pr else set()
    summary = ", ".join(f"v{v}" for v in sorted(versions, key=vtuple))

    if edits:
        for rel, text in edits.items():
            (CONTENT / rel).write_text(text)
        run("git", "add", *[f"content/{rel}" for rel in edits])
        run("git", "commit", "-m", f"{by_key((tickets - known) or tickets)[0]}: "
                                   f"Add CVE release notes for {docset} {summary}")
        # Without an open PR, any remote branch of this name is a merged leftover.
        run("git", "push", *([] if open_pr else ["--force"]), "origin", f"HEAD:refs/heads/{branch}")

    if open_pr:
        url, old = open_pr["url"], open_pr["body"] or ""
        merged = {v: set(c.split(", ")) for v, c in BODY_VERSION_RE.findall(old)}
        for v, c in versions.items():
            merged.setdefault(v, set()).update(c)
        old_notes = re.findall(r"^- (`.+)$", old, re.M)  # notes start with a backtick, version bullets with "v"
        all_tickets = by_key(known | tickets)
        body = pr_body(docset, merged, all_tickets, list(dict.fromkeys(old_notes + notes)))
        if body != old:
            # REST, not `gh pr edit`, which fails on this repo's classic Projects.
            run("gh", "api", "--method", "PATCH", f"repos/{{owner}}/{{repo}}/pulls/{open_pr['number']}",
                "-f", f"body={body}")
        message = f"Added the CVE release notes to draft PR: {url}"
        result = f"added {summary} CVEs to {url}." if edits else f"{url} is already up to date."
        post = f"Added {docset} {summary} CVEs to the draft CVE release-notes PR{to_check(notes)}: {url}" if edits else None
    else:
        all_tickets = by_key(tickets)
        run("gh", "label", "create", PR_LABEL, "--force", "--color", "B60205",
            "--description", "Opened by .github/scripts/cve_release_notes.py")
        url = run("gh", "pr", "create", "--draft", "--base", "main", "--head", branch, "--label", PR_LABEL,
                  "--title", f"{all_tickets[0]}: Add CVE release notes for {docset} {summary}",
                  "--body", pr_body(docset, versions, all_tickets, notes))
        message = f"Opened draft PR with the CVE release notes: {url}"
        result = f"opened {url}."
        post = f"New draft CVE release-notes PR for {docset} {summary} needs a reviewer{to_check(notes)}: {url}"

    # Comment last and check Jira first, so a failed comment is retried next run.
    for t in all_tickets:
        if not jira.commented(t, url):
            jira.comment(t, message)
    # Not retried: a failed post is reported, and the next run has nothing new to post.
    failure = notify_slack(post) if post else None
    return [f"{docset}: {result}"] + ([f"{docset}: {failure}"] if failure else [])


# --- Main --------------------------------------------------------------------

def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--issue", action="append", default=os.environ.get("ISSUE_KEYS", "").split())
    mode = ap.add_mutually_exclusive_group()
    mode.add_argument("--dry-run", action="store_true", default=os.environ.get("DRY_RUN") == "true")
    mode.add_argument("--write", action="store_true")
    args = ap.parse_args()

    config = yaml.safe_load(CONFIG.read_text())
    products, bulletins = config["products"], config["security_bulletins"]
    jira = Jira()
    report, manual, waiting, held = [], [], [], []
    items = collect(jira, products, args.issue, report, manual, waiting)
    groups = plan_ops(items, products, report, manual)

    failed = False
    for docset, ops in groups.items():
        if args.dry_run or args.write:
            # With a token, a dry run checks open PRs too, so PR-triggered runs take the same path.
            edits, notes, _, _ = apply_ops(ops, bulletins, pending=pending_sections if os.environ.get("GH_TOKEN") else None)
            for rel, new in edits.items():
                old = (CONTENT / rel).read_text()
                if args.write:
                    (CONTENT / rel).write_text(new)
                else:
                    sys.stdout.writelines(difflib.unified_diff(
                        old.splitlines(True), new.splitlines(True), f"a/content/{rel}", f"b/content/{rel}"))
            report += [f"{docset}: {n}" for n in notes] if edits or notes else [f"{docset}: already documented."]
            continue
        try:
            report += open_or_update_pr(docset, ops, bulletins, jira, manual, held)
        except (subprocess.CalledProcessError, requests.HTTPError) as e:
            failed = True
            detail = e.stderr if isinstance(e, subprocess.CalledProcessError) else e
            report.append(f"{docset}: FAILED: {detail}")
        finally:
            run("git", "checkout", "--detach", "origin/main", check=False)

    if not (args.dry_run or args.write):
        try:
            report += notify_manual(jira, manual)
            notify_waiting(jira, waiting)
            notify_held(jira, held)
        except requests.HTTPError as e:
            failed = True
            report.append(f"FAILED to comment on a ticket: {e}")

    if (groups or manual) and not (args.dry_run or args.write) and not os.environ.get("SLACK_WEBHOOK_URL"):
        report.append("SLACK_WEBHOOK_URL isn't set, so nothing was posted to Slack.")
    text = "\n".join(f"- {r}" for r in report) or "- Nothing to do."
    print("\n" + text)
    if os.environ.get("GITHUB_STEP_SUMMARY"):
        with open(os.environ["GITHUB_STEP_SUMMARY"], "a") as f:
            f.write("## CVE release notes\n\n" + text + "\n")
    return 1 if failed else 0


if __name__ == "__main__":
    sys.exit(main())
