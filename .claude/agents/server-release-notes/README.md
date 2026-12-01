# Server Release Notes Agent

Generates or finalizes the docs update for a MongoDB Server release — **major** (X.0.0), **minor** (X.Y.0), or **patch** (X.Y.Z). The agent runs the repo's `generatechangelogs.py` script to build the changelog include, writes or finalizes the release notes page entry, wires the include into the version's changelog page, and reports the backport targets.

Unlike the Atlas and Ops Manager release notes agents, this one does **not** pull from Aha!. Server release notes are driven by the Python changelog script plus, for patches, the "top 5" tickets curated by the STAR team.

## When to run

**Patch releases (X.Y.Z, Z > 0)** — twice per release:

1. **initial** — when the patch gets its first `rc` build. Produces the changelog include and a `{version} - Upcoming` entry on the `{X.Y}.txt` page.
2. **finalize** — at GA. Re-runs the script to pick up tickets that changed during the `rc` cycle, sets the real release date, and bumps `snooty.toml`.

**Major and minor releases (X.Y.0)** — feature and compatibility sections are written incrementally per DOCSP ticket during the release cycle; the agent does not author those. It runs at the same two milestones to:

- Generate the `{X.Y}.0` changelog include (initial and again at finalize)
- Audit the accumulated `{X.Y}.txt` and `{X.Y}-compatibility.txt` pages
- Add the PMM performance section once PMM files its metrics ticket
- Finalize at GA: CVE callout, release date, `snooty.toml` bump

## Prerequisites

1. **Python 3**

2. **Changelog script dependencies**, installed from the target version directory:
   ```bash
   pip3 install -r content/manual/<target_dir>/changelogs/requirements-changelogs.txt
   ```

3. **Jira authentication** — one token, two consumers:
   - The changelog script **requires** a Personal Access Token at `~/.config/mongodb-jira-pat.yaml`. Create one at https://jira.mongodb.org/tokens, then:
     ```
     personal_access_token=<YOUR_ACCESS_TOKEN_HERE>
     ```
   - The Jira MCP (`mcp-atlassian` or `devprod-mcp`) is optional — used for STAR ticket lookup. Configure it with the same PAT. Without it, paste the top-5 list into the prompt instead.

## How to run

Start a new conversation and paste the following, filling in the values:

```
run .claude/agents/server-release-notes/flow.md
version is X.Y.Z, release date is YYYY-MM-DD (or Upcoming), phase is initial|finalize,
STAR ticket is STAR-NNNN (patch only), CVEs are [...] or none,
PMM ticket is DOCSP-NNNN (GA releases)
```

**Example:**
```
run .claude/agents/server-release-notes/flow.md
version is 8.3.9, release date is Upcoming, phase is initial,
STAR ticket is STAR-2078, CVEs are none
```

`release_type` (major/minor/patch) is derived from the version string.

## What the agent does

1. Derives the release type and resolves the target version directory from each `snooty.toml`'s `version` constant, refusing to touch EOL (pre-7.0) directories
2. Loads terminology from the shared expansion map (`.claude/scripts/build-expansion-map.py`)
3. Confirms the release is actionable — for patches, that the STAR ticket's **Release Announcement** field is populated
4. Runs `generatechangelogs.py` for the fix version and handles the two known failures (unknown Jira component, expired PAT)
5. Escapes backticks and asterisks that arrive in ticket titles
6. **Patch:** writes one RST summary bullet per top-5 ticket, in parallel, and a CVE callout if applicable
7. **Major/minor:** audits the accumulated release notes and compatibility pages, and writes the PMM performance section if metrics were supplied
8. Finalizes: inserts the entry, adds the include line to `{X.Y}-changelog.txt`, bumps `release` in `snooty.toml`
9. Reports backport targets and the review/publish checklist

## What the agent produces

### 1. Written RST
The entry as written to disk (patch) or the finalized page edits (major/minor), plus a diff summary of every file touched.

### 2. Ticket accounting
Patch releases: Verified ✅, Flagged ⚠️, and Needs Review 🔍 tables covering every top-5 ticket. Selection is rule-based: a ticket gets a bullet if its resolution is Fixed or Done and it appears in the generated changelog. Needs Review lists bulleted tickets whose user-facing effect the summary skill doubted, so the writer can decide whether to keep them. Major/minor releases: the page-audit findings instead.

### 3. Backport targets
The other non-EOL version directories carrying this release line, and what to copy into each. `config/changelog_conf.yaml` is never backported.

### 4. Review and publish checklist
Internal review, external review (send the PR to the STAR ticket assignee for patches, the release manager for major/minor), and the hold on merging until the release email goes out or the GA build appears on the Downloads page.

### 5. Warnings
Explicit notices for an empty Release Announcement field (patch), an unknown Jira component, a summary ticket missing from the changelog, a missing performance section on a GA release, an unconfirmed `.0` heading treatment on a major, unconfirmed CVE coverage, or a release date left as `Upcoming` at finalize time.

## Reviewing the output

- Check the diff before committing:
  ```bash
  git diff content/manual/<target_dir>/source/release-notes/
  git diff content/manual/<target_dir>/source/includes/changelogs/releases/
  ```
- Commit the generated changelog include as its own commit.
- The most common defect is a stale `fixversion` in the "All JIRA issues closed" URL. Verify it.
- Run the `local-build-check` skill — new `:ref:` targets and include paths are only validated by the Snooty parser.

## File map

| File | Purpose |
|------|---------|
| `flow.md` | Main agent instruction file — do not edit unless changing the process |
| `run-changelog-script.skill.md` | Runs `generatechangelogs.py` and resolves its known failure modes |
| `fix-changelog-formatting.skill.md` | Escapes backticks and asterisks in generated ticket titles |
| `write-patch-summary.skill.md` | Rules for a single `Issues fixed:` bullet (patch releases) |
| `write-performance-section.skill.md` | Rules for the PMM performance section (GA releases) |
| `write-cve-callout.skill.md` | Rules for the CVE `.. important::` callout |
| `assemble-patch-entry.skill.md` | Rules for assembling the full versioned RST block (patch releases) |

No fetch script ships with this agent. The generator already lives in the repo at `content/manual/<target_dir>/changelogs/generatechangelogs.py`.

## File locations

```
content/manual/<target_dir>/source/release-notes/{X.Y}.txt
content/manual/<target_dir>/source/release-notes/{X.Y}-compatibility.txt
content/manual/<target_dir>/source/release-notes/{X.Y}-changelog.txt
content/manual/<target_dir>/source/includes/changelogs/releases/{X.Y.Z}.rst
content/manual/<target_dir>/config/changelog_conf.yaml
content/manual/<target_dir>/snooty.toml
```

`<target_dir>` is the directory whose `snooty.toml` `version` constant matches the release line — currently `manual` for 8.3, `v8.2` for 8.2, `v8.0` for 8.0, `v7.0` for 7.0, and `upcoming` for the in-development line. Confirm it at run time rather than relying on this list.

## Related processes

These are handled by other agents and skills, not this one:

- **Server tools** (mongosh, Compass, Database Tools, mongosync, MCP Server, Relational Migrator) — see the `mongosh-release-notes`, `compass-release-notes`, `mcp-release-notes`, and `drivers-release-notes` skills.
- **Compatibility changes for X.Y.0 releases** — written incrementally per DOCSP ticket during the cycle. The agent audits the page at finalize but does not author entries. To decide whether a change belongs there, ask "if a user upgrades, can they still do everything the same way?" — anything requiring users to work differently belongs on the compatibility page.
- **Urgent CVEs** — two docs DRIs are assigned when the CVE opens, everything is pre-staged before disclosure, and the CVE-only PR publishes first.
