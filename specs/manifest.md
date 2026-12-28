# Spec Manifest

## Purpose
This repo does not use product feature specs like the comparison project. This manifest maps agent work to the existing source-of-truth docs and code seams.

## Domain Map

### CLI
- Source:
  - `src/cli/main.ts`
  - `src/cli/commands/*.command.ts`
- Tests:
  - `tests/integration/*.spec.ts`
- Supporting docs:
  - `README.md`

### Scoring And Metrics
- Source:
  - `src/core/metrics/**`
  - `src/core/scoring/**`
  - `src/core/reporting/rating.ts`
- Tests:
  - `tests/unit/rating.spec.ts`
  - `tests/unit/mvp-metrics.spec.ts`
- Supporting docs:
  - `docs/scoring.md`
  - `docs/metrics.md`

### Architecture Analysis
- Source:
  - `src/core/architecture/**`
  - `src/core/scanner/project-scanner.ts`
- Tests:
  - `tests/unit/project-scanner.spec.ts`
  - `tests/unit/api-surface-and-package-cycles.spec.ts`
- Supporting docs:
  - `docs/architecture-rules.md`

### Language Adapters
- Source:
  - `src/contracts/file-model.ts`
  - `src/core/adapters/**`
- Tests:
  - `tests/unit/typescript-adapter.spec.ts`
  - `tests/unit/ts-morph-scanner.spec.ts`
- Supporting docs:
  - `docs/engine-integration-plan.md` (Phase 3)

### File Model Analysis
- Source:
  - `src/core/analysis/**`
- Tests:
  - `tests/unit/analyze-file-model.spec.ts`
- Supporting docs:
  - `docs/metrics.md`

### Framework Extensions
- Source:
  - `src/contracts/framework-extension.ts`
  - `src/core/frameworks/**`
- Tests:
  - `tests/unit/nestjs-extension.spec.ts`
  - `tests/unit/analyze-file-model.spec.ts`
- Supporting docs:
  - `docs/engine-integration-plan.md` (Phase 3)

### Spec Compliance
- Source:
  - `src/core/spec/**`
- Tests:
  - `tests/unit/spec-validator.spec.ts`
  - `tests/unit/spec-comparator.spec.ts`
  - `tests/integration/cli-compare-spec.spec.ts`
- Supporting docs:
  - `docs/spec-compliance.md`

### Reports
- Source:
  - `src/core/reporting/**`
- Tests:
  - relevant integration tests under `tests/integration/`
- Supporting docs:
  - `docs/reports.md`

### Configuration
- Source:
  - `src/config/**`
  - `src/cli/commands/init.command.ts`
- Tests:
  - `tests/integration/cli-init.spec.ts`
- Supporting docs:
  - `docs/configuration.md`

### Development Workflow
- Source:
  - `scripts/check.sh`, `scripts/mutate.sh`, `scripts/hooks/*`
  - `.dependency-cruiser.js`, `stryker.config.json`
  - `.claude/settings.json`, `.claude/agents/*`, `.claude/skills/tdd/SKILL.md`
- Supporting docs:
  - `docs/development.md`

### Engine Integration
- Plan and progress tracker:
  - `docs/engine-integration-plan.md`
- Project brief (verbatim) and formula status:
  - `docs/engine-project-spec.md`
  - `docs/math-register.md`
- Load when work touches report contracts, language adapters, the metric registry, graph inputs, or base/head diffing.

## Loading Rule
Open only the section relevant to the active task plus its directly linked source, tests, and docs.
