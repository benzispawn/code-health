#!/usr/bin/env sh
# Tests for scripts/check-version.sh and scripts/check-release.sh, run against throwaway git repos.
# Usage: scripts/tests/release_test.sh
set -u

src=$(cd "$(dirname "$0")/.." && pwd)
tmp=$(mktemp -d)
trap 'rm -rf "$tmp"' EXIT
failures=0
count=0

pass() { count=$((count + 1)); }
bad() { count=$((count + 1)); failures=$((failures + 1)); printf 'FAIL: %s\n' "$*" >&2; }

# new_repo <changelog-body> <version>: a repo whose `main` branch holds the given state, then a `topic` branch.
new_repo() {
  repo=$(mktemp -d "$tmp/repo.XXXXXX")
  mkdir -p "$repo/scripts"
  cp "$src/check-version.sh" "$src/check-release.sh" "$repo/scripts/" 2>/dev/null
  printf '%s\n' "$1" > "$repo/CHANGELOG.md"
  write_versions "$repo" "$2"
  (
    cd "$repo" || exit 1
    git init -q -b main
    git config user.email t@example.com
    git config user.name t
    git add -A
    git commit -q -m base
    git checkout -q -b topic
  )
}

write_versions() {
  printf '{"name":"x","version":"%s"}\n' "$2" > "$1/package.json"
  printf '{"name":"x","version":"%s","lockfileVersion":3,"packages":{"":{"name":"x","version":"%s"}}}\n' "$2" "$2" > "$1/package-lock.json"
}

# expect <name> <ok|fail> <pattern-in-output> -- <command...>
expect() {
  name=$1; want=$2; pattern=$3; shift 4
  out=$(cd "$repo" && "$@" 2>&1); code=$?
  if [ "$want" = ok ] && [ "$code" -ne 0 ]; then bad "$name: expected success, got $code: $out"; return; fi
  if [ "$want" = fail ] && [ "$code" -eq 0 ]; then bad "$name: expected failure, got success: $out"; return; fi
  if [ -n "$pattern" ] && ! printf '%s' "$out" | grep -q -- "$pattern"; then bad "$name: output lacks '$pattern': $out"; return; fi
  pass
}

BASE='# Changelog

## [Unreleased]

## [0.2.0] - 2026-09-26

### Added
- something

## [0.1.0] - Initial release
'

# ---- check-version ---------------------------------------------------------
new_repo "$BASE" 0.2.0
expect "version: valid repo" ok "check-version: ok" -- scripts/check-version.sh
expect "version: initial-release heading accepted" ok "" -- scripts/check-version.sh

new_repo "$(printf '%s' "$BASE" | sed 's/## \[Unreleased\]/## [0.3.0] - 2026-10-01/')" 0.3.0
expect "version: first section must be Unreleased" fail "first section must be" -- scripts/check-version.sh

new_repo "$(printf '%s' "$BASE" | sed 's/## \[0.2.0\] - 2026-09-26/## [0.2] - soon/')" 0.2.0
expect "version: malformed heading" fail "malformed release heading" -- scripts/check-version.sh

new_repo "$(printf '%s\n\n## [0.3.0] - 2026-10-01\n' "$BASE")" 0.3.0
expect "version: newest first" fail "newest first" -- scripts/check-version.sh

new_repo "$BASE" 0.2.0
(cd "$repo" && git tag v9.9.9)
expect "version: tag without changelog section" fail "tag v9.9.9 has no" -- scripts/check-version.sh

new_repo "$BASE" 0.2.0
write_versions "$repo" 0.2.1
expect "version: package.json must match newest changelog release" fail "package.json version 0.2.1" -- scripts/check-version.sh

new_repo "$BASE" 0.2.0
printf '{"name":"x","version":"0.1.9","lockfileVersion":3,"packages":{"":{"name":"x","version":"0.2.0"}}}\n' > "$repo/package-lock.json"
expect "version: lockfile must match package.json" fail "package-lock.json" -- scripts/check-version.sh

new_repo "$BASE" 0.2.0
expect "version: missing tag for latest release only warns" ok "no tag v0.2.0" -- scripts/check-version.sh

new_repo "$BASE" 0.2.0
expect "version: release tag argument needs a section" fail "requires a '## \[0.3.0\]" -- scripts/check-version.sh v0.3.0
expect "version: release tag argument must look like vX.Y.Z" fail "must look like" -- scripts/check-version.sh 0.2.0-beta

# ---- check-release ---------------------------------------------------------
release_branch() { # <version> [extra-section-body]
  sed -i "s/^## \[Unreleased\]\$/## [Unreleased]\n\n## [$1] - 2026-12-12\n\n### Added\n- a change/" "$repo/CHANGELOG.md"
  write_versions "$repo" "$1"
}

for step in 0.2.1 0.3.0 1.0.0; do
  new_repo "$BASE" 0.2.0; release_branch "$step"
  expect "release: bump to $step" ok "check-release: ok" -- scripts/check-release.sh main
done

new_repo "$BASE" 0.2.0
expect "release: no bump" fail "did not go up" -- scripts/check-release.sh main

for skip in 0.2.2 0.4.0 2.0.0; do
  new_repo "$BASE" 0.2.0; release_branch "$skip"
  expect "release: skipped step to $skip" fail "not a single step" -- scripts/check-release.sh main
done

new_repo "$BASE" 0.2.0; release_branch 0.2.1
sed -i 's/^## \[Unreleased\]$/## [Unreleased]\n\n- leftover/' "$repo/CHANGELOG.md"
expect "release: Unreleased must be empty" fail "Unreleased" -- scripts/check-release.sh main

new_repo "$BASE" 0.2.0
sed -i "s/^## \[Unreleased\]\$/## [Unreleased]\n\n## [0.2.1] - 2026-12-12/" "$repo/CHANGELOG.md"
write_versions "$repo" 0.2.1
expect "release: new section needs an entry" fail "has no entries" -- scripts/check-release.sh main

new_repo "$BASE" 0.2.0; release_branch 0.2.1
write_versions "$repo" 0.2.0
expect "release: package.json must be bumped too" fail "package.json" -- scripts/check-release.sh main

new_repo "$BASE" 0.2.0; release_branch 0.2.1
(cd "$repo" && git tag v0.2.1)
expect "release: tag must not exist yet" fail "already exists" -- scripts/check-release.sh main

new_repo "$BASE" 0.2.0
expect "release: base ref must exist" fail "cannot read CHANGELOG" -- scripts/check-release.sh nope

printf '%s tests, %s failed\n' "$count" "$failures"
[ "$failures" -eq 0 ]
