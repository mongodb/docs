# Claude Skills Reference

Available Claude Code agent skills for the MongoDB Docs team. Invoke a skill by typing `/skill-name` in Claude Code, or describe what you want — Claude will pick up the right skill from context.

For guidelines on building and reviewing skills, see [Docs Agent Skill Guidelines](https://wiki.corp.mongodb.com/pages/viewpage.action?pageId=536510577).

<!-- Auto-generated from OWNERS.yaml and SKILL.md frontmatter. Run .claude/skills/generate-readme.py to update. -->

## Universal Skills

Skills every writer should know, regardless of team.

| Skill | What it does |
|---|---|
| `/add-redirects` | Add redirects when MongoDB documentation pages are renamed, moved, or deleted under content/ |
| `/dochub` | Create or update a DocHub link (dochub.mongodb.org/core/<key>) so product UI and error messages point at docs through a stable vanity URL, or check whether a moved/renamed/deleted docs page has broken any DocHub link |
| `/jira` | Use this skill for any Jira operation in the DOCSP project — creating, viewing, searching, updating, transitioning, commenting on, or linking tickets |
| `/local-build-check` | Run Snooty RST parser build checks on pending content/ changes before a PR |
| `/lucid-diagram` | Create MongoDB architecture diagrams in Lucidchart via the Lucid MCP — sharded clusters, replica sets, Atlas topologies, data flows, connection architectures — using official MongoDB brand icons from the repo icon catalog (diagram-icons.csv) |
| `/open-pr` | Opens a GitHub Pull Request with the standard PR template: Description, Staging Links, and JIRA ticket |
| `/pr-coverage-check` | Compare a docs PR against the engineering PR (and Jira) it documents, and produce a short list of pointers — not a full report — telling an engineering reviewer exactly where to look and why, to speed up tech review |
| `/restore-eol-docset` | Temporarily restore an archived (EOL) Database Manual version directory from git history, add required content to it, then remove it again across three sequential PRs |
| `/staging-preview` | Generate staging preview links for a MongoDB docs PR |
| `/unified-toc` | Update the unified table of contents when pages are added, removed, or moved |
| `/version-update` | Create a new version of any versioned MongoDB documentation docset — drivers, providers, or product docsets |
| `/docs-drift` | Detect drift between a documentation property and its source code, classify each finding (Confirmed / Tracked / Upcoming / Intentional / Needs-eng- confirmation / Not-drift), and draft held DOCSP tickets for confirmed drift only |
| `/docs-security-scan` | Scan a documentation docset for security issues: prose advice that runs counter to security best practices, code examples containing security issues, and absence of critical security considerations on architecture/application topics |
| `/source-explorer` | Read a product's source code and build a plain-language summary of its public surface — flags, options, API endpoints, states, defaults, and constraints |

## Grove & Code Examples

For writers working with tested code examples in the Grove platform.

| Skill | What it does |
|---|---|
| `/grove-create` | Create a new tested code example in the Grove platform |
| `/grove-debug` | Debug failures in MongoDB code example tests: environment and setup problems, invalid syntax or missing imports, missing or incorrect output files, comparison utility issues, and GitHub Actions/CI failures in the Grove test infrastructure |
| `/grove-maintain` | Audit, upgrade, and maintain Grove test suites |
| `/grove-migrate` | Migrate existing untested code into the Grove test suite |
| `/grove-review` | Review a GitHub PR that adds or changes Grove tested code examples (source files, tests, output files, and the docs pages that reference them via literalinclude/io-code-block) |
| `/grove-run` | Run Grove tests and diagnose failures |
| `/grove-setup` | Set up a local Grove environment for running code example tests |
| `/grove-test` | Create or fix tests for existing Grove code examples |

## Release Notes

For writers drafting release notes for specific MongoDB products.

| Skill | What it does |
|---|---|
| `/atlas-cli-release` | Draft release documentation for a new MongoDB Atlas CLI version: update the atlas-cli-version source constant and changelog, regenerate the CLI command docs, and update the backport and redirect configuration |
| `/atlas-sp-release-notes` | Draft Atlas Stream Processing release notes from a DOCSP ticket by fetching the linked internal Confluence wiki page and adding a dated entry to the changelog |
| `/compass-release-notes` | Draft Compass release notes for a new version by fetching the corresponding release from mongodb-js/compass and formatting them for the docs |
| `/drivers-release-notes` | Draft MongoDB drivers release notes for a new version by fetching the corresponding release from the driver source code and adding them to the documentation |
| `/mcp-release-notes` | Draft MongoDB MCP Server release notes for a new version by fetching the corresponding release from mongodb-js/mongodb-mcp-server and formatting them for the docs |
| `/mongosh-release-notes` | Draft MongoDB Shell (mongosh) release notes for a new version by fetching the corresponding release from mongodb-js/mongosh and formatting them for the docs |

## Drivers / DBX

| Skill | What it does |
|---|---|
| `/drivers-ticket-assistant` | Help the user understand and complete their assigned DOCSP tickets for drivers |

## Ticket Workflows

Skills for triage duty and ticket-driven fixes.

| Skill | What it does |
|---|---|
| `/mercury-fix` | Turn a Mercury mismatch ticket into a reviewable docs edit |
| `/triage` | Run triage duty for CET/Cloud, Server, or Drivers/DBX |

## Platform & Tooling

For specialized content migration tasks.

| Skill | What it does |
|---|---|
| `/convert-to-tutorial` | Reformat a MongoDB docs page into the standard composable tutorial template: verify the code samples compile, tighten and simplify the tone, apply the tutorial structure, and produce a changelog of every change |
| `/language-tabs-to-composable-scripted` | Converts RST pages using language tabs to composable tutorial format |
| `/snippet-automation` | Generate and sync Bluehawk snippets across MongoDB docsets |

## Skill Authoring

For writers reviewing or creating new Claude Code skills.

| Skill | What it does |
|---|---|
| `/review-skill` | Review a proposed Agent Skill for structural validity and content quality before publishing |

## Content Fixes

For detecting and fixing linter-flagged issues in content/.

| Skill | What it does |
|---|---|
| `/fix-404s` | Detect and fix broken external links (404s) in MongoDB documentation files |
| `/fix-seo` | Fix SEO issues in MongoDB docs files |
| `/fix-nested-components` | Fix forbidden nested RST components flagged by the nested components linter — callouts inside callouts, callouts inside list-tables, examples inside callouts, examples inside list-tables, procedures inside procedures, and tables inside tables |
| `/remove-unused-includes` | Find and remove unused includes files (files under a source/includes/ directory that no include, literalinclude, input/output, figure/image, or giza file-inheritance reference uses) within one docs version directory |

## Other Skills

| Skill | What it does |
|---|---|
| `/ai-integration-page` | Generate a new AI framework integration page for content/atlas/source/ai-integrations/ — either a reference page or a get started tutorial page |
| `/atlas-qa-setup` | Provision a temporary Atlas test cluster for testing documentation examples |
| `/dop-pr` | Write or shorten the description of a pull request for a DOP ticket: a short summary, one review-focus pointer, and proof the change works on a real run (current vs staging links, a CI log line, or short local steps) |

## Other Tools

| Tool | What it does |
|---|---|
| `atlas-release-notes` | Generates the monthly Atlas changelog by pulling features from Aha! and Jira, writing RST entries, and updating the changelog file |
| `feature-branch` | Deterministic git flow for the feature-branch workflow: create, sync, start-task, and daily-sync |
| `feature-drafter-agent` | Drafts one page or section from a planner task and opens a PR against the feature branch |
| `feature-planner-agent` | Turns an approved documentation plan into tasks and delegates drafting to feature-drafter-agent sub-agents |
| `jira-state-transitions` | PostToolUse hooks that transition DOCSP tickets on first edit or commit and on PR review readiness |
| `mongot-release-notes` | Drafts mongot release notes for the self-managed Search docs and the Atlas Search and Vector Search changelog |
| `ops-manager-release-notes` | Generate a versioned patch release entry for Ops Manager by fetching improvements and bug fixes from Aha! and Jira, writing RST entries, and prepending the assembled block to the active changelog file |
