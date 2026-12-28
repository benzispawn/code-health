# Changelog

All notable changes to this project are documented in this file.

The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project uses [Semantic Versioning](https://semver.org/) (pre-1.0, so
minor bumps may include breaking changes).

## [Unreleased]

## [0.4.0] - 2026-12-28

### Added
- Three new metrics, `halstead.volume`, `halstead.difficulty` and
  `halstead.effort`, in `json-v1`. Legacy `json` file metrics gain the keys
  `halsteadVolume`, `halsteadDifficulty` and `halsteadEffort`, right after
  `npathComplexity`. Types and imports are excluded from the counts.
- `docs/metrics.md` now has a generated metric catalog (classification,
  reference, formula version, range, missing-data behavior and limitations
  per metric). Regenerate with `npm run docs:metrics` after `npm run build`.

### Changed
- Cyclomatic, cognitive and NPath complexity and the maintainability index
  are now computed from the file model instead of by matching text, so words
  in comments and strings no longer count and nested functions fold into the
  enclosing unit. Their numbers change. NPath no longer has a cap, and the
  maintainability index uses the real Halstead volume with file totals.
- These four metrics and the three Halstead metrics report `formulaVersion`
  `2` in `json-v1`; all other metrics stay `legacy-1`.
- Internal: report-v1 file metrics now come from a validated metric registry.
  The refactor itself does not change report output.
- Internal: the scan now derives fan-in, churn, duplication, coverage, CRAP
  and dependency depth through the registry, in dependency order, and
  validates the architecture once. Report values and CLI behaviour are
  unchanged.
- Internal: TypeScript sources are now read through a language adapter into a
  language-neutral file model (`FileModel`), and file analysis is computed
  from that model. Report values and CLI behaviour are unchanged.
- Internal: NestJS controller and endpoint counting moved into a framework
  extension that applies to TypeScript file models, and `FileModel` now
  records its `language`. Report values and CLI behaviour are unchanged.

### Fixed
- `json-v1` no longer reports numbers derived from incomplete input. For a
  file with syntax errors, source-derived metrics are `unknown`
  (`parse-error`), and `completeness.parsing` gives the share of files that
  parsed. With `--domain`, fan-in, fan-out, dependency depth and duplication
  percent are `unknown` (`input-missing`). Legacy `json` output only gains
  `parseError: true` on broken files and `scan.domain` on domain runs.

## [0.3.0] - 2026-12-12

### Added
- `code-health report --format json-v1`: a versioned report
  (`schemaVersion` 1.0.0) written to `code-health-report.v1.json`. Every
  metric value is `measured`, `unknown` or `not-applicable`, so missing
  inputs (no git history, no coverage) are no longer reported as 0. Paths
  are repository-relative, the config is replaced by a `configHash`, and
  wall-clock time is isolated in a `run` block. Output is key-sorted and
  byte-identical for the same commit and config.
- `code-health report --format sarif`: SARIF 2.1.0 output with stable rule
  ids (`CH-ARCH-001`, ...) and `partialFingerprints`.
- JSON Schema for the v1 report, exported as `REPORT_V1_JSON_SCHEMA`.
- With a v1 format, git churn and change coupling are measured over the 90
  days before the HEAD commit date instead of before the current time.
- `scan.commit` is now populated with the HEAD commit sha in all reports.
- Development tooling: `scripts/check.sh` (`npm run check`, `npm run check:fast`),
  Claude Code hooks, TDD subagents with a `/tdd` skill, and a version and
  release gate (`scripts/check-version.sh`, `scripts/check-release.sh`, and a
  `Release gate` workflow skipped by the `no-release` label). See
  `docs/development.md`.
- `docs/engine-integration-plan.md`: phased plan for making code-health the
  rules-and-metrics stage of the multi-language analysis engine.

### Changed
- Moved `dependency-cruiser` to devDependencies; removed an unused
  self-dependency and two unused source files.

## [0.2.0] - 2026-09-26

### Added
- Class cohesion (LCOM-HS) metric per class, including constructor
  parameter properties (`constructor(private readonly foo: Foo)`) as
  instance fields, not just declared class properties — the common
  NestJS dependency-injection style.
- Change coupling analysis from local git history: files that repeatedly
  change together, surfaced as coupled peers per file.
- Effective coverage (blended line + branch coverage, weighted by
  complexity) and a CRAP-style risk score, both feeding into hotspot
  ranking and refactor recommendations.
- Package stability metrics (afferent coupling, efferent coupling,
  instability) per package, with:
  - configurable package grouping via `architecture.packageGroups`
    (glob-based overrides for repos that don't map cleanly to
    directories)
  - configurable thresholds via `thresholds.packageInstabilityThreshold`
    and `thresholds.packageEfferentCouplingThreshold`
- Conservative unused-export (dead code) candidate detection, surfaced
  in terminal output, markdown reports, and recommendations.
- `code-health scan <path>` accepts a positional project root
  (equivalent to `--cwd <path>`), and JSON reports now include a `scan`
  section (`root`, `generatedAt`, `scannedFileCount`) for provenance.

### Changed
- **Breaking:** `HealthThresholds` now requires
  `packageInstabilityThreshold` and `packageEfferentCouplingThreshold`.
  Existing `code-health.config.ts` files built with `defineConfig()`
  need these two fields added. Defaults (`0.8` and `2`) match the
  previously hardcoded behavior, so runtime output is unchanged if you
  adopt the defaults.

### Fixed
- Cohesion analysis previously only read declared class properties, so
  it undercounted fields for most real NestJS services and controllers
  (which inject dependencies via constructor parameter properties
  rather than declared fields). Constructor-injected fields are now
  recognized and correctly credited as used.

## [0.1.0] - Initial release

- CLI scanning for NestJS and TypeScript projects: cyclomatic and
  cognitive complexity, NPath estimates, maintainability index, file
  and function length, parameter count, duplication detection, fan-in
  and fan-out, dependency depth, file and package cycle detection.
- Architecture rule validation against configurable layers and rules.
- Domain spec comparison against a `domain.spec.yaml`.
- Git churn and hotspot ranking.
- API surface counts, JSON and markdown reporting.
- `code-health init`, `scan`, `score`, `report`, `duplication`,
  `hotspots`, `compare-spec`, `suggest-refactor`, and
  `validate-architecture` commands.
