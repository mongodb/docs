#!/usr/bin/env bash
# PostToolUse hook (DOCSP-61672): when Claude opens a PR for review, move the
# ticket to "Internal Review" so status-timing reports capture when review
# started. This hook only transitions; it posts no comment.
#
# DRAFTS (DOCSP-63226): a draft PR is not under review, so creating one does
# NOT transition the ticket. The transition fires on a non-draft
# `gh pr create` or on `gh pr ready`.
#
# Known gap: marking a PR ready through the GitHub web UI runs no command here,
# so no transition fires. This tooling is advisory, not an SLA.
#
# The ticket key comes from the current branch name (DOCSP-XXXXX-...). Either
# command must prove it succeeded before the ticket moves: a create by the PR
# URL in the tool output, a ready by gh's own confirmation line. Without that
# proof (failure, --web, dry run, --undo) the hook does nothing. Advisory and
# non-blocking.

set -uo pipefail

input=$(cat)
tool=$(printf '%s' "$input" | jq -r '.tool_name // empty')
cmd=$(printf '%s' "$input" | jq -r '.tool_input.command // empty')

[[ "$tool" != "Bash" ]] && exit 0

# Match only where `gh` actually starts a command -- at the beginning of the
# line or after a separator. Matching the bare substring anywhere made the hook
# fire on commands that merely mentioned `gh pr create` inside a quoted string,
# which is exactly what happens when someone tests this hook -- and it then
# acted on a PR that did not exist (DOCSP-63226).
gh_verb() { printf '%s' "$cmd" | grep -qE "(^|[;&|(]|&&|\|\|)[[:space:]]*gh[[:space:]]+pr[[:space:]]+$1([[:space:]]|$)"; }

if gh_verb create; then
  action="create"
elif gh_verb ready; then
  action="ready"
else
  exit 0
fi

# Ticket key from the current branch.
branch=$(git rev-parse --abbrev-ref HEAD 2>/dev/null)
key=$(printf '%s' "$branch" | grep -oiE 'DOCSP-[0-9]+' | head -1 | tr '[:lower:]' '[:upper:]')
[[ -z "$key" ]] && exit 0

response=$(printf '%s' "$input" | jq -r '.tool_response // ""' 2>/dev/null)
# Any owner of a docs-mongodb-internal* repo, not just 10gen. The URL used to be
# pinned to the monorepo because the hook pasted it into a Jira comment; that
# comment is gone (DOCSP-63226), so the URL now only names the sentinel, which
# already falls back to $key. Pinning it meant the hook silently no-opped on
# every fork -- including the fork used to live-test it, where a real non-draft
# PR produced no transition and no clue why. The repo-name prefix still excludes
# unrelated repositories, and the ticket comes from the branch either way, so
# which host holds the PR cannot change what gets transitioned.
pr_url=$(printf '%s' "$response" \
  | grep -oE 'https://github\.com/[^/[:space:]]+/docs-mongodb-internal[^/[:space:]]*/pull/[0-9]+' \
  | head -1)

# For a create, a PR URL in the tool output proves the command actually produced
# a PR; without one (failure, --web, dry run) there is nothing to act on.
# `gh pr ready` prints no URL and needs none -- the only thing that reads the
# URL now is the draft message, which applies to a create.
[[ "$action" == "create" && -z "$pr_url" ]] && exit 0

# A ready needs proof too (DOCSP-66747). It used to transition on the command
# string alone, so a `gh pr ready` that failed (no PR for the branch, a network
# error) still moved the ticket and stamped a review start that never happened.
# On success gh prints: Pull request OWNER/REPO#N is marked as "ready for review".
# Requiring that line also rules out `gh pr ready --undo`, which prints
# `is marked as "draft"`, and a PR that was already ready, which prints
# `is already "ready for review"` and changed nothing. The quotes may arrive
# JSON-escaped, hence the lenient middle.
if [[ "$action" == "ready" ]]; then
  printf '%s' "$response" | grep -qE 'is marked as [\\"]*ready for review' || exit 0
fi

session_id=$(printf '%s' "$input" | jq -r '.session_id // empty')
pr_id=$(printf '%s' "$pr_url" | grep -oE '[0-9]+$')
sentinel_base="${TMPDIR:-/tmp}/claude-jira-review-${session_id:-nosession}-${pr_id:-$key}"

dir="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
result=""

# This hook does NOT comment the PR link on the ticket. GitHub and Jira already
# cross-link, so the comment was noise on a ticket the writer is watching
# anyway (DOCSP-63226).

# --- Transition: skip drafts ------------------------------------------------
# Look for the flag only OUTSIDE quoted strings and heredoc bodies. Scanning the
# raw command meant a title or body that merely mentioned `-d` or `--draft`
# (`--title "Document the -d option"`) was taken for a draft, and a PR that was
# really open for review never moved its ticket (DOCSP-66747). Heredocs go
# first so a body passed as "$(cat <<'EOF' ... EOF)" collapses to an ordinary
# quoted string, then one left-to-right pass drops quoted strings, so an
# apostrophe inside double quotes cannot open a phantom single-quoted span. A
# backslash-escaped character outside quotes is kept as is, so the \' in
# 'Don'\''t' does not open one either.
is_draft=""
if [[ "$action" == "create" ]]; then
  bare=$(printf '%s' "$cmd" | perl -0777 -pe '
    s/<<-?\s*(["\x27]?)(\w+)\1.*?\n\s*\2\b//gs;
    s/(\\.)|"(?:\\.|[^"\\])*"|\x27[^\x27]*\x27/defined $1 ? $1 : ""/ges' 2>/dev/null)
  printf '%s' "$bare" \
    | grep -qE '(^|[[:space:]])(--draft|-d)([[:space:]]|$)' && is_draft=1
fi

if [[ -n "$is_draft" ]]; then
  result="Left $key where it is: PR $pr_url is a draft, so it is not in review yet. Run \`gh pr ready\` when it is ready and the ticket will move to \"Internal Review\"."
elif [[ ! -f "$sentinel_base-move" ]]; then
  result=$("$dir/jira-transition.sh" "$key" "Internal Review")
  rc=$?
  # Settle only once the helper says there is nothing further to do. The
  # sentinel used to be written BEFORE the call, so a move that failed (rc 11:
  # Jira unreachable, token lapsed, transition rejected) could never be retried
  # in the session (DOCSP-66747). Left unwritten, a later `gh pr ready` or
  # create gets another go.
  [[ "$rc" -ne 11 ]] && touch "$sentinel_base-move" 2>/dev/null
fi

# Deliver as additionalContext so the message lands in the tool result, and as
# systemMessage so the writer sees it too (DOCSP-63226).
[[ -n "$result" ]] && jq -n --arg m "$result" \
  '{systemMessage: $m, hookSpecificOutput: {hookEventName: "PostToolUse", additionalContext: $m}}'

exit 0
