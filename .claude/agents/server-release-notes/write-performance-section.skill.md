# Skill: write-performance-section

<description>
Write the Performance Improvements section for a GA MongoDB Server release (major or minor), from the metrics document the PMM team links in its DOCSP ticket.
</description>

<input>
version: string            # Server version, X.Y.0
metrics: list              # One entry per metric from the PMM document:
                           #   name, description, improvement (e.g. "15% faster"),
                           #   workload_context, source_ref (RST ref or null)
</input>

<output>
section: string            # Complete RST section, starting with the heading
</output>

<instructions>

## Step 1: Filter to User-Visible Improvements

The PMM document contains both improvements and performance degradations. Document **only improvements** — degradations are not included in the release notes. If a metric's improvement is negligible or its workload context is too niche to matter to most upgraders, drop it and record it in the skill's `dropped` output for writer review.

## Step 2: Create the Heading and Anchor

```rst
.. _{version}-performance-improvements:

Performance Improvements
------------------------
```

Match the heading level to the other top-level sections already on the release notes page (`-` underlines for H1 sections on `{X.Y}.txt` pages). Verify against an existing section before writing — do not assume.

## Step 3: Write the Entries

One bullet per improvement, in the order the PMM document presents them:

1. Lead with the outcome and its magnitude — the workload context makes the number meaningful.
2. Reference the feature's docs page with `:ref:` when `source_ref` is non-null. Reason first, link second.

If the PMM document includes an introductory paragraph, adapt it for the section lead rather than writing a new one — it is already reviewed by PMM.

## Step 4: Mark the Section for Review

Performance numbers come from PMM and must be externally reviewed before publish. The flow reports this in its checklist; do not soften the numbers or add hedging language to compensate.

</instructions>

<rules>
- Never document a degradation.
- Never round or restate a PMM number — quote it exactly.
- Do not invent workload context; use only what the PMM document provides.
- Follow the section placement rule: directly under the list of patch versions, before the other H1 sections.
- Reference the 8.0 and 8.2 performance sections on the live docs as format models when in doubt.
</rules>

<examples>

<example name="single_metric">
Input:
```yaml
version: "9.0"
metrics:
  - name: "Faster time-series inserts"
    description: "Reduced locking during time-series bucket insertion."
    improvement: "up to 25% higher insert throughput"
    workload_context: "time-series collections with high ingest rates"
    source_ref: null
```

Output:
```yaml
section: |
  .. _9.0-performance-improvements:

  Performance Improvements
  ------------------------

  - Time-series collections with high ingest rates see up to 25%
    higher insert throughput, from reduced locking during bucket
    insertion.
```
</example>

</examples>
