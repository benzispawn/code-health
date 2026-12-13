#!/usr/bin/env sh
# Opt-in: points this clone's git hooks at scripts/hooks (pre-commit and pre-push).
# Undo with: git config --unset core.hooksPath
set -eu
cd "$(git rev-parse --show-toplevel)"
git config core.hooksPath scripts/hooks
echo "git hooks now run from scripts/hooks (pre-commit: fast checks, pre-push: full checks)"
