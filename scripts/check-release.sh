#!/usr/bin/env sh
# Every pull request into the main branch declares a release, unless it is labelled `no-release`.
# Compared with the CHANGELOG on <base-ref>, the working tree must:
#   - add a "## [X.Y.Z] - YYYY-MM-DD" section above the base's latest release,
#   - bump exactly one step: next patch, next minor or next major,
#   - leave "## [Unreleased]" empty (everything moved into the release),
#   - give the new section at least one entry,
#   - not reuse an existing vX.Y.Z tag,
# and pass scripts/check-version.sh (which also requires package.json and the lockfile to match).
# It only checks; publishing and tagging belong to the release-npm workflow.
# Usage: scripts/check-release.sh <base-ref>     e.g. origin/master
set -eu

base=${1:?usage: scripts/check-release.sh <base-ref>}
root=$(cd "$(dirname "$0")/.." && pwd)
changelog="$root/CHANGELOG.md"
status=0
fail() { printf 'check-release: %s\n' "$*" >&2; status=1; }

latest() { grep -E '^## \[[0-9]+\.[0-9]+\.[0-9]+\] - ' | head -n 1 | sed 's/^## \[\([0-9.]*\)\].*/\1/'; }

base_changelog=$(git -C "$root" show "$base:CHANGELOG.md" 2>/dev/null) || {
  printf 'check-release: cannot read CHANGELOG.md at %s (fetch it first)\n' "$base" >&2
  exit 1
}
base_version=$(printf '%s\n' "$base_changelog" | latest)
head_version=$(latest < "$changelog")

if [ -z "$head_version" ]; then
  fail "CHANGELOG.md has no released version; add '## [X.Y.Z] - $(date +%F)'"
elif [ -n "$base_version" ]; then
  if [ "$head_version" = "$base_version" ]; then
    fail "the release did not go up: $base ships $base_version and so does this branch.
  Move the [Unreleased] entries under a new '## [X.Y.Z] - $(date +%F)' heading and bump package.json,
  or label the pull request 'no-release' if it must not ship a version."
  else
    major=${base_version%%.*}; rest=${base_version#*.}; minor=${rest%%.*}; patch=${rest#*.}
    allowed="$major.$minor.$((patch + 1)) $major.$((minor + 1)).0 $((major + 1)).0.0"
    case " $allowed " in
      *" $head_version "*) ;;
      *) fail "$base_version -> $head_version is not a single step; use one of: $allowed" ;;
    esac
  fi
fi

unreleased=$(awk '/^## \[Unreleased\]$/ { f = 1; next } /^## / { f = 0 } f && NF' "$changelog")
[ -z "$unreleased" ] || fail "[Unreleased] still has entries; move them into [$head_version]"

if [ -n "$head_version" ]; then
  entries=$(awk -v v="$head_version" '$0 ~ "^## \\[" v "\\]" { f = 1; next } /^## / { f = 0 } f && NF && !/^#/' "$changelog")
  [ -n "$entries" ] || fail "[$head_version] has no entries"
  if git -C "$root" rev-parse -q --verify "refs/tags/v$head_version" >/dev/null; then
    fail "tag v$head_version already exists; bump to a new version"
  fi
fi

version_output=$("$root/scripts/check-version.sh" 2>&1) || { printf '%s\n' "$version_output" >&2; status=1; }

[ $status -eq 0 ] && printf 'check-release: ok (%s -> %s)\n' "${base_version:-none}" "$head_version"
exit $status
