#!/usr/bin/env sh
# Validates the versioning rules:
#   - CHANGELOG.md starts with "## [Unreleased]" (exactly one)
#   - released sections are "## [X.Y.Z] - YYYY-MM-DD" (or "- Initial release"), unique, newest first
#   - package.json and package-lock.json carry the newest CHANGELOG release version
#   - every vX.Y.Z git tag (and the tag given as $1) has a CHANGELOG section
# It only checks; publishing and tagging belong to the release-npm workflow.
# Usage: scripts/check-version.sh [vX.Y.Z]
set -eu

root=$(cd "$(dirname "$0")/.." && pwd)
changelog="$root/CHANGELOG.md"
status=0
fail() { printf 'check-version: %s\n' "$*" >&2; status=1; }
warn() { printf 'check-version: warning: %s\n' "$*" >&2; }

[ -f "$changelog" ] || { fail "CHANGELOG.md not found"; exit 1; }

headings=$(grep '^## ' "$changelog" || true)
first=$(printf '%s\n' "$headings" | head -n 1)
[ "$first" = "## [Unreleased]" ] || fail "first section must be '## [Unreleased]', found '$first'"
[ "$(printf '%s\n' "$headings" | grep -c '^## \[Unreleased\]$')" -eq 1 ] || fail "exactly one '## [Unreleased]' section is required"

released=$(printf '%s\n' "$headings" | grep -v '^## \[Unreleased\]$' || true)
versions=""
if [ -n "$released" ]; then
  bad=$(printf '%s\n' "$released" | grep -Ev '^## \[[0-9]+\.[0-9]+\.[0-9]+\] - ([0-9]{4}-[0-9]{2}-[0-9]{2}|Initial release)$' || true)
  [ -z "$bad" ] || fail "malformed release heading(s), want '## [X.Y.Z] - YYYY-MM-DD':
$bad"
  versions=$(printf '%s\n' "$released" | sed -n 's/^## \[\([0-9][0-9.]*\)\].*/\1/p')
  dupes=$(printf '%s\n' "$versions" | sort | uniq -d)
  [ -z "$dupes" ] || fail "duplicate CHANGELOG versions: $dupes"
  sorted=$(printf '%s\n' "$versions" | sort -t. -k1,1nr -k2,2nr -k3,3nr)
  [ "$sorted" = "$versions" ] || fail "release sections must be ordered newest first"
fi

has_section() { printf '%s\n' "$versions" | grep -qx "$1"; }
latest=$(printf '%s\n' "$versions" | head -n 1)

json_version() { node -e 'const j=JSON.parse(require("fs").readFileSync(process.argv[1],"utf8"));process.stdout.write(String(process.argv[2]==="lock"?(j.packages&&j.packages[""]&&j.packages[""].version)||"":j.version))' "$1" "${2:-pkg}"; }

pkg_version=$(json_version "$root/package.json")
if [ -n "$latest" ] && [ "$pkg_version" != "$latest" ]; then
  fail "package.json version $pkg_version does not match the newest CHANGELOG release $latest"
fi
if [ -f "$root/package-lock.json" ]; then
  lock_top=$(json_version "$root/package-lock.json")
  lock_root=$(json_version "$root/package-lock.json" lock)
  { [ "$lock_top" = "$pkg_version" ] && [ "$lock_root" = "$pkg_version" ]; } \
    || fail "package-lock.json version ($lock_top / $lock_root) does not match package.json $pkg_version; run npm install"
fi

if git -C "$root" rev-parse --git-dir >/dev/null 2>&1; then
  for tag in $(git -C "$root" tag --list 'v*'); do
    v=${tag#v}
    if printf '%s' "$v" | grep -Eqx '[0-9]+\.[0-9]+\.[0-9]+'; then
      has_section "$v" || fail "tag $tag has no '## [$v]' section in CHANGELOG.md"
    else
      warn "tag $tag is not vX.Y.Z"
    fi
  done
  if [ -n "$latest" ] && ! git -C "$root" rev-parse -q --verify "refs/tags/v$latest" >/dev/null; then
    warn "CHANGELOG has [$latest] but there is no tag v$latest yet"
  fi
fi

if [ $# -gt 0 ]; then
  tag=$1
  v=${tag#v}
  printf '%s' "$tag" | grep -Eqx 'v[0-9]+\.[0-9]+\.[0-9]+' || fail "release tag '$tag' must look like vX.Y.Z"
  has_section "$v" || fail "releasing $tag requires a '## [$v] - YYYY-MM-DD' section in CHANGELOG.md (move Unreleased entries there)"
fi

[ $status -eq 0 ] && printf 'check-version: ok\n'
exit $status
