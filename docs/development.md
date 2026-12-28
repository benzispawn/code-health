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

## Layers

`npm run depcruise` enforces the layering with error-level rules in `.dependency-cruiser.js`:

| Rule | Meaning |
| --- | --- |
| `leaf-layers-import-nothing-above` | `src/shared` and `src/contracts` import nothing from config, core, cli or the entrypoint |
| `config-below-core-and-cli` | `src/config` depends only on `src/shared` |
| `core-not-to-cli` | analysis code never imports the command line layer |
| `scanner-is-top-of-core` | `src/core/scanner` orchestrates the other core modules; they never import it back |
| `language-neutral-without-ts-morph` | `src/core/analysis`, `src/core/frameworks`, `src/core/metrics` and `src/contracts` never import `ts-morph` or a language adapter |
| `only-entrypoint-imports-index` | nothing inside `src` imports `src/index.ts` |

A new top-level folder under `src` needs a decision about its layer and a rule here.

## Mutation Testing

`npm run mutate` (`scripts/mutate.sh [base-ref]`) runs Stryker against the unit tests, mutating only the source files changed since `origin/master` (committed, staged, unstaged or untracked). It prints the mutants that survived or have no coverage, then a score table. `scripts/mutate.sh --list` shows which files would be mutated. `src/cli` and `src/index.ts` are skipped because only integration tests cover them.

It is not part of `check`: a run takes minutes and uses every core. Survivors are triaged by the reviewer: add a test, or accept an equivalent or unimportant mutant with a reason. There is no score threshold yet. Configuration is in `stryker.config.json`; `disableTypeChecks` is off on purpose, because Stryker would otherwise prepend `// @ts-nocheck` to the fixture projects under `tests/fixtures` and break the fixture-based tests.

## TDD Agents

`/tdd <feature or bug>` runs the red, green, refactor loop with three subagents defined in `.claude/agents/`:

| Agent | Phase | May edit | Output |
| --- | --- | --- | --- |
| `tdd-test-writer` | red | only `tests/**` | failing tests, with proof they fail for the right reason |
| `tdd-implementer` | green | everything except `tests/**` | the smallest change that passes, plus the three proof commands |
| `tdd-reviewer` | refactor | production code (behavior-preserving) | test and design review, full `scripts/check.sh`, a ready or not-ready verdict |

The skill coordinates and does not write code itself. It does not commit unless asked.

Test strength is checked with mutation testing (see below); the reviewer runs it once per change.
