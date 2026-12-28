# Math Register

Every formula in [the project brief](engine-project-spec.md) (sections 5 to 13), with its status in code-health. The generated metric catalog in [metrics.md](metrics.md) covers only the registered file metrics; this register covers everything.

Status: **Exact** = implements the stated definition. **Approx** = named after the definition but computes something simpler. **Own** = a code-health formula that differs from the brief. **None** = not implemented.

References have not been checked against the original publications.

## Implemented Or Partly Implemented

| Brief | Item | Status | What the code does | Where (under `src/`) |
| --- | --- | --- | --- | --- |
| 5.1 | Cyclomatic (McCabe 1976) | Approx | 1 plus decision points of the file model per unit (rules in [counting-rules.md](counting-rules.md)), summed per file; formula version 2. Citation unchecked | `core/metrics/complexity/control-flow-complexity.ts` |
| 5.2 | Cognitive (Campbell 2018) | Approx | SonarSource-style nesting rules on the file model; indirect recursion not detected; formula version 2. Citation unchecked | `core/metrics/complexity/cognitive-score.ts` |
| 5.3 | NPath (Nejmeh 1988) | Approx | path counts on the file model, no cap; `try` is a project rule, early exits and infeasible paths ignored; formula version 2. Citation unchecked | `core/metrics/complexity/npath-count.ts` |
| 5.5 | Halstead volume, difficulty, effort (Halstead 1977) | Approx | operators and operands of the file model (types and imports excluded), file totals; formula version 2. Citation unchecked | `core/metrics/maintainability/halstead.metric.ts` |
| 5.6 | Maintainability Index | Approx | `(171 - 5.2 ln V - 0.23 CC - 16.2 ln LOC) * 100/171` with real Halstead volume `V`, file cyclomatic `CC` and code lines; coefficients cited to Coleman et al. 1994 (index originates with Oman and Hagemeister 1992); formula version 2. Citations unchecked | `core/metrics/maintainability/maintainability-index.metric.ts` |
| 5.7 | LOC, logical LOC, comment lines | Own | physical lines, AST statement count, comment lines without trailing comments | `core/adapters/typescript/` |
| 5.7 | Duplication density | Own | repeated normalized lines across files | `core/metrics/maintainability/duplication.metric.ts` |
| 6.1 | LCOM | Own | LCOM-HS (Henderson-Sellers 1996), not LCOM1: `(m - sum/f)/(m - 1)` | `core/metrics/design/lcom-hs.metric.ts` |
| 6.2 | Instability `Ce/(Ca+Ce)` (Martin 1994) | Exact | per package | `core/metrics/coupling/package-stability.metric.ts` |
| 7.1, 7.2 | Fan-in, fan-out | Own | import counts, not distinct neighbours | `core/metrics/coupling/` |
| 7.4 | Dependency depth | Own | longest import path; a back edge in a cycle counts 0 | `core/architecture/dependency-graph.ts` |
| 7.6 | Cycle detection | Own | depth-first enumeration of cycles, not Tarjan's SCC | `core/architecture/dependency-graph.ts` |
| 7.10 | Architecture violations | Own | layer and domain rules; score `100 - 12*errors - 5*warnings` | `core/architecture/architecture-validator.ts` |
| 8.1 | Line and branch coverage | Exact | read from LCOV | `core/metrics/coverage/lcov-reader.ts` |
| 10.1 | Churn (Nagappan and Ball 2005) | Own | commits touching a file in 90 days, not lines added plus deleted | `core/git/churn-reader.ts` |
| 10.3 | Temporal coupling (Zimmermann et al. 2004) | Own | `shared / min(commitsA, commitsB)`; no Jaccard or lift | `core/git/change-coupling.ts` |
| 13.1 | Health score | Own | weighted sum of five sub-scores with threshold penalties; testability is 50 without coverage | `core/scoring/health-score-calculator.ts` |
| 13.2 | Review priority | Own | `complexity * churn * (1 + CRAP)`; thresholds 35/60/80 | `core/git/hotspot-calculator.ts` |
| 13.6 | Completeness | Own | resolved relative imports and coverage only | `core/reporting/report-v1/metrics.ts` |
| not in brief | CRAP (Savoia and Evans 2007) | Exact | `c^2 (1 - coverage)^3 + c` | `core/metrics/testability/crap-score.metric.ts` |
| not in brief | Effective coverage | Own | line and branch blend, branch weight 0.2 to 0.6 by complexity | `core/metrics/testability/effective-coverage.metric.ts` |

## Not Implemented

| Brief | Items |
| --- | --- |
| 5 | Maximum nesting depth (5.4) |
| 6 | WMC, DIT, NOC, CBO, RFC (6.1); abstractness and distance from the main sequence (6.2) |
| 7 | Graph density, change impact, betweenness, PageRank, eigenvector centrality, graph comparison |
| 8 | MC/DC, data-flow, boundary and partition coverage, mutation score as a product metric, test matrices and contribution, weighted coverage, flakiness, property and contract checks |
| 9 | Set cover, budgeted coverage, marginal gain |
| 10 | Change frequency, entropy, ownership concentration, metric regression |
| 11 | All statistics |
| 12 | All retrieval mathematics (kestrel-vec) |
| 13 | Test effectiveness, architecture conformity ratio, change exposure, model validation |

Mutation testing is used on code-health's own tests (`npm run mutate`); it is not a metric the product reports.

## Known Issues

- Without coverage data the testability sub-score is 50, an invented value. To be resolved with the Phase 3 scoring changes.
