# Development Workflow

## Checks

`scripts/check.sh` is the single source of truth for hooks and local verification.

| Command | Runs |
| --- | --- |
| `npm run check:fast` | prettier check, typecheck, lint, dependency-cruiser, version rules, unit tests |
| `npm run check` | everything above, plus build, integration tests, `npm pack --dry-run` and the release-script tests |

Integration tests import from `dist/`, so the full check builds first.

## Claude Code Hooks

Defined in `.claude/settings.json`; active for anyone who opens the project in Claude Code.

| When | Hook | Effect |
| --- | --- | --- |
| After Edit/Write of a `.ts` file under `src/`, `tests/` or `bin/` | `scripts/hooks/claude-format` | runs prettier on the file |
| Before a Bash `git commit` | `scripts/hooks/claude-commit-gate` | runs `scripts/check.sh --fast`; a failure blocks the commit |

## Git Hooks

Opt-in, once per clone:

```sh
scripts/install-dev-hooks.sh
```

This sets `core.hooksPath` to `scripts/hooks`: `pre-commit` runs the fast checks and `pre-push` runs the full checks, and for each `vX.Y.Z` tag pushed first requires a matching CHANGELOG section. Undo with `git config --unset core.hooksPath`. `--no-verify` skips them in an emergency.

## Versioning

SemVer. `CHANGELOG.md` follows Keep a Changelog, and `package.json` carries the version. These scripts only check; publishing and tagging stay with the `Release to npm` workflow, which is not changed by them.

`scripts/check-version.sh` (part of every `check`) fails unless:

- the first CHANGELOG section is `## [Unreleased]`, and there is only one;
- released sections are `## [X.Y.Z] - YYYY-MM-DD` (or `- Initial release`), unique and newest first;
- `package.json` and `package-lock.json` carry the newest CHANGELOG release version;
- every `vX.Y.Z` git tag has a CHANGELOG section.

It only warns when the newest release has no tag yet. Pass a tag (`scripts/check-version.sh v0.3.0`) to require its section.

### Every pull request declares a release

The `Release gate` workflow (`.github/workflows/release-gate.yml`) runs `scripts/check-release.sh origin/<base branch>` on each pull request. It fails unless the branch:

- adds a `## [X.Y.Z] - YYYY-MM-DD` section exactly one step above the base's newest release (next patch, minor or major),
- leaves `## [Unreleased]` empty and gives the new section at least one entry,
- bumps `package.json` and `package-lock.json` to the same version (`npm version X.Y.Z --no-git-tag-version`),
- does not reuse an existing `vX.Y.Z` tag.

Label a pull request `no-release` when it must not ship a version (for example a CI-only fix); the job is skipped. Create that label in GitHub once, and mark `Release gate` as a required check if it should block merging. To check before opening the pull request:

```sh
git fetch origin
scripts/check-release.sh origin/master
```

The scripts are tested by `scripts/tests/release_test.sh`, which `npm run check` runs.

## TDD Agents

`/tdd <feature or bug>` runs the red, green, refactor loop with three subagents defined in `.claude/agents/`:

| Agent | Phase | May edit | Output |
| --- | --- | --- | --- |
| `tdd-test-writer` | red | only `tests/**` | failing tests, with proof they fail for the right reason |
| `tdd-implementer` | green | everything except `tests/**` | the smallest change that passes, plus the three proof commands |
| `tdd-reviewer` | refactor | production code (behavior-preserving) | test and design review, full `scripts/check.sh`, a ready or not-ready verdict |

The skill coordinates and does not write code itself. It does not commit unless asked.

No mutation-testing tool is installed. Adding one (for example Stryker) is a dependency decision for the maintainer.
