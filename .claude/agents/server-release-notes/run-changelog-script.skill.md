# Skill: run-changelog-script

<description>
Run the repo's `generatechangelogs.py` script to build the per-release changelog include for a MongoDB Server patch version, and resolve the two known failure modes.
</description>

<input>
version: string      # Server patch version, X.Y.Z (e.g., "8.3.9")
target_dir: string   # Version directory under content/manual (e.g., "manual", "v8.2")
</input>

<output>
include_path: string       # Path to the generated .rst include
issue_count: int           # Number of Jira issues the script reported
new_components: list       # Components added to changelog_conf.yaml, if any
</output>

<prerequisites>
- Python 3.x
- `~/.config/mongodb-jira-pat.yaml` containing `personal_access_token=<TOKEN>`. This PAT is the single Jira credential for the whole flow — the script reads it directly, and the Jira MCP (if configured for STAR ticket lookup) should be configured with the same token.
- Dependencies installed:
  ```bash
  pip3 install -r content/manual/{target_dir}/changelogs/requirements-changelogs.txt
  ```
</prerequisites>

<instructions>

## Step 1: Run the Script

The script writes its output relative to its own location, so it must be run from inside the target version directory. It prompts for the version on stdin, so pipe the value in:

```bash
cd content/manual/{target_dir} && echo "{version}" | python3 changelogs/generatechangelogs.py
```

`make changelogs` from the same directory does the same thing interactively. Use the piped form so the run is non-interactive.

On success the script prints:

```
building changelog for {version} with N issue(s)
wrote changelog '.../source/includes/changelogs/releases/{version}.rst'. Commit this file independently.
```

Capture `N` as `issue_count` and the path as `include_path`.

## Step 2: Handle Failure Modes

<failure name="unknown_component">
**Symptom:** an error naming a component the script does not recognize. The error text may itself be malformed — the script's missing-component logging has a known syntax issue — so treat any component-shaped failure as this case.

**Cause:** an upstream SERVER/TOOLS/WT ticket introduced a Jira component that `changelog_conf.yaml` has never seen. The script groups the changelog by known components and cannot place the ticket.

**Fix:**
1. Find the offending ticket by searching Jira for issues in this fixVersion carrying the unknown component.
2. Add the component to the appropriate top-level group in `content/manual/{target_dir}/config/changelog_conf.yaml`, choosing the group from the ticket's subject matter.
3. Re-run Step 1.
4. Record the component in `new_components`.

**Scope rules:**
- Edit the `changelog_conf.yaml` in the directory you are working in. Each version directory has its own copy.
- This file is **omitted from backports**.
- If work is happening in a branch that needs foreporting, the config change must be foreported too.
</failure>

<failure name="expired_pat">
**Symptom:** an error resembling `text: The value 'Mongo Internal' does not exist for the field 'level'.`

**Cause:** the Jira Personal Access Token has expired, despite the message pointing at a field value.

**Fix:**
1. Create a new PAT at https://jira.mongodb.org/tokens.
2. Replace the value in `~/.config/mongodb-jira-pat.yaml`.
3. Re-run Step 1.

Do not attempt this fix yourself — stop and tell the writer to regenerate the token.
</failure>

## Step 3: Verify Output

```bash
head -20 content/manual/{target_dir}/source/includes/changelogs/releases/{version}.rst
```

Confirm the file opens with:

```rst
.. _{version}-changelog:

{version} Changelog
-------------------
```

If `issue_count` is 0, stop and confirm the fixVersion string in Jira before continuing. An empty changelog is almost always a wrong version string, not an empty release.

</instructions>

<rules>
- Never hand-write or hand-edit the issue list in the generated file. Re-running the script overwrites it.
- The script queries `SERVER`, `TOOLS`, and `WiredTiger` for `resolution in (Fixed, Done)`, excluding issues with security level `Mongo Internal` or `Private`. Do not add issues the query excluded.
- Run the script once per phase: once when the release gets its first `rc`, and again at GA to pick up tickets merged or removed in between.
- Commit the generated include as its own commit.
</rules>

<example name="generate_8.3.9">
Command:
```bash
cd content/manual/manual && echo "8.3.9" | python3 changelogs/generatechangelogs.py
```

Output:
```
building changelog for 8.3.9 with 37 issue(s)
wrote changelog '/.../content/manual/manual/source/includes/changelogs/releases/8.3.9.rst'. Commit this file independently.
```

Returns:
```yaml
include_path: "content/manual/manual/source/includes/changelogs/releases/8.3.9.rst"
issue_count: 37
new_components: []
```
</example>
