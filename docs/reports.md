# Reports Guide

Code Health can print a terminal summary and generate report files.

## Terminal Summary

`code-health scan` prints a compact summary with colored ratings:

```txt
Project Health: 74/100 (Medium)

Critical Findings:
- billing.service.ts has cognitive complexity 31
- payment.controller.ts imports payment.repository.ts directly

Top Refactor Priorities:
1. billing.service.ts
2. subscription.service.ts

Score Breakdown:
- Architecture: 68/100 (Medium)
- Complexity: 71/100 (Medium)
- Maintainability: 76/100 (Medium)
- Coupling: 88/100 (Good)
- Testability: 61/100 (Medium)

Risk Signals:
- Duplication: 15% (Bad)
- Max Dependency Depth: 8 (Medium)
- API Surface Size: 353 (Extreme Bad)
- Package Cycles: 1 (Bad)
- Line Coverage: 98% (Excellent)
- Branch Coverage: 93% (Excellent)
```

Use the terminal summary for quick local feedback.

## Duplication Inspection

Use the dedicated command when the summary shows high duplication:

```bash
code-health duplication
```

Example output:

```txt
Duplication: 15% (Bad)

Top Duplicate Blocks:

1. 8 lines repeated in 2 locations (High)
   - src/billing/billing.service.ts:42-49
   - src/billing/subscription.service.ts:88-95
```

You can also append duplicate block details to the normal scan output:

```bash
code-health scan --duplication
```

Useful options:

```bash
code-health duplication --limit 5
code-health duplication --show-code
code-health duplication --json
```

Default output shows locations only. `--show-code` prints the normalized duplicated block text. `--json` returns machine-readable duplication data.

## JSON Report

Generate JSON:

```bash
code-health report --format json
```

To scan another project explicitly, pass a positional root or `--cwd`:

```bash
code-health scan /path/to/project --json
code-health scan --cwd /path/to/project --json
```

The JSON report includes `scan.root`, `scan.generatedAt`, and `scan.scannedFileCount`. These fields make it possible to verify that a report belongs to the intended project before comparing scores.

Default path:

```txt
reports/code-health/code-health-report.json
```

Use JSON for:

- CI checks
- dashboards
- custom scripts
- comparing results over time

Main sections:

| Section           | Purpose                                                                 |
| ----------------- | ----------------------------------------------------------------------- |
| `scan`            | Resolved root, generation timestamp, scanned file count, and `domain`   |
| `project`         | Project metadata                                                        |
| `summary`         | Overall score and category scores                                       |
| `files`           | Per-file metrics, API surface counts, coverage, duplication, and scores |
| `domains`         | Domain-level summary                                                    |
| `architecture`    | Violations, file cycles, package cycles, dependency graph               |
| `duplication`     | Project duplication percent and repeated block locations                |
| `hotspots`        | Refactor priority ranking                                               |
| `recommendations` | Suggested next actions                                                  |

## Versioned JSON And SARIF

`code-health report --format json-v1` writes `code-health-report.v1.json`, the
stable contract for other tools. The existing `json` format is unchanged.

- `schemaVersion` follows semantic versioning; the schema is exported as
  `REPORT_V1_JSON_SCHEMA`.
- Metric results are `{status: "measured", value}`,
  `{status: "unknown", reason}` or `{status: "not-applicable"}`. Missing
  coverage or git history is `unknown`, never 0.
- A file with syntax errors (type and resolution errors do not count) has its
  source-derived metrics `unknown` with reason `parse-error`; fan-in, churn and
  line and branch coverage are unaffected. `completeness.parsing` is the share
  of files without syntax errors. Legacy `json` marks such files with
  `parseError: true`.
- With `--domain`, only part of the project is scanned, so fan-in, fan-out, dependency
  depth and duplication percent are `unknown` with reason `input-missing` (a
  parse error takes precedence). Legacy `json` records `scan.domain`.
- Summary values and findings are still computed from the partial input in
  both cases.
- Everything except the `run` block is identical for the same commit, config
  and engine version, assuming a clean working tree. Git history is measured
  over the 90 days before the HEAD commit date.
- `metrics[].formulaVersion` is `2` for cyclomatic, cognitive and NPath
  complexity, the maintainability index and the three `halstead.*` metrics
  (volume, difficulty, effort), which are computed from the language-neutral
  file model by [the counting rules](counting-rules.md). All other metrics stay
  `legacy-1`. Legacy `json` file metrics gain `halsteadVolume`,
  `halsteadDifficulty` and `halsteadEffort` per file, and its complexity and
  maintainability numbers change in 0.4.0.
- Findings carry `ruleId`, `fingerprint` and a path. Line ranges appear only
  when the analyzer recorded them; none do yet.

`--format sarif` writes `code-health.sarif` (SARIF 2.1.0) from the same
findings. `fingerprint` is emitted as `partialFingerprints["codeHealth/v1"]`.

Plan and status: `docs/engine-integration-plan.md`.

## Markdown Report

Generate Markdown:

```bash
code-health report --format markdown
```

Default path:

```txt
reports/code-health/code-health-report.md
```

Use Markdown for:

- pull request artifacts
- architecture review notes
- lightweight team sharing

Markdown reports include a `## Duplication` section with repeated block locations.

## HTML Report

Generate HTML:

```bash
code-health report --format html
```

Default path:

```txt
reports/code-health/code-health-report.html
```

The current HTML report is intentionally simple. It is useful as a standalone file, but the Markdown and JSON reports are the strongest formats today.

## How To Triage A Report

Do not start with the longest list. Start with the highest-risk signal.

Recommended order:

1. Architecture errors
2. Circular dependencies
3. Hotspots
4. Very high refactor priorities
5. Files with high cognitive complexity
6. Files with high churn
7. Low maintainability files

## What Not To Do

Avoid treating the report as a command to refactor everything.

Good usage:

- pick the top 1-3 hotspots
- fix architecture violations first
- add tests before changing complex code
- improve files when they are already being touched

Bad usage:

- rewrite all low-score files at once
- chase small score changes with cosmetic refactors
- ignore domain context and business criticality
- treat generated code the same as hand-written domain code
