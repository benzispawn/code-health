#!/usr/bin/env sh
# Mutation-tests the source files this branch changed (committed since <base>, staged, unstaged or
# untracked) against the unit tests, and prints only what needs judgement: mutants that SURVIVED
# (no test failed) or have NO COVERAGE, plus the summary table.
# src/cli and src/index.ts are skipped: they are covered by integration tests, not unit tests.
# Usage: scripts/mutate.sh [--list] [<base-ref>]     default base: origin/master
set -eu

cd "$(dirname "$0")/.."
list_only=false
[ "${1:-}" = "--list" ] && { list_only=true; shift; }
base=${1:-origin/master}

files=$( {
  git diff --name-only --diff-filter=ACMR "$base"...HEAD 2>/dev/null || true
  git diff --name-only --diff-filter=ACMR HEAD
  git ls-files --others --exclude-standard
} | grep -E '^src/.*\.ts$' | grep -Ev '^src/(cli/|index\.ts$)|\.d\.ts$' | sort -u | while IFS= read -r f; do [ -f "$f" ] && printf '%s\n' "$f"; done )

if [ -z "$files" ]; then
  echo "mutate: no changed source files since $base"
  exit 0
fi
if [ "$list_only" = true ]; then
  printf '%s\n' "$files"
  exit 0
fi

trap 'rm -rf .stryker-tmp' EXIT
mutate=$(printf '%s\n' "$files" | paste -sd, -)
printf 'mutate: %s file(s) vs %s\n' "$(printf '%s\n' "$files" | wc -l | tr -d ' ')" "$base" >&2
node_modules/.bin/stryker run --mutate "$mutate" 2>&1 | grep -v ' INFO '
