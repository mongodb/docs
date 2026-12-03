---
name: ai-integration-page
internal: true
description: >-
  Generate a new AI framework integration page for content/atlas/source/ai-integrations/ —
  either a reference page or a get started tutorial page. Follows the structure of existing
  pages for either code-based frameworks (mem0, agno) or visual/low-code frameworks
  (langflow, n8n), works from source code or docs the user provides, and verifies every
  code example by running it locally. If given a general AI-integration Jira ticket that
  doesn't name a page type, offers to split it into reference and get-started subtasks. Use
  when a writer asks to document a new AI framework integration, add a reference page for a
  framework, write a get started tutorial for an AI integration, or hands off a Jira ticket
  requesting AI integration documentation.
argument-hint: "<framework-name> [reference|get-started]"
---

# AI Integration Page Generator

Generates one new page under `content/atlas/source/ai-integrations/` for a MongoDB AI
framework integration: either a **reference page** (`<framework>.txt`) or a **get-started
tutorial** (`<framework>/get-started.txt`). This skill produces one page per run — if the
user wants both, run it twice.

---

## Step 0: Resolve the ticket, page type, and framework

**If the user provides a Jira ticket**, read it first (use the `jira` skill to fetch it).
AI integration tickets follow one of two shapes:

- **General parent ticket** (e.g. "Document MongoDB integration for \<Framework\> on
  Integrations page") that doesn't name a page type: ask the user whether to split it into
  a reference subtask and a get-started subtask now, or to proceed with just one page type
  without creating subtasks yet.

  > "This ticket doesn't specify reference vs. get-started. Should I create both subtasks
  > now (per `references/jira-subtask-guidelines.md`), or just generate one page type for
  > now?"

  If they want subtasks, follow `references/jira-subtask-guidelines.md` for subtask
  content, then use the `jira` skill to create them (parent link, wiki markup, and other
  Jira mechanics are the `jira` skill's responsibility, not this one's). After creating
  subtasks, ask which one to act on now, if any.
- **Already-scoped subtask** (title says "Add \<Framework\> reference page" or "...Get
  Started tutorial"): treat that as the page type for this run. Don't ask the page-type
  question below, and don't create a subtask for the other page type unless the user asks.

**If no ticket is provided**, or the ticket doesn't resolve the page type, ask directly:

> "Should I generate the **reference** page or the **get-started** tutorial for
> `<framework>`?"

Do not guess. Also confirm the framework name and, if it's ambiguous, the product/library
it integrates (e.g. "Agno" the agent framework vs. a same-named product).

Check whether a page already exists:

```bash
ls content/atlas/source/ai-integrations/ | grep -i <framework>
```

If a page of the requested type already exists, stop and ask the user whether they want to
revise the existing page instead.

---

## Step 1: Classify the framework and pick the skeleton

Determine whether the framework is **code-based** (the user writes Python/JS/etc. to use
it — like Mem0, Agno, DocArray, Google ADK, Vercel AI SDK) or **visual/low-code** (built
around a GUI or node-based builder — like Langflow, n8n).

Select a reference file based on this classification:

| Page type    | Code-based framework                          | Visual/low-code framework                       |
|---|---|---|
| reference    | `references/reference-page-code.md`           | `references/reference-page-visual.md`           |
| get-started  | `references/get-started-page-code.md`         | `references/get-started-page-visual.md`         |

Read the reference file and the live model pages it names
(e.g. `mem0.txt`, `langflow/get-started.txt`).

If the framework does not fit in the code-based or visual/low-code categories, pause and
ask the user whether the framework can be classified as one of the two, or whether there's
another existing page in the documentation to use as a structural model instead.

---

## Step 2: Research the framework

You must gain a complete understanding of how the framework integrates with MongoDB/Atlas.
This includes installation, configuration, the relevant classes/nodes/parameters, and a
working usage pattern.

The user supplies the research material. If a Jira
ticket is available, check it first for source or docs links. If it has none, prompt the user:

> "Provide a link to the framework's source code or docs (a repo path, GitHub URL, or package docs)."

Do not search for the source yourself. If the user has no source or docs to provide, stop
and tell them the page can't be drafted until they do.

Treat what the user provides as the source of truth. Read the relevant integration
module(s) (e.g. the MongoDB vector store or node implementation) directly — don't infer
behavior from the framework's general docs if the source is available and the two could
disagree.

Before drafting, record the specific facts you've confirmed: package name, install command, constructor/node parameters, config
options, required environment variables or indexes, and a minimal working usage snippet.
If anything needed for the page can't be confirmed — a parameter's purpose, a required
Atlas Search/Vector Search index definition, a version constraint — list it explicitly and
ask the user before proceeding, rather than filling the gap with a best guess.

Also check `content/atlas/source/ai-integrations/*.txt` for sibling pages that already
document related frameworks in the same family (e.g. other LangChain-ecosystem
integrations) — they may share phrasing, index setup steps, or prerequisites worth reusing
for consistency.

---

## Step 3: Draft against the selected skeleton

Read `.github/prompts/style-guide.prompt.md` and `.github/prompts/content-type-templates.prompt.md`
before drafting.

Draft the page by filling in the skeleton you read in Step 1, section by section, using
the facts you confirmed in Step 2. 

Treat the skeleton as the shape to follow, not a rigid checklist. Adapt section names and
depth to what the framework actually needs. Don't add a subsection (e.g. "Search Indexes")
the framework doesn't use, and don't omit one it does need just because the skeleton or a
model page lacks it.

---

## Step 4: Write and verify every code example locally

This step applies to code-based frameworks and tutorials. (Visual/low-code pages may have
little or no runnable code — skip to Step 5 if there's nothing to run.)

1. Create an isolated scratch directory: `mkdir -p /tmp/ai-integration-<framework>` and do
   all installs and runs there — never in the repo.
2. Install the framework and any dependencies the example needs (e.g.
   `pip install -r requirements` or `pip install <package>` in a fresh venv, or `npm
   install` in the tmp dir). Use the same package/version the page will tell readers to
   install.
3. If an example requires a MongoDB Atlas cluster (including a vector or search index), use
   the `atlas-qa-setup` skill to provision a temporary test cluster and set up the
   indexes and data. For any other credentials the example needs (such as an API key for
   an embedding provider), ask the user:

   > "This example needs `<credential>` to run. Can you provide one, or should I skip
   > testing and note the example as unverified?"

   Store secrets only in the tmp directory's environment (e.g. a local `.env` you create
   there) — never commit them or write them into the page.
4. Run each example exactly as it will appear on the page, end to end, and capture the
   actual output.
5. Update the page's `.. io-code-block::` output blocks or any shown command output to
   match what you actually observed. If an example can't be run (e.g. the user declined to
   share credentials), say so explicitly in your summary to the user — don't present
   unverified output as confirmed.
6. Delete the tmp directory when done: `rm -rf /tmp/ai-integration-<framework>`.

---

## Step 5: Summarize

Report to the user:
- The file(s) created.
- What you verified by running code locally vs. what remains unverified (and why).
- Any technical facts you couldn't confirm and skipped as a result.
