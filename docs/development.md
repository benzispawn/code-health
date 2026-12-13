# Development Workflow

## Checks

`scripts/check.sh` is the single source of truth for hooks and local verification.

| Command | Runs |
| --- | --- |
| `npm run check:fast` | prettier check, typecheck, lint, dependency-cruiser, unit tests |
| `npm run check` | everything above, plus build, integration tests and `npm pack --dry-run` |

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

This sets `core.hooksPath` to `scripts/hooks`: `pre-commit` runs the fast checks and `pre-push` runs the full checks. Undo with `git config --unset core.hooksPath`. `--no-verify` skips them in an emergency.

## TDD Agents

`/tdd <feature or bug>` runs the red, green, refactor loop with three subagents defined in `.claude/agents/`:

| Agent | Phase | May edit | Output |
| --- | --- | --- | --- |
| `tdd-test-writer` | red | only `tests/**` | failing tests, with proof they fail for the right reason |
| `tdd-implementer` | green | everything except `tests/**` | the smallest change that passes, plus the three proof commands |
| `tdd-reviewer` | refactor | production code (behavior-preserving) | test and design review, full `scripts/check.sh`, a ready or not-ready verdict |

The skill coordinates and does not write code itself. It does not commit unless asked.

No mutation-testing tool is installed. Adding one (for example Stryker) is a dependency decision for the maintainer.
