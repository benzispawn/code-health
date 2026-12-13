---
name: tdd
description: Run code-health's red → green → refactor loop for a feature or bug fix using the tdd-test-writer, tdd-implementer and tdd-reviewer subagents. Use when the user asks to add a feature, fix a bug, or change behavior "with TDD" or types /tdd.
argument-hint: <feature or bug to implement>
allowed-tools: Agent, Read, Grep, Glob, Bash(npm run *), Bash(npm test), Bash(npx vitest *), Bash(scripts/check.sh), Bash(scripts/check.sh --fast), Bash(git status *), Bash(git diff *), Bash(git log *)
---

# TDD loop for code-health

The request is in `$ARGUMENTS`. You coordinate the loop. The subagents do the writing, so don't write tests or production code yourself.

1. **Frame.** Restate the behavior as one to five concrete, checkable statements. Name the seam and the owning area using `specs/manifest.md` (unit seam for pure logic, integration seam for CLI output). If the work belongs to a phase in `docs/engine-integration-plan.md`, quote its acceptance criteria. If the request would change public CLI behavior or the report contract, say so and get the user's agreement first. If it is ambiguous in a way that changes the tests, ask the user.
2. **Red.** Start `tdd-test-writer` with the statements, the seam and any reproduction input. Check its report: every new test fails, and for the right reason. If not, send it back with the specific problem.
3. **Green.** Start `tdd-implementer` with the failing test names and spec files. If it reports that a test is wrong, decide whether the test or the statement needs fixing, and send the fix back to the right agent.
4. **Refactor and review.** Start `tdd-reviewer`. If it says not ready, send its findings to `tdd-implementer` (code) or `tdd-test-writer` (tests), then review again. Stop after two rounds and report what's left.
5. **Report.** Give the user the behavior statements, the tests added, the files changed, the exact commands run, any command not run, and the final `scripts/check.sh` result. Don't commit unless asked. When asked, the commit gate runs the fast checks again.
