#!/usr/bin/env sh
# Runs the project checks; this is the single source of truth for hooks and CI-style runs.
#   scripts/check.sh --fast   formatting, typecheck, lint, dependency rules, unit tests
#   scripts/check.sh          everything above, plus build, the full test suite and a pack dry run
set -eu

cd "$(dirname "$0")/.."
fast=false
[ "${1:-}" = "--fast" ] && fast=true
status=0
bin=node_modules/.bin
step() { printf '==> %s\n' "$*"; }
fail() { printf 'check: %s\n' "$*" >&2; status=1; }

[ -x "$bin/tsc" ] || { echo "check: dependencies are not installed; run npm ci" >&2; exit 1; }

step prettier
"$bin/prettier" --check "src/**/*.ts" "tests/**/*.ts" "bin/**/*.ts" >/dev/null || fail "run npm run format"

step typecheck
"$bin/tsc" -p tsconfig.json --noEmit || fail "typecheck failed"

step lint
"$bin/eslint" "src/**/*.ts" "tests/**/*.ts" || fail "lint failed"

step "dependency rules"
"$bin/depcruise" src --config .dependency-cruiser.js >/dev/null || fail "dependency-cruiser reported violations (npm run depcruise)"

step "unit tests"
"$bin/vitest" run tests/unit || fail "unit tests failed"

if [ "$fast" = false ]; then
  step build
  npm run build >/dev/null || fail "build failed"

  step "integration tests"
  "$bin/vitest" run tests/integration || fail "integration tests failed"

  step "npm pack"
  npm pack --dry-run >/dev/null 2>&1 || fail "npm pack --dry-run failed"
fi

[ "$status" -eq 0 ] && step "all checks passed"
exit "$status"
