#!/usr/bin/env bash
# PreToolUse hook: block git push when page deletions/renames on this branch
# lack corresponding redirect entries in the project's docs-site redirect JSON.
#
# Checks each deleted/renamed page path individually against the project's
# <project>-redirects.json — not just whether that file was touched at all —
# then confirms the matching entry reached the generated all-redirects.json
# aggregate, which is what actually serves soft redirects at request time.
# Pages in EOL version directories are skipped, matching the add-redirects
# skill, which does not write redirects for EOL versions.

set -euo pipefail

input=$(cat)

# Only act on Bash tool calls that are git push commands.
tool=$(printf '%s' "$input" | jq -r '.tool_name // empty')
cmd=$(printf '%s' "$input" | jq -r '.tool_input.command // empty')

if [[ "$tool" != "Bash" ]] || ! printf '%s' "$cmd" | grep -qE '^\s*git\s+push'; then
  exit 0
fi

cd "${CLAUDE_PROJECT_DIR:-$(pwd)}"

REDIRECTS_DIR="platform/docs-site/src/redirects"
AGGREGATE="${REDIRECTS_DIR}/all-redirects.json"

# A redirect source covers a page when the page's path (everything after
# "source/") appears as a segment-aligned tail of the source. Only the tail is
# compared because the URL segment ahead of it is not derivable from the
# content directory name — atlas-architecture serves at /docs/atlas/architecture/,
# and the manual at /docs/:version/ — so the leading segments are walked off
# one at a time instead of being computed.
covers_slug() {
  local src="$1" slug="$2" literal tail splat=0

  src=${src%/}
  literal="$src"
  if [[ "$src" == *":path"* ]]; then
    splat=1
    literal=${src%%:path*}
    literal=${literal%/}
  fi

  tail="$literal"
  while [[ -n "$tail" ]]; do
    if [[ $splat -eq 1 ]]; then
      [[ "$slug" == "$tail" || "$slug" == "$tail"/* ]] && return 0
    else
      [[ "$slug" == "$tail" ]] && return 0
    fi
    if [[ "$tail" == */* ]]; then tail=${tail#*/}; else break; fi
  done

  return 1
}

# A version directory is EOL when its snooty.toml sets eol = true. Falls back to
# origin/main when the snooty.toml was deleted along with the version directory.
is_eol_version() {
  local toml="$1/snooty.toml" body
  if [[ -f "$toml" ]]; then
    body=$(cat "$toml")
  else
    body=$(git show "origin/main:$toml" 2>/dev/null || true)
  fi
  printf '%s\n' "$body" | grep -qE '^eol[[:space:]]*=[[:space:]]*true'
}

# Find page-level deletions/renames on this branch vs main.
page_changes=$(git diff --name-status origin/main...HEAD 2>/dev/null \
  | grep -E '^(D|R)' \
  | grep -E 'content/[^/]+/.+/source/|content/[^/]+/source/' \
  | grep '\.txt$' \
  | grep -v '/includes/' \
  || true)

if [[ -z "$page_changes" ]]; then
  exit 0
fi

# For each changed file, derive its page path and check whether a 'source'
# entry covering it exists in the project's redirect JSON.
unhandled=()

while IFS=$'\t' read -r status old_path new_path_or_empty; do
  # For renames (R<score>), old_path is the source; for deletes (D), it's the
  # only path field.
  file_path="$old_path"

  # Derive project root: content/<project>
  project_dir=$(printf '%s' "$file_path" | grep -oE 'content/[^/]+')
  project=${project_dir#content/}

  # Versioned projects only: content/<project>/<version>/source/...
  if [[ ! "$file_path" =~ ^content/[^/]+/source/ ]]; then
    version_dir=$(printf '%s' "$file_path" | sed -E 's|^(content/[^/]+/[^/]+)/.*|\1|')
    if is_eol_version "$version_dir"; then
      continue
    fi
  fi

  json="${REDIRECTS_DIR}/${project}-redirects.json"

  if [[ ! -f "$json" ]]; then
    unhandled+=("$file_path (no redirect file found at $json)")
    continue
  fi

  # Derive the page slug by stripping everything up to and including "source/"
  # and the trailing ".txt". Works for both versioned and non-versioned projects.
  slug=$(printf '%s' "$file_path" | sed 's|.*/source/||; s|\.txt$||')

  # A malformed redirect file is reported rather than silently treated as
  # having no entries, which would read as a missing redirect.
  if ! sources=$(jq -r '.[]? | .source // empty' "$json" 2>/dev/null); then
    unhandled+=("$file_path  →  could not parse $json")
    continue
  fi

  matched_source=""
  while IFS= read -r src; do
    [[ -z "$src" ]] && continue
    if covers_slug "$src" "$slug"; then
      matched_source="$src"
      break
    fi
  done < <(printf '%s\n' "$sources")

  if [[ -z "$matched_source" ]]; then
    unhandled+=("$file_path  →  missing 'source' entry for /$slug/ in $json")
    continue
  fi

  # The per-project files are not read at request time. If the matching entry
  # has not reached the aggregate, the redirect silently never fires.
  if [[ ! -f "$AGGREGATE" ]]; then
    unhandled+=("$file_path  →  aggregate missing at $AGGREGATE; run 'pnpm generate:redirects' in platform/docs-site/")
  elif ! jq -e --arg s "$matched_source" 'any(.[]?; .source == $s)' "$AGGREGATE" > /dev/null 2>&1; then
    unhandled+=("$file_path  →  '$matched_source' is in $json but missing from all-redirects.json; run 'pnpm generate:redirects' in platform/docs-site/")
  fi
done < <(printf '%s\n' "$page_changes" \
  | awk '{print $1 "\t" $2 "\t" ($3 ? $3 : "")}')

if [[ ${#unhandled[@]} -eq 0 ]]; then
  exit 0
fi

reason="Push blocked: redirect entries missing for these deleted/renamed pages:

$(printf '  %s\n' "${unhandled[@]}")

Invoke the add-redirects skill to add the required redirect entries for ALL listed pages, then push."

jq -n --arg r "$reason" '{"decision": "block", "reason": $r}'
