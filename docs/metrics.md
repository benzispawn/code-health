# Metrics Reference

This page explains the metric thresholds used by Code Health and how to interpret them.

Thresholds are configurable in `code-health.config.ts`. The values below are practical defaults for NestJS and TypeScript services.

## Complexity

### Cyclomatic Complexity

Cyclomatic complexity estimates how many execution paths exist in a function. Reports sum it over the top-level functions of a file, and the configured threshold is compared with that file sum.

| Value | Rating | Meaning |
| ---: | --- | --- |
| 1-5 | Good | Simple path structure |
| 6-10 | Acceptable | Some branching, still manageable |
| 11-20 | Risky | Harder to test exhaustively |
| 21+ | Critical | Strong refactor candidate |

Common causes:

- many `if` branches
- `switch` statements
- loops
- `catch` blocks
- boolean operators like `&&` and `||`

What to do:

- extract named decision functions
- use guard clauses
- move policy decisions into strategies or domain services
- split orchestration from business rules

### Cognitive Complexity

Cognitive complexity estimates how difficult the function is for a person to understand.

| Value | Rating | Meaning |
| ---: | --- | --- |
| 1-7 | Good | Easy to read |
| 8-15 | Acceptable | Review if the function changes often |
| 16-30 | Risky | Refactor soon |
| 31+ | Critical | Very difficult to reason about safely |

Common causes:

- nested conditionals
- nested loops
- mixed responsibilities
- long procedural workflows

What to do:

- flatten nesting with early returns
- extract private methods
- introduce small policy objects
- move long workflows into explicit steps

### Function Length

| Lines | Rating |
| ---: | --- |
| 1-25 | Good |
| 26-50 | Acceptable |
| 51-100 | Risky |
| 101+ | Critical |

Long functions are not always wrong, but they deserve attention when combined with branching, churn, or low test coverage.

### Parameter Count

| Parameters | Rating |
| ---: | --- |
| 0-3 | Good |
| 4-5 | Acceptable |
| 6+ | Risky |

High parameter count often means the function wants an input object, DTO, command, or domain value object.

## Maintainability

### Maintainability Index

Code Health normalizes maintainability index to a 0-100 score.

| Score | Rating |
| ---: | --- |
| 80-100 | Good |
| 65-79 | Acceptable |
| 40-64 | Risky |
| 0-39 | Critical |

Low maintainability usually means several signals are present at once: size (Halstead volume and lines of code) and complexity. The index is computed per file from file totals, and the threshold is compared with that file value.

### Duplication

Duplication is the percentage of meaningful code lines that also appear elsewhere in the scanned project. The duplication command also reports repeated blocks with file and line ranges.

| Percent | Rating |
| ---: | --- |
| 0-2 | Excellent |
| 3-5 | Good |
| 6-10 | Medium |
| 11-20 | Bad |
| 21+ | Extreme Bad |

Inspect duplication with:

```bash
code-health duplication
```

Or append details to a scan:

```bash
code-health scan --duplication
```

Code Health ignores imports, short lines, braces-only lines, and comments when detecting duplicate blocks.

### File Length

| Lines | Rating |
| ---: | --- |
| 1-200 | Good |
| 201-300 | Acceptable |
| 301-500 | Risky |
| 501+ | Critical |

For NestJS services, long files often indicate that application orchestration, business policy, persistence, and integration code have merged.

## Coupling

### Fan-out

Fan-out is the number of imports a file has.

| Imports | Rating |
| ---: | --- |
| 0-6 | Good |
| 7-12 | Acceptable |
| 13-20 | Risky |
| 21+ | Critical |

High fan-out is especially risky in controllers and services because it can indicate too many responsibilities.

### Fan-in

Fan-in is the number of files importing a file.

High fan-in is not always bad. It can mean the file is a stable shared abstraction. It becomes risky when the file also has high complexity, high churn, or low test coverage.

### Circular Dependencies

Circular dependencies are architecture findings, not just coupling findings.

They make module boundaries harder to understand and can cause runtime problems in NestJS dependency injection.

### Dependency Depth

Dependency depth is the longest outgoing dependency chain from a file.

| Depth | Rating |
| ---: | --- |
| 0-2 | Good |
| 3-5 | Acceptable |
| 6-8 | Risky |
| 9+ | Critical |

Deep chains can make changes harder to reason about because a file indirectly depends on many implementation details.

## Testability

Code Health reads LCOV coverage from:

```txt
coverage/lcov.info
```

Supported coverage metrics:

- line coverage
- branch coverage

If no coverage signal is available for a file, Code Health uses a neutral default for testability scoring instead of assuming the file is well tested.

## Git Risk

### Churn

Churn is how often a file has changed recently.

High churn is not bad by itself. It becomes important when combined with:

- high complexity
- architecture violations
- low maintainability
- low test confidence

## Architecture Surface

### API Surface Size

API surface combines:

- public exports
- public controllers
- public endpoints

A large API surface is not automatically bad, but it increases the amount of behavior that other code can depend on.

### Package Cycles

Package cycles are circular dependencies between directories/packages rather than only individual files.

They indicate that module boundaries may be unclear even when the file-level cycle is small.

## Recommended Reading Order

When reviewing a report:

1. Check architecture errors.
2. Check hotspots.
3. Check files with high cognitive complexity.
4. Check low maintainability files.
5. Check coupling only after understanding the feature boundary.

## Metric Catalog

Generated from the metric registry by `npm run docs:metrics` (run `npm run build` first). Do not edit between the markers.

<!-- metric-catalog:start -->

| id | name | classification | reference | formula version | range | on missing | limitations |
| --- | --- | --- | --- | --- | --- | --- | --- |
| `cohesion.lcom-hs.average` | Average LCOM-HS | published-metric | Henderson-Sellers (1996), Object-Oriented Metrics: Measures of Complexity | legacy-1 | >= 0 | not-applicable | Not applicable when no class in the file has more than one field and more than one method; averaged over the classes where it is defined. |
| `complexity.cognitive` | Cognitive complexity | published-metric | Campbell (2018), Cognitive Complexity: An Overview and Evaluation | 2 | >= 0 | unknown | Computed from the language-neutral file model, so words in comments and strings never count. Nested functions fold into the enclosing unit, and each top-level unit is summed per file; a file without functions scores 0. Nesting is taken from the structure of the model, not from line shapes; results can still differ from the SonarSource specification in edge cases. |
| `complexity.cyclomatic` | Cyclomatic complexity | published-metric | McCabe (1976), A Complexity Measure | 2 | >= 0 | unknown | Computed from the language-neutral file model, so words in comments and strings never count. Nested functions fold into the enclosing unit, and each top-level unit is summed per file; a file without functions scores 0. Each decision point and each short-circuit operator adds 1. |
| `complexity.npath` | NPath complexity | published-metric | Nejmeh (1988), NPATH: a measure of execution path complexity and its applications | 2 | >= 0 | unknown | Computed from the language-neutral file model, so words in comments and strings never count. Nested functions fold into the enclosing unit, and each top-level unit is summed per file; a file without functions scores 0. The path count has no cap, so large functions can produce very large values. |
| `coupling.dependency-depth` | Dependency depth | heuristic | - | legacy-1 | >= 0 | unknown | Computed over the resolved import graph of scanned files (files left out by exclude patterns are not seen); a back edge in a cycle contributes 0, so depth inside cycles is order dependent. Unknown for --domain runs. |
| `coupling.fan-in` | Fan-in | tool-convention | - | legacy-1 | >= 0 | unknown | Counts imports that resolve to a scanned file (files left out by exclude patterns are not seen); unresolved and package imports are ignored, and one file importing this file twice counts twice. Unknown for --domain runs. |
| `coupling.fan-out` | Fan-out | tool-convention | - | legacy-1 | >= 0 | unknown | Counts package and unresolved imports; a named import counts once for each scanned file that declares its names, so files left out by exclude patterns can lower the count. Unknown for --domain runs. |
| `coverage.branch` | Branch coverage | tool-convention | - | legacy-1 | 0 to 100 | unknown | Read from coverage/lcov.info and rounded to a whole percent; unknown when the file has no LCOV record or no instrumented branches. |
| `coverage.line` | Line coverage | tool-convention | - | legacy-1 | 0 to 100 | unknown | Read from coverage/lcov.info and rounded to a whole percent; unknown when the file has no LCOV record or no instrumented lines. |
| `duplication.percent` | Duplication percent | heuristic | - | legacy-1 | 0 to 100 | unknown | Compares whitespace-normalized lines of at least 20 characters (imports, comments and lone braces ignored) across scanned files (files left out by exclude patterns are not seen), rounded to a whole percent; repetition inside one file is not counted and renamed clones are missed. Unknown for --domain runs. |
| `halstead.difficulty` | Halstead difficulty | published-metric | Halstead (1977), Elements of Software Science | 2 | >= 0 | unknown | Counts operators and operands of the file model; types and imports are excluded. Values are measured per file, and effort is a historical estimate, not a time. |
| `halstead.effort` | Halstead effort | published-metric | Halstead (1977), Elements of Software Science | 2 | >= 0 | unknown | Counts operators and operands of the file model; types and imports are excluded. Values are measured per file, and effort is a historical estimate, not a time. |
| `halstead.volume` | Halstead volume | published-metric | Halstead (1977), Elements of Software Science | 2 | >= 0 | unknown | Counts operators and operands of the file model; types and imports are excluded. Values are measured per file, and effort is a historical estimate, not a time. |
| `history.churn` | Churn | tool-convention | - | legacy-1 | >= 0 | unknown | Counts .ts file touches over the last 90 days of git history (fixed window); unknown when git is unavailable, 0 when git works but the file has no commits in the window. |
| `maintainability.index` | Maintainability index | published-metric | Coleman, Ash, Lowther and Oman (1994), Using metrics to evaluate software system maintainability | 2 | 0 to 100 | unknown | The index originates with Oman and Hagemeister, 1992. Uses the real Halstead volume of the whole file (file totals) with the file cyclomatic complexity and lines of code, with natural-log terms rescaled to 0-100. Types and imports are excluded from the Halstead counts. |
| `nestjs.controller-count` | NestJS controller count | heuristic | - | legacy-1 | >= 0 | unknown | Text-based decorator detection; aliased decorators are missed. |
| `nestjs.endpoint-count` | NestJS endpoint count | heuristic | - | legacy-1 | >= 0 | unknown | Text-based decorator detection; aliased decorators are missed. |
| `size.comment-lines` | Comment lines | tool-convention | - | legacy-1 | >= 0 | unknown | Text-based detection; trailing // comments after code are not counted and comment markers inside strings may be miscounted. |
| `size.loc.logical` | Logical lines of code | tool-convention | - | legacy-1 | >= 0 | unknown | Counts only variable, expression, return, if, loops, switch, try, throw, break and continue statements; declarations, imports and exports are not counted. |
| `size.loc.physical` | Physical lines of code | tool-convention | - | legacy-1 | >= 0 | unknown | Counts every line, including blanks and comments. |
| `testability.crap` | CRAP score | tool-convention | - | legacy-1 | >= 0 | unknown | Uses the CRAP formula (complexity^2 * (1 - coverage)^3 + complexity, popularised by Crap4j) at file level, not per method, with complexity = max(cyclomatic, cognitive) and a blended line and branch coverage; unknown without line coverage. |

<!-- metric-catalog:end -->
