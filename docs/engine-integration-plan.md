# Engine Integration Plan

Status tracker and design for turning code-health into the rules-and-metrics stage of the multi-language analysis engine (with repo-graph and kestrel-vec).

- Shared design doc: https://claude.ai/artifact/2c6fH4cbP6s4UHcjvf4z3Z
- This file is the source of truth for progress. Update the tracker in the same change that completes a step.

## Progress

| Phase | Title                               | Status              | Version | CLI impact                                          |
| ----- | ----------------------------------- | ------------------- | ------- | --------------------------------------------------- |
| 0     | Housekeeping                        | Done                | 0.2.x   | None                                                |
| 1     | Versioned, reproducible output      | Done (see deferred) | 0.3.0   | New `json-v1` and `sarif` formats; `json` unchanged |
| 2     | Metric registry                     | In progress         | 0.3.x   | None                                                |
| 3     | Language-neutral model and adapters | In progress         | 0.4.0   | Metric values change                                |
| 4     | Graph and inventory inputs          | Not started         | 0.4.x   | New optional flag                                   |
| 5     | Base-vs-head and incremental runs   | Not started         | 0.5.0   | New command                                         |

Status values: Not started, In progress, Done.

## Context And Goals

code-health owns, inside the engine:

- metric computation over a language-neutral model of each file
- rule evaluation that turns metrics and graph facts into findings
- scoring, review priority and the versioned report contract

Goals:

1. Deterministic output: same inputs and engine version give byte-identical reports.
2. Language support through adapters: TypeScript, Python, Go, Rust, Java.
3. A versioned, schema-checked report and SARIF output.
4. Every metric carries its definition, formula version and missing-data behavior.
5. Base-vs-head comparison for pull requests.

Non-goals here: AWS service layer, GitHub App, mutation testing, SBOM/CBOM, kestrel-vec integration.

## Baseline (v0.2.0)

Measured on `feature/version2-metrics`: typecheck passes, 49/49 tests pass, lint clean, dependency-cruiser 1 warning (unused logger).

Keep:

- CLI over core over shared layering; small pure metric functions
- metric promotion order from `docs/metrics-roadmap.md`
- correct CRAP, LCOM-HS and instability formulas; weights validated to sum to 1
- coverage and CRAP reported as absent when there is no data

| Gap                                 | Evidence                                                                                                                                                                                                  | Phase |
| ----------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----- |
| TypeScript/NestJS wired into core   | `ts-morph` passed through `scanProject`; `.ts` hardcoded in `file-scanner.ts` and `churn-reader.ts`; `controllerCount`/`endpointCount` in `FileMetrics`                                                   | 3     |
| Complexity metrics are text regexes | cyclomatic returns 9 for `function f(a?: {b?: number}) { return a?.b ?? 0; } // if for while` (true value about 2); NPath is `2^decisions` capped at 1000; MI uses a volume stand-in, not Halstead volume | 3     |
| Output not reproducible             | two `new Date()` calls in `project-scanner.ts`; `scan.commit` never set; churn window relative to wall clock; absolute paths and full config in report                                                    | 1     |
| Unknown reported as 0               | `churn ?? 0` without git; zero defaults for fan-in, dependency depth, duplication                                                                                                                         | 1     |
| No consumable contract              | no JSON Schema, no `schemaVersion`, no SARIF; findings lack rule id, line range, fingerprint                                                                                                              | 1     |
| Hardcoded pipeline                  | 215-line `scanProject`; `validateArchitecture` runs twice; no metric registry                                                                                                                             | 2     |
| Graph owned locally                 | `DependencyEdge` is `{from, to}` with no provenance, commit or confidence                                                                                                                                 | 4     |
| No PR mode                          | no base-vs-head comparison, no per-file cache                                                                                                                                                             | 5     |
| Dead code and packaging             | `ast-scanner.ts` and `logger.ts` unused; package depends on itself; `dependency-cruiser` in runtime deps; `.lsp/.cache` committed                                                                         | 0     |

## Target Architecture

```mermaid
flowchart TD
    Src["Source files at head commit"] --> Adapters
    RG["repo-graph edges (optional)"] --> Graph
    subgraph CH["code-health"]
        Adapters["Language adapters<br/>ts-morph: TypeScript<br/>Tree-sitter: Python, Go, Rust, Java"] --> Model["File model<br/>functions, control flow, classes,<br/>fields, imports, annotations"]
        Model --> Graph["Dependency graph<br/>repo-graph input or internal builder"]
        Model --> Frameworks["Framework extensions<br/>NestJS first"]
        Model --> Metrics["Metric registry<br/>versioned formulas + LCOV + git"]
        Frameworks --> Metrics
        Metrics --> Rules["Rules and scoring"]
        Graph --> Rules
        Rules --> Writers["Report writers<br/>JSON, SARIF, Markdown, HTML"]
    end
    Writers --> PR["PR check and annotations"]
    Writers --> Svc["Other engine services"]
```

Only adapters and framework extensions know about a language or framework. Metrics, rules and writers read only the file model and the graph.

## Phases

Every phase follows red -> green: fixtures and tests land before implementation.

### Phase 0: Housekeeping

- [x] Delete `src/core/scanner/ast-scanner.ts` and `src/shared/logger/logger.ts`
- [x] Remove self-dependency on `@rbenzi/code-health`
- [x] Move `dependency-cruiser` to devDependencies
- [x] Untrack and ignore `.lsp/`

Acceptance: test suite green; dependency-cruiser 0 warnings; `npm pack --dry-run` changes only by the deletions.

### Phase 1: Versioned, Reproducible Output

Decision: the versioned report ships behind `--format json-v1` in 0.3.0; `json` stays the default and is unchanged. Making `json-v1` the default is a later minor release.

- [x] `src/contracts/` with report envelope, `Finding`, `Measured<T>`
- [x] JSON Schema for the report (`REPORT_V1_JSON_SCHEMA`, hand-written, validated with ajv in tests)
- [x] `subject.commit` from the HEAD commit (also populates `scan.commit` in legacy reports)
- [x] churn and change coupling anchored to the commit date (only when a v1 format is requested)
- [x] repository-relative paths; `configHash` instead of embedded config
- [x] timestamps isolated in `run` (v1 only)
- [x] `--format sarif` writer
- [x] unknown vs zero for churn, coverage, CRAP; not-applicable for LCOM on small classes
- [x] 0.3.0 changelog entry (`[Unreleased]`) and `docs/reports.md` section

Deferred:

- Line ranges in findings: the scanner does not record import or export lines. Findings carry a path only until Phase 3.
- Validation against the official SARIF 2.1.0 JSON Schema: tests check structure and required fields only, because the schema is not vendored.
- `fanIn`, `dependencyDepth` and `duplicationPercent` cannot yet be `unknown` for languages without that support (Phase 3).
- Parse errors and `--domain` make report-v1 file metrics `unknown`, but summary values, findings and the legacy `json` numbers are still computed from the partial input. So are the fan-in, fan-out, duplication and dependency depth of healthy files that relate to a broken file.
- Legacy `json` still embeds the config, absolute root and wall-clock timestamps.
- JSON Schema is not yet emitted as a standalone file under `docs/`.
- Working-tree changes are not captured: reproducibility holds for a clean tree at `subject.commit`.

Tests added: `tests/unit/report-v1.spec.ts`, `tests/unit/git-anchor.spec.ts`, `tests/integration/cli-report-v1.spec.ts` (19 tests; suite is 68).

Acceptance (met): identical reports for the same commit on different days (checked on this repo, two runs differ only in `run.generatedAt`); every finding has `ruleId`, path and fingerprint.

### Phase 2: Metric Registry

- [x] `MetricDefinition` registry (2a): explicit default registry of the 18 file metrics, validated at register time
- [x] `scanProject` runs registered metrics in dependency order (2b: post-scan metrics through the registry)
- [x] remove duplicate `validateArchitecture` call (2b: call it once)
- [x] generate `docs/metrics.md` catalog from the registry (`npm run docs:metrics`)

Tests: unique ids, no dependency cycles, each metric has a reference or `heuristic` classification.

Acceptance: adding a metric touches only its module and tests; report values identical to Phase 1.

Deferred:

- Per-file source metrics are still computed by the file analysis (`src/core/analysis/`), not by the registry.
- A metric that needs a new value or input also changes `FileMetrics` or `MetricCollectContext`, so "adding a metric touches only its module and tests" holds only for metrics built from existing fields and inputs.

Note: value-affecting metric work (keyword counts, MI volume stand-in) stays in Phase 3; the catalog documents these limitations honestly.

### Phase 3: Language-Neutral Model And Adapters

Delivered in slices; 3a and 3b leave report values unchanged, 3c onwards changes them and ships as 0.4.0.

- 3a: `FileModel`, `LanguageAdapter` and the TypeScript adapter
- 3b: NestJS framework extension
- 3c: complexity, Halstead and MI computed from the model, by [the counting rules](counting-rules.md) (done: 3c-1 facts and formulas; 3c-2 reports use them, formula version `2`, shipped as 0.4.0)
- 3d: Tree-sitter adapters (adds dependencies)
- 3e: file discovery and churn by adapter extensions
- 3f: no numbers from partial input

- [x] define `FileModel` and `LanguageAdapter`
- [x] TypeScript adapter wrapping ts-morph
- [x] NestJS framework extension (decorators, controllers, endpoints)
- [x] cyclomatic, cognitive, NPath, Halstead, MI computed from the model
- [ ] Tree-sitter adapters, in that order:
  - [x] Python (3d-1)
  - [x] Go (3d-2)
  - [x] Rust (3d-3)
  - [ ] Java (3d-4)
- [ ] file discovery and churn driven by registered adapter extensions
- [ ] summary values, findings and legacy `json` numbers no longer computed from broken or domain-limited input, including healthy files that relate to a broken file (deferred from Phase 1; legacy `json` changes need their own decision)

Deferred from 3a:

- JSON Schema for the file model is not published; the contract is TypeScript types only (`src/contracts/file-model.ts`).
- The model has no `contentHash` or file-level `annotations` yet, and the adapter declares no `capabilities`. Functions still carry source text, which no metric reads since 3c-2; removing the field is deferred.
- `load` and `parse` are synchronous and differ from the `parse(file)` draft below. `web-tree-sitter` loads grammars asynchronously, so this has to be settled before 3d.
- The model assumes methods sit inside their class and each import resolves to one file, which does not fit Go or Rust (settle in 3d).
- Unused-export analysis still reads the ts-morph `Project` directly.

Decided for 3d (2026-12-28): adapters load asynchronously and parse synchronously (`load` returns a Promise, `parse(path)` stays synchronous); grammars come from `@vscode/tree-sitter-wasm` (one package with Python, Go, Rust and Java as `.wasm`, no install scripts, about 22 MB unpacked; the per-language packages run `node-gyp-build` on install, which can fail where there is no prebuilt binary, such as Alpine), loaded only for languages found in the scan, with `web-tree-sitter`; `load` may return a value or a Promise, so `scanProject` stays synchronous for TypeScript until 3e makes discovery adapter-driven; controller and endpoint counts stay 0 for non-listed languages until 3f; 3d-1 is the foundation plus Python, and Go, Rust and Java follow as 3d-2 to 3d-4. Adapter discovery of files in the scanner is 3e, so 3d adapters are reachable through the adapter contract and tests, not yet the CLI.

Delivered in 3d-1: the grammar loader (`src/core/adapters/tree-sitter/`) and the Python adapter (`src/core/adapters/python/`): file facts, units and control flow, Halstead and code lines, following the Python section of `docs/counting-rules.md`. Contract changes: `LanguageAdapter.load` may return a Promise, and the `loop` node has `extraDecisions` (comprehension clauses; NPath now also counts loops inside expressions). TypeScript values do not change. Known limits of 3d-1:

- Imports inside `if` or `try` blocks are not seen; only module-level imports are.
- A loop or function inside a `try` `else` clause still multiplies NPath, although the rules say `else` is ignored.
- The adapter is not reachable from the CLI until 3e; `scanProject` does not call it.
- Controller and endpoint counts are 0 for Python until 3f.
- A single `and` or `or` chain of more than about 1,000 terms inside a function overflows the stack in the control-flow mapper; line counts, Halstead and code lines are iterative and handle 20,000 terms.
- Rust and Java are not started.

Delivered in 3d-2: the Go adapter (`src/core/adapters/go/`), following the Go section of `docs/counting-rules.md`; same loading and reach as Python (adapter contract and tests, not the CLI until 3e). TypeScript and Python values do not change. Known limits of 3d-2:

- The adapter's mapper follows `else if` and `&&`/`||` chains with loops and handles 20,000 terms, but the complexity calculators in `src/core/metrics/complexity` recurse over the model, so a chain of roughly 5,000 terms or more overflows the stack when its metrics are computed (the same limit applies to any language).
- A call to a generic function with explicit type arguments, `F[int](x)`, is parsed as a type conversion, so the name `F` is not counted as an operand. In a type switch, `nil` in a `case` is read as a type and not counted.
- Exported methods are not counted in `publicExportCount`; only functions, types, constants and variables are. These three Go points are accepted limits (2026-12-29), written into the Go counting rules.

Delivered in 3d-3: the Rust adapter (`src/core/adapters/rust/`), following the Rust section of `docs/counting-rules.md`; same loading and reach as Python and Go (adapter contract and tests, not the CLI until 3e). Contract change: a `switch` node has an optional `exhaustive` flag; when set, NPath adds no path for "no case matched". Only Rust sets it (for `match`), so TypeScript, Python and Go values do not change. Known limits of 3d-3:

- Only top-level items are scanned for classes, imports, `mod foo;` edges and public exports; items inside an inline `mod { ... }` block are not (their functions are still units and their tokens still count).
- A 2018-style path such as `use foo::Bar` that names a sibling `mod foo;` is read as an external crate, not resolved; only `crate::`, `self::` and `super::` paths resolve. `#[path = "..."]` is ignored.
- The body of a macro invocation (`println!(...)`) is an unparsed token tree: branches inside it add nothing to cyclomatic, cognitive or NPath. A `macro_rules!` definition is not a unit; its tokens count for Halstead as written.
- A `trait` declaration is skipped for Halstead as a whole, so the tokens of a default-bodied trait method are not counted, although the method is a unit for complexity.
- The mapper follows `else if` and `&&`/`||` chains with loops, but the complexity calculators recurse over the model: NPath overflows the stack at about 3,000 terms in one `&&` chain, and cyclomatic and cognitive at higher counts (any language).
- Decorators of an item are read only from attributes directly above it; exported methods are not counted in `publicExportCount`.

Deferred from 3b:

- Framework extensions read the decorator names already on classes and functions; the model's file-level `annotations` (see the draft below) are not added.
- `analyzeFileModel` calls the NestJS extension directly: there is no extension registry, and `project.framework` does not select or disable it.
- For a language the extension does not list, `controllerCount` and `endpointCount` are 0, not `not-applicable`, because `FileMetrics` holds plain numbers. No adapter produces such a model yet; settle before 3d.
- Both counts are still fields of `FileMetrics` and the summary, read by scoring and reporters.
- Unused-export analysis keeps its own list of NestJS decorators (`src/core/dead-code/unused-exports.ts`).

Deferred from 3c:

- Indirect recursion is not detected (needs a call graph).
- Per-function values come from the enclosing top-level unit, so a nested function reports its parent's values; a function with no unit (no body) reports cyclomatic 1, cognitive 0, NPath 1.
- Complexity thresholds still compare against whole-file sums; no per-function thresholds yet.
- Legacy `json` complexity and maintainability numbers changed in 0.4.0 without a separate opt-in.

Tests: per-language fixtures with hand-counted values; property tests (cyclomatic >= 1, adding a branch never lowers it); optional-chaining regression fixture.

Acceptance: five languages pass their fixtures; unsupported metrics report `unknown`, never 0.

### Phase 4: Graph And Inventory Inputs

- [ ] `--graph <file>` accepting repo-graph edges (from, to, kind, provenance, commit, confidence)
- [ ] `DependencyEdge` extended with the same fields
- [ ] internal builder kept as offline fallback; `inputs.graphSource` recorded

Tests: conformance test (internal builder and repo-graph export give the same edges); low-confidence edges reported but not counted as violations.

### Phase 5: Base-vs-Head And Incremental Runs

- [ ] `diff --base <sha> --head <sha>`: metric deltas, new/resolved findings, edge changes
- [ ] per-file cache keyed by content hash, adapter version, formula version

Acceptance: a PR touching 5 files in a 1,000-file fixture re-parses only those files and their dependents.

## Contracts (Drafts)

Settled in Phase 1 (report, finding, measured value) and Phase 3 (adapter, file model). Published as JSON Schema from `src/contracts/` (not yet for the adapter and file model; `src/contracts/file-model.ts` is authoritative for those).

```ts
type Measured<T> =
  | { status: 'measured'; value: T }
  | {
      status: 'unknown';
      reason: 'input-missing' | 'unsupported-language' | 'parse-error';
    }
  | { status: 'not-applicable' };

interface CodeHealthReport {
  schemaVersion: '1.0.0';
  engine: { name: 'code-health'; version: string };
  subject: { repo: string; commit: string; base?: string };
  inputs: {
    configHash: string;
    adapters: AdapterInfo[];
    graphSource: 'internal' | 'repo-graph';
  };
  completeness: Record<string, number>; // 0..1 per fact type
  metrics: MetricResult[];
  findings: Finding[];
  run?: { startedAt: string; durationMs: number }; // excluded from determinism checks
}

interface Finding {
  ruleId: string;
  ruleVersion: string;
  level: 'note' | 'warning' | 'error';
  location: { path: string; startLine: number; endLine: number };
  fingerprint: string; // maps to SARIF partialFingerprints
  message: string;
  evidence: {
    metricId?: string;
    value?: unknown;
    threshold?: unknown;
    edges?: string[];
  };
}

interface MetricDefinition {
  id: string;
  formulaVersion: string;
  scope: 'function' | 'class' | 'file' | 'package' | 'project';
  classification:
    | 'established'
    | 'published-metric'
    | 'estimator'
    | 'predictive'
    | 'tool-convention'
    | 'heuristic';
  reference?: { author: string; title: string; year: number; url?: string };
  requires: string[];
  range: { min?: number; max?: number };
  onMissing: 'unknown' | 'not-applicable';
  compute(input: MetricInput): Measured<number>;
}

interface LanguageAdapter {
  id: string;
  version: string;
  extensions: string[];
  capabilities: Set<
    'functions' | 'cfg' | 'halstead' | 'imports' | 'classes' | 'fields'
  >;
  parse(file: SourceInput): FileModel;
}

interface FileModel {
  path: string;
  contentHash: string;
  language: string;
  functions: FunctionModel[];
  classes: ClassModel[];
  imports: ImportModel[];
  annotations: Annotation[]; // read only by framework extensions
}
```

## Risks

| Risk                                       | Mitigation                                                                                         |
| ------------------------------------------ | -------------------------------------------------------------------------------------------------- |
| Correct metrics change existing scores     | minor version + changelog; keep old values under a `legacy` formula version for one release        |
| Tree-sitter grammars differ per language   | map grammar nodes to a small neutral set of control constructs; hand-counted fixtures per language |
| Tree-sitter lacks type-aware facts         | report `completeness` per fact type; use SCIP indexes when available                               |
| Local and repo-graph builders drift        | conformance test in Phase 4                                                                        |
| Native Tree-sitter bindings break installs | prefer `web-tree-sitter` unless benchmarks rule it out                                             |

## Open Decisions (before Phase 3)

- [ ] Tree-sitter binding: `web-tree-sitter` or native packages
- [ ] Keep ts-morph for TypeScript, or Tree-sitter with ts-morph for type-aware extras
- [ ] Adapter transport for non-TypeScript adapters: in-process only, or JSON (later Protocol Buffers) over stdin/stdout
- [ ] `schemaVersion` policy: what counts as breaking
- [ ] Where the repo-graph edge format is defined
