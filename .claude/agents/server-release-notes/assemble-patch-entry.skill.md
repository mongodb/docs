# Skill: assemble-patch-entry

<description>
Combine the CVE callout and summary bullets into the complete RST block for one MongoDB Server patch release, ready to insert under `Patch Releases` on the `{X.Y}.txt` release notes page.
</description>

<input>
version: string            # Server patch version, X.Y.Z (e.g., "8.3.9")
release_date: string       # "YYYY-MM-DD" at finalize, or "Upcoming" at the initial pass
phase: string              # "initial" or "finalize"
cve_callout: string|null   # Output of write-cve-callout, or null
summary_entries:           # Array of RST bullets from write-patch-summary
  - string
</input>

<output>
rst: string                # Complete RST block
</output>

<instructions>

## Step 1: Create the Anchor

```rst
.. _{version}-release-notes:
```

## Step 2: Create the Heading

- `phase: initial` → `{version} - Upcoming`
- `phase: finalize` → `{version} - {Month D, YYYY}` — for example, `8.3.9 - Sep 8, 2026`

Underline with tildes (`~`) matching the heading length **exactly**. The heading contains no substitutions, so count the literal characters. `8.3.9 - Sep 8, 2026` is 19 characters and takes 19 tildes.

## Step 3: Add the CVE Callout

If `cve_callout` is non-null:

1. If the release is security-driven, add the lead line and a blank line:
   ```rst
   This release contains important security and reliability improvements.
   ```
2. Insert `cve_callout` verbatim.

If `cve_callout` is null, skip this step entirely.

## Step 4: Add the Issues List

```rst
Issues fixed:
```

Then a blank line, then all `summary_entries` in the order supplied — ascending by Jira key. Do not reorder or renumber them.

## Step 5: Add the Fixed Trailing Links

Two links always close the block, in this order.

1. All-issues Jira filter. The `fixversion` is URL-encoded between `%27` characters — update it for this release:

   ```rst
   - `All JIRA issues closed in {version}
     <https://jira.mongodb.org/issues/?jql=project%20in%20(SERVER%2CTOOLS%2CWT)%20AND%20resolution%3D%27Fixed%27%20and%20fixversion%3D%27{version}%27>`_
   ```

2. Cross-reference to the generated changelog:

   ```rst
   - :ref:`{version}-changelog`
   ```

## Step 6: Final Formatting

- Prose and bullets wrap at 72 characters; continuation lines indent 2 spaces
- Link targets are never broken across lines, even past 72 characters
- One blank line between the anchor, heading, callout, list, and trailing links
- Block ends with a blank line before the next release's anchor

</instructions>

<rules>
- The all-issues link and the `:ref:` changelog link are always the last two bullets, in that order.
- The `fixversion` in the Jira URL must match `{version}`. A stale version there is the most common defect in this block.
- Omit the CVE callout entirely when there are no CVEs — do not emit an empty admonition.
- Never emit a raw Jira URL for an individual ticket. Use `:issue:`.
- Heading underline length must match the heading exactly.
</rules>

<examples>

<example name="initial_pass_with_cve">
Input:
```yaml
version: "8.3.9"
release_date: "Upcoming"
phase: "initial"
cve_callout: |
  .. important::

     MongoDB 8.3.9 contains a fix for
     `CVE-XXXX-XXXXX <https://www.cve.org/CVERecord?id=CVE-XXXX-XXXXX>`_

     For the latest information about MongoDB security updates, see
     `MongoDB Security Bulletins <https://www.mongodb.com/resources/products/alerts>`_.
summary_entries:
  - "- :issue:`SERVER-121895` Improve redaction of validation errors"
  - |
    - :issue:`SERVER-124974` Ensure memory lifetime during ``$match``
      pushdown analysis
```

Output:
```yaml
rst: |
  .. _8.3.9-release-notes:

  8.3.9 - Upcoming
  ~~~~~~~~~~~~~~~~

  .. important::

     MongoDB 8.3.9 contains a fix for
     `CVE-XXXX-XXXXX <https://www.cve.org/CVERecord?id=CVE-XXXX-XXXXX>`_

     For the latest information about MongoDB security updates, see
     `MongoDB Security Bulletins <https://www.mongodb.com/resources/products/alerts>`_.

  Issues fixed:

  - :issue:`SERVER-121895` Improve redaction of validation errors
  - :issue:`SERVER-124974` Ensure memory lifetime during ``$match``
    pushdown analysis
  - `All JIRA issues closed in 8.3.9
    <https://jira.mongodb.org/issues/?jql=project%20in%20(SERVER%2CTOOLS%2CWT)%20AND%20resolution%3D%27Fixed%27%20and%20fixversion%3D%278.3.9%27>`_
  - :ref:`8.3.9-changelog`
```
</example>

<example name="finalize_no_cve">
Input:
```yaml
version: "8.0.16"
release_date: "2026-09-08"
phase: "finalize"
cve_callout: null
summary_entries:
  - "- :issue:`SERVER-128125` Align ``bsonObjToArray`` ownership semantics"
```

Output:
```yaml
rst: |
  .. _8.0.16-release-notes:

  8.0.16 - Sep 8, 2026
  ~~~~~~~~~~~~~~~~~~~~

  Issues fixed:

  - :issue:`SERVER-128125` Align ``bsonObjToArray`` ownership semantics
  - `All JIRA issues closed in 8.0.16
    <https://jira.mongodb.org/issues/?jql=project%20in%20(SERVER%2CTOOLS%2CWT)%20AND%20resolution%3D%27Fixed%27%20and%20fixversion%3D%278.0.16%27>`_
  - :ref:`8.0.16-changelog`
```
</example>

</examples>
