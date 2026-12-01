# Skill: write-patch-summary

<description>
Transform a single summary ("top 5") Jira ticket into one RST bullet for the `Issues fixed:` list on a MongoDB Server patch release entry.
</description>

<input>
ticket:
  key: string          # Jira key, e.g. "SERVER-121895" (emitted in the output)
  summary: string      # Jira ticket summary
  component: string    # First Jira component, used only to inform wording
</input>

<output>
entry: string               # Complete RST bullet starting with "- :issue:`KEY` "
review_note: string|null    # Why the writer should check this ticket, or null
</output>

<terminology>
Use `/tmp/server-rn/terminology.txt`, which the orchestrator builds from the docset's expansion map (`.expansion-map.yml`). Each line is `key=syntax`. Do not re-read `snooty.toml`. When prose matches a key's meaning, replace it with the syntax token.
</terminology>

<instructions>

## Step 1: Check for User-Facing Effect

You do not decide whether the ticket belongs. The flow selects tickets by rule — every ticket you receive was picked by the STAR team, is resolved Fixed or Done, and appears in the generated changelog. Always write a bullet.

If the ticket title suggests the change has no effect a user upgrading to this version would notice, set `review_note` to a one-sentence reason. The flow lists the ticket for the writer, who decides whether to keep the bullet. Examples that warrant a note:

- A new internal metric or parameter with no user-visible effect
- A test-only, build-only, or tooling-only change
- A change whose title is too vague to tell what users would notice

Otherwise, set `review_note` to null. Do not add a note because a change is large, complex, or affects few users — the STAR team already weighed that.

## Step 2: Write the Bullet

1. Start with `- :issue:` and the Jira key in backticks, followed by a space.
2. Follow with the ticket title, copy-edited for docs tone.
3. Keep the engineer's meaning. This is a terse fix list, not a feature description — do not add benefit framing, root cause, or links.
4. A bare backtick or asterisk from a ticket title breaks the render; wrap code-like fragments in double backticks.
5. Do not add a trailing period. Existing entries do not use one.

Copy-editing means: expand cryptic abbreviations, fix capitalization, drop internal shorthand and ticket-tracker noise such as `[SERVER]` prefixes or `Failing Test:`. It does not mean rewriting the technical claim.

Prose style beyond what is listed here is governed by `.github/prompts/style-guide.prompt.md` and enforced by the Vale linter at the flow's validation step — do not duplicate those rules here.

</instructions>

<rules>
- ALWAYS use the `:issue:` role for Jira keys. Never a raw jira.mongodb.org URL.
- Never invent a fix that is not in the ticket title.
- Never invent a Jira key. Examples use `SERVER-XXXXX` placeholders, because a made-up key can resolve to a real, unrelated, or private ticket.
- Never state a CVE ID in a bullet — CVEs go in the callout, handled by `write-cve-callout.skill.md`.
- Do not use "simply", "just", or "easy".
- Escape backticks and asterisks that arrive in the title.
</rules>

<examples>

<example name="plain_fix">
Input:
```yaml
ticket:
  key: "SERVER-121895"
  summary: "Improve redaction of validation errors"
  component: "Security"
```

Output:
```yaml
entry: |
  - :issue:`SERVER-121895` Improve redaction of validation errors
```
</example>

<example name="code_fragment_in_title">
Input:
```yaml
ticket:
  key: "SERVER-121610"
  summary: "Ensure cached emit() calls are no-op"
  component: "JavaScript"
```

Output:
```yaml
entry: |
  - :issue:`SERVER-121610` Ensure cached ``emit()`` calls are no-op
```
</example>

<example name="wrapped_entry">
Input:
```yaml
ticket:
  key: "SERVER-124974"
  summary: "Ensure memory lifetime during $match pushdown analysis"
  component: "Query Planning"
```

Output:
```yaml
entry: |
  - :issue:`SERVER-124974` Ensure memory lifetime during ``$match``
    pushdown analysis
```
</example>

<example name="wiredtiger_ticket">
Input:
```yaml
ticket:
  key: "WT-16954"
  summary: "Eviction thread panic due to buffer overflow in transaction state dump"
  component: "WiredTiger"
```

Output:
```yaml
entry: |
  - :issue:`WT-16954` Fix eviction thread panic caused by a buffer
    overflow in the transaction state dump
```
</example>

<example name="not_user_facing">
Input:
```yaml
ticket:
  key: "SERVER-XXXXX"
  summary: "Add internal counter for oplog batch application latency"
  component: "Replication"
```

Output:
```yaml
entry: |
  - :issue:`SERVER-XXXXX` Add internal counter for oplog batch
    application latency
review_note: "New internal metric with no user-visible effect."
```
</example>

</examples>
