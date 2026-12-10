# Jira Subtask Guidelines for AI Integration Tickets

AI integration documentation requests are usually formatted as one general parent ticket (e.g. "Document
MongoDB integration for \<Framework\> on Integrations page") that doesn't specify the
page type. The convention is to split it into two subtasks — one for the reference
page, one for the get-started tutorial — each scoped and estimated independently.

This file describes what to put in each subtask. For the Jira mechanics (creating a
subtask, linking it to a parent, field syntax), use the `jira` skill. It specifies the CLI/MCP
backends and wiki-markup conventions.

## When to create subtasks

- **Parent ticket with no page type specified** (asks generally for "integration
  documentation"): ask the user whether to create both subtasks now, or just proceed with
  generating one page type directly without creating tickets.
- **Ticket already scoped to one page type** (title says "Add \<Framework\> reference page"
  or "...Get Started tutorial"): treat that ticket's scope as the page type for this run —
  don't ask Step 0's page-type question, and don't create a subtask for the other type
  unless the user asks.
- **No ticket provided**: proceed with the skill's normal Step 0 page-type question.

## Subtask title pattern

- Reference: `[AI Integrations] Add <Framework> Reference page`
- Get started: `[AI Integrations] Add <Framework> Get Started tutorial`

## Reference subtask: Overview and Scope

```
h2. Overview

Add the {{Integrate MongoDB with <Framework>}} reference page under AI Integrations >
<AI Agent Frameworks | AI Application and Agent Frameworks | appropriate category>,
following the <Model A> and <Model B> reference page pattern.

h2. Scope: New page at {{content/atlas/source/ai-integrations/<framework>.txt}}

* Cover <the integration's core components — specific classes/tools/services, and the
  package version each shipped in, if relevant>
* Cover the install command ({{<install command>}}) and required configuration
  ({{<config options>}})
* Cover <version/compatibility requirements — e.g. minimum Atlas version for vector
  search, minimum package version>
* Note <any feature that is Preview, pending an unmerged PR, or otherwise not yet fully
  released> as pending, naming the tracking PR or issue
* Add the <Framework> row to the <Frameworks | Agent Frameworks> table on the AI
  Integrations landing page
* Register the page in the unified ToC with the `unified-toc` skill (no `.. toctree::` entry)
* Add a pointer to the <Framework> docs for core concepts, rather than duplicating them

Split out from <PARENT-TICKET-KEY>.
```

Pick two real sibling pages for "following the X and Y reference page pattern" — pages
that share the framework's shape (code-based vs. visual/low-code), per Step 1 of
`SKILL.md`.

## Get-started subtask: Overview and Scope

```
h2. Overview

Add the {{Get Started with the <Framework> Integration}} tutorial page as a child of the
<Framework> reference page under AI Integrations > <category>.

h2. Scope: New tutorial page at {{content/atlas/source/ai-integrations/<framework>/get-started.txt}}

* Walk through installing <the package> and its dependencies
* Walk through configuring <the integration> with <connection details, embedding
  provider, or other required setup>
* Walk through <the core workflow the tutorial builds toward — e.g. creating an agent,
  storing and retrieving memory, running a search query>
* Register the page in the unified ToC with the `unified-toc` skill
* Resolves the {{<framework>-get-started}} ref linked from the reference page

Split out from <PARENT-TICKET-KEY>.
```

## Common fields

Both subtasks typically use: Project `DOCSP`, Component `AI Integrations`, Priority matching the
parent (often `Minor - P4`), label `proactive`. Confirm actual values with the user or
the parent ticket rather than assuming these always apply.
