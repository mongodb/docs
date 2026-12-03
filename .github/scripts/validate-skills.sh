#!/bin/bash
# Validates skill directories with skill-validator.
#
# Usage:
#   validate-skills.sh <base-ref>  Validate the skills changed relative to the
#                                  base branch (e.g. "main").
#   validate-skills.sh --all       Validate every skill in .claude/skills/.
#
# The workflow (.github/workflows/validate-skills.yml) runs both modes. All
# validator flags live in validate_skill below, so the two modes cannot drift.
#
# Skills are checked with --strict, so warnings fail validation. The exception
# is any skill listed in skill-validator-nonstrict.txt (next to this script):
# its warnings do not fail validation and are not emitted as annotations.
# Errors always fail.
#
# Exit codes:
#   0  All validated skills passed (or no changed skills found).
#   1  One or more skills failed validation.

# -e is intentionally omitted: all error paths are handled explicitly,
# so abort-on-error would conflict with the || FAILED=1 accumulator pattern.
set -uo pipefail

SKILLS_DIR=".claude/skills"
NONSTRICT_FILE="$(dirname "${BASH_SOURCE[0]}")/skill-validator-nonstrict.txt"
SUMMARY="${GITHUB_STEP_SUMMARY:-/dev/null}"

MODE="${1:-}"

if [ -z "$MODE" ]; then
  echo "Usage: validate-skills.sh <base-ref> | --all"
  exit 1
fi

# Returns 0 if the skill is listed in the non-strict file. Comments and
# surrounding whitespace in the file are ignored.
is_nonstrict() {
  [ -f "$NONSTRICT_FILE" ] || return 1
  sed -e 's/#.*$//' -e 's/[[:space:]]//g' "$NONSTRICT_FILE" | grep -qxF -- "$1"
}

# Validates one skill. The markdown report is written to the job summary, and
# the report plus GitHub annotations (::error/::warning lines) go to stdout.
# --emit-annotations works with any output format, so one run produces both.
validate_skill() {
  local skill="$1"
  local report rc
  report="$(mktemp)"

  if is_nonstrict "$skill"; then
    echo "Validating $skill without --strict (listed in $NONSTRICT_FILE)"
    skill-validator check --allow-extra-frontmatter --emit-annotations -o markdown "./$SKILLS_DIR/$skill/" > "$report" 2>&1
    rc=$?
    # Without --strict, exit code 2 means warnings only. Accept it, and drop
    # the warning annotations so they do not appear on the PR.
    if [ "$rc" -eq 2 ]; then
      rc=0
    fi
    grep -v '^::warning' "$report"
  else
    skill-validator check --allow-extra-frontmatter --strict --emit-annotations -o markdown "./$SKILLS_DIR/$skill/" > "$report" 2>&1
    rc=$?
    cat "$report"
  fi

  # Annotation lines are workflow commands, not part of the report.
  grep -v '^::' "$report" >> "$SUMMARY"
  rm -f "$report"
  return "$rc"
}

skills=()
if [ "$MODE" = "--all" ]; then
  for dir in "$SKILLS_DIR"/*/; do
    if [ -f "${dir}SKILL.md" ]; then
      skills+=("$(basename "$dir")")
    fi
  done

  if [ "${#skills[@]}" -eq 0 ]; then
    echo "Error: no skills found in $SKILLS_DIR."
    exit 1
  fi
else
  # Find unique skill directories containing files changed in this PR.
  # The three-dot diff requires fetch-depth: 0 and a properly configured remote,
  # which is always the case on GitHub Actions.
  diff_output="$(git diff --name-only "origin/${MODE}...HEAD" -- "$SKILLS_DIR/")" || {
    echo "Error: git diff against origin/${MODE} failed."
    echo "Ensure the base branch has been fetched (fetch-depth: 0 in the workflow)."
    exit 1
  }

  mapfile -t skills < <(echo "$diff_output" \
    | cut -d'/' -f3 \
    | sort -u \
    | grep -v '^$')

  if [ "${#skills[@]}" -eq 0 ]; then
    echo "No changed skill directories found, skipping validation."
    exit 0
  fi
fi

failed_skills=()
for skill in "${skills[@]}"; do
  # Skip skills whose directories were deleted in this PR.
  if [ ! -d "$SKILLS_DIR/$skill" ]; then
    echo "Skipping deleted skill: $skill"
    continue
  fi

  validate_skill "$skill" || failed_skills+=("$skill")
done

if [ "${#failed_skills[@]}" -ne 0 ]; then
  echo ""
  echo "❌ Skill validation failed for: ${failed_skills[*]}"
  echo ""
  if [ -n "${GITHUB_RUN_ID:-}" ]; then
    echo "📋 See the Job Summary for detailed validation results:"
    echo "   https://github.com/${GITHUB_REPOSITORY:-}/actions/runs/$GITHUB_RUN_ID"
    echo ""
  fi
  exit 1
fi

exit 0
