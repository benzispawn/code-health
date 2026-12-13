<!-- Source: the engine project brief as provided by the maintainer. Kept verbatim; do not edit to
     reflect implementation. Status and corrections live in docs/math-register.md and
     docs/engine-integration-plan.md. -->

# Project — Language-Agnostic Code Intelligence and Software Quality Engine

## 1. Objective

Design and implement a deterministic, mathematically grounded software engineering analysis engine capable of evaluating source code, software architecture, pull requests, test quality, maintainability, change impact, and engineering risk across multiple programming languages.

The engine should produce reproducible, explainable, evidence-based evaluations with minimal dependence on LLMs.

The system should integrate three existing projects:

- code-health — TypeScript static analysis and software quality evaluation.
- repo-graph — Go repository graph and dependency analysis.
- kestrel-vec — Rust vector database and semantic retrieval.

## 2. Architectural principles

- Language-agnostic analysis core.
- Deterministic evaluation.
- Incremental analysis.
- Explainable scoring.
- Local-first execution.
- Offline analysis support.
- Cross-repository analysis.
- Multi-language repositories.
- Framework-specific extensions.
- Pluggable metric engines.
- Pluggable language adapters.
- Immutable analysis snapshots.
- Content-addressable caching.
- Versioned mathematical models.
- Reproducible results.
- Evidence-based recommendations.
- Explicit confidence and uncertainty.
- Independent static and dynamic analysis.
- Optional semantic retrieval.
- CLI, SDK, API and CI/CD integration.

## 3. Technology stack

### Analysis engine

- Rust for performance-intensive analysis.
- Go for repository graph operations.
- TypeScript for existing code-health functionality and orchestration.
- Python for experimental statistical analysis and model validation.

### Parsing and semantic analysis

- Tree-sitter.
- SCIP — Source Code Intelligence Protocol.
- Language-specific compiler APIs.
- Abstract Syntax Tree (AST).
- Concrete Syntax Tree (CST).
- Intermediate Representation (IR).
- Static Single Assignment (SSA).
- Symbol resolution.
- Type resolution.
- Scope resolution.
- Data-flow analysis.
- Control-flow analysis.
- Interprocedural analysis.

### Storage

- SQLite for local structured metadata.
- S3 for immutable analysis artifacts.
- DynamoDB for distributed job metadata.
- repo-graph for graph relationships.
- kestrel-vec for semantic indexing.
- Protocol Buffers for language-independent communication.
- JSON Schema for public data contracts.

### AWS infrastructure

- GitHub App.
- GitHub Webhooks.
- API Gateway.
- AWS Lambda.
- Amazon SQS.
- AWS Step Functions where orchestration requires it.
- ECS Fargate for resource-intensive analysis.
- S3 for snapshots and reports.
- DynamoDB for job tracking and idempotency.
- CloudWatch.
- OpenTelemetry.

### Output formats

- JSON.
- Markdown.
- HTML.
- SARIF.
- GitHub Checks API.
- GitHub Pull Request annotations.
- CycloneDX for applicable inventory reports.
- CBOM for cryptographic inventory.

## 4. Graph representations

Implement distinct graph representations for different analyses.

- Abstract Syntax Tree (AST).
- Control Flow Graph (CFG).
- Call Graph (CG).
- Data Flow Graph (DFG).
- Program Dependence Graph (PDG).
- System Dependence Graph (SDG).
- Code Property Graph (CPG).
- Module Dependency Graph.
- Package Dependency Graph.
- Class Dependency Graph.
- Inheritance Graph.
- Repository Dependency Graph.
- Cross-Repository Dependency Graph.
- Test-to-Code Coverage Graph.
- Test-to-Mutation Graph.
- Historical Change Coupling Graph.
- Architecture Constraint Graph.
- Requirement-to-Implementation Graph.
- Requirement-to-Test Graph.
- Semantic Similarity Graph.

Graph nodes may represent:

- Repositories.
- Packages.
- Modules.
- Files.
- Classes.
- Interfaces.
- Functions.
- Methods.
- Variables.
- Statements.
- Branches.
- API endpoints.
- Event consumers.
- Tests.
- Requirements.
- Architectural decisions.
- Dependencies.

Graph edges may represent:

- CONTAINS.
- IMPORTS.
- REFERENCES.
- CALLS.
- IMPLEMENTS.
- EXTENDS.
- READS.
- WRITES.
- DEPENDS_ON.
- INJECTS.
- PUBLISHES.
- CONSUMES.
- TESTS.
- COVERS.
- KILLS_MUTANT.
- CO_CHANGES_WITH.
- SATISFIES.
- VIOLATES.
- SIMILAR_TO.

Each edge should include provenance, source location, extraction method, commit SHA and resolution confidence.

## 5. Mathematical foundations

### 5.1 Cyclomatic Complexity

Author: Thomas J. McCabe.
Paper: A Complexity Measure.
Year: 1976.

Formula:

M = E - N + 2P

For a single connected function:

M = E - N + 2

Where:

- E = control-flow edges.
- N = control-flow nodes.
- P = independent control-flow graph components.

For simple binary decisions:

M = Decisions + 1

Applications:

- Function complexity.
- Independent control-flow paths.
- Testing complexity.
- Complexity regression detection.

### 5.2 Cognitive Complexity

Author: G. Ann Campbell.
Paper: Cognitive Complexity — A New Way of Measuring Understandability.
Organization: SonarSource.

Conceptual formula:

Cog(f) = Σ(structural_increment + nesting_increment)

Evaluate:

- Nested conditions.
- Loops.
- Recursion.
- Logical operator sequences.
- Control-flow interruptions.
- Exception handling.

Implement the published counting rules and document language-specific differences.

### 5.3 NPath Complexity

Author: Brian A. Nejmeh.
Paper: NPATH — A Measure of Execution Path Complexity and Its Applications.
Year: 1988.

For simple sequential independent structures:

NPath(sequence) = Π NPath(statement_i)

For a simple binary branch with an atomic condition:

NPath(if_else) = NPath(then) + NPath(else)

Applications:

- Acyclic execution path estimation.
- Combinatorial complexity.
- Test scenario estimation.

Implement the full language-specific recurrence rules and account for infeasible paths and early exits.

### 5.4 Maximum Nesting Depth

Formula:

ND(f) = max(depth(statement))

Applications:

- Readability.
- Structural complexity.
- Refactoring candidates.

### 5.5 Halstead Software Science

Author: Maurice H. Halstead.
Book: Elements of Software Science.
Year: 1977.

Variables:

- n1 = distinct operators.
- n2 = distinct operands.
- N1 = total operator occurrences.
- N2 = total operand occurrences.

Vocabulary:

n = n1 + n2

Length:

N = N1 + N2

Estimated length:

N_hat = n1 × log2(n1) + n2 × log2(n2)

Volume:

V = N × log2(n)

Difficulty:

D = (n1 / 2) × (N2 / n2)

Effort:

E = D × V

Treat effort as a historical model requiring empirical validation.

### 5.6 Maintainability Index

Authors: Paul Oman and Jack Hagemeister.
Paper: Metrics for Assessing a Software System's Maintainability.
Year: 1992.

Normalized Visual Studio variant:

MI = max(0, 100 × (171 - 5.2 × ln(V)
     - 0.23 × CC - 16.2 × ln(LOC)) / 171)

Where:

- V = Halstead volume.
- CC = cyclomatic complexity.
- LOC = source lines of code.

### 5.7 Lines of Code

- LOC — Lines of Code.
- SLOC — Source Lines of Code.
- LLOC — Logical Lines of Code.
- CLOC — Comment Lines of Code.
- Blank lines.
- Executable lines.
- Function length.
- Class length.
- Module length.

Comment density:

CD = CommentLines / TotalLines

Duplication density:

DD = DuplicatedLines / EligibleLines

## 6. Object-oriented software metrics

### 6.1 Chidamber and Kemerer Metrics Suite

Authors: Shyam R. Chidamber and Chris F. Kemerer.
Paper: A Metrics Suite for Object Oriented Design.
Year: 1994.

### Weighted Methods per Class (WMC)

WMC = Σ complexity(method_i)

### Depth of Inheritance Tree (DIT)

DIT = maximum inheritance distance to a root class

### Number of Children (NOC)

NOC = number of immediate subclasses

### Coupling Between Objects (CBO)

CBO = number of distinct coupled classes

### Response for a Class (RFC)

RFC = |Methods ∪ DirectlyInvokedMethods|

### Lack of Cohesion of Methods (LCOM1)

LCOM = max(0, P - Q)

Where:

- P = number of method pairs sharing no instance fields.
- Q = number of method pairs sharing instance fields.

Document the selected LCOM variant.

### 6.2 Robert C. Martin's Architecture Metrics

Author: Robert C. Martin.
Paper: OO Design Quality Metrics — An Analysis of Dependencies.
Year: 1994.

Afferent coupling:

Ca = incoming coupling

Efferent coupling:

Ce = outgoing coupling

Instability:

I = Ce / (Ca + Ce)

Abstractness:

A = AbstractTypes / TotalTypes

Normalized distance from the main sequence:

Dn = |A + I - 1|

Evaluate these metrics where the language and architecture model support them.

## 7. Graph theory and architectural analysis

### 7.1 Fan-in

FanIn(v) = |{u : (u,v) ∈ E}|

### 7.2 Fan-out

FanOut(v) = |{u : (v,u) ∈ E}|

### 7.3 Graph density

For a directed simple graph without self-loops:

Density = E / (N × (N - 1))

### 7.4 Transitive dependencies

Dependencies(v) = {u : v reaches u, u ≠ v}

### 7.5 Change impact

Impact(v) = |{u : u reaches v, u ≠ v}|

Normalized impact:

ImpactRatio(v) = Impact(v) / (N - 1)

### 7.6 Strongly Connected Components

Author: Robert Tarjan.
Paper: Depth-First Search and Linear Graph Algorithms.
Year: 1972.

Definition:

For every u,v in component S:

u reaches v AND v reaches u

Time complexity:

O(V + E)

Applications:

- Circular dependencies.
- Architectural tangles.
- Mutually dependent components.

### 7.7 Betweenness Centrality

Author: Linton C. Freeman.
Paper: A Set of Measures of Centrality Based on Betweenness.
Year: 1977.

Formula:

BC(v) = Σ [σ_st(v) / σ_st]

Where:

- σ_st = number of shortest paths from s to t.
- σ_st(v) = shortest paths passing through v.

Consider Brandes' algorithm for efficient computation.

### 7.8 PageRank

Authors: Larry Page, Sergey Brin, Rajeev Motwani and Terry Winograd.
Paper: The PageRank Citation Ranking — Bringing Order to the Web.
Year: 1999.

Formula:

PR(v) = (1-d)/N + d × Σ(PR(u) / OutDegree(u))

Define dangling-node handling explicitly.

Applications:

- Dependency centrality.
- Shared component importance.
- Architectural review prioritization.

### 7.9 Eigenvector Centrality

Formula:

Ax = λx

Applications:

- Influence of connected components.
- Structural importance.

### 7.10 Architecture violations

Violations = {(u,v) ∈ E : allowed(u,v) = false}

ViolationRate = |Violations| / |EvaluatedEdges|

### 7.11 Graph comparison

AddedEdges = E_head - E_base

RemovedEdges = E_base - E_head

EdgeChangeRatio =
|E_head Δ E_base| / |E_head ∪ E_base|

Applications:

- Architectural drift.
- Dependency regression.
- Pull request impact.

## 8. Software testing mathematics

### 8.1 General coverage

Coverage(T,O) = |CoveredObligations| / |TotalObligations|

Implement:

- Statement coverage.
- Line coverage.
- Function coverage.
- Branch coverage.
- Condition coverage.
- Decision coverage.
- Changed-code coverage.
- Data-flow coverage.
- Requirement coverage.
- Boundary-case coverage.
- State-transition coverage.

### 8.2 Modified Condition/Decision Coverage (MC/DC)

Authors: John Chilenski and Steven Miller.
Paper: Applicability of Modified Condition/Decision Coverage to Software Testing.
Year: 1994.

Additional reference:

Kelly Hayhurst, Dan Veerhusen, John Chilenski and Leanna Rierson.
A Practical Tutorial on Modified Condition/Decision Coverage.
NASA, 2001.

Unique-cause independence condition:

For each condition ci, find inputs x and x' satisfying:

ci(x) ≠ ci(x')

D(x) ≠ D(x')

For every j ≠ i:

cj(x) = cj(x')

Implement the remaining coverage requirements and distinguish unique-cause and masking MC/DC.

### 8.3 Data-flow testing

Authors: Sandra Rapps and Elaine J. Weyuker.
Paper: Selecting Software Test Data Using Data Flow Information.
Year: 1985.

Evaluate:

- Definition-use pairs.
- All-definitions coverage.
- All-uses coverage.
- All-definition-use-paths coverage.

Formula:

DUCoverage = CoveredDUPairs / RequiredDUPairs

### 8.4 Boundary Value Analysis (BVA)

For an integer boundary b:

Cases = {b - 1, b, b + 1}

BoundaryCoverage =
CoveredBoundaryCases / RequiredBoundaryCases

### 8.5 Equivalence Partitioning

PartitionCoverage =
CoveredEquivalenceClasses / DefinedEquivalenceClasses

### 8.6 Mutation testing

Authors: Richard DeMillo, Richard Lipton and Frederick Sayward.
Paper: Hints on Test Data Selection — Help for the Practicing Programmer.
Year: 1978.

Additional reference:

Yue Jia and Mark Harman.
An Analysis and Survey of the Development of Mutation Testing.
Year: 2011.

Theoretical mutation score:

MS = KilledMutants / NonEquivalentValidMutants

Stryker operational mutation score:

MS = (Killed + Timeout) /
     (Killed + Timeout + Survived + NoCoverage)

Track:

- Killed mutants.
- Surviving mutants.
- Uncovered mutants.
- Equivalent mutants.
- Invalid mutants.
- Timeouts.
- Execution errors.

### 8.7 Test coverage matrix

C[t,f] = 1 if test t executes function f
C[t,f] = 0 if observed and it does not

### 8.8 Mutation detection matrix

K[t,m] = 1 if test t detects mutant m
K[t,m] = 0 if observed and it does not

Preserve unknown values for unobserved combinations.

### 8.9 Unique test contribution

Let K_t be the set of mutants detected by test t.

U(t) = |K_t - Union(K_u for all u ≠ t)|

Applications:

- Unique fault detection.
- Test contribution analysis.
- Potential redundancy identification.

### 8.10 Test similarity

Jaccard similarity:

J(A,B) = |A ∩ B| / |A ∪ B|

Apply to:

- Covered functions.
- Covered branches.
- Detected mutations.
- Exercised requirements.

### 8.11 Weighted test coverage

WeightedCoverage =
Σ(w_i × covered_i) / Σ(w_i)

Where weights represent explicit business or engineering priorities.

### 8.12 Test flakiness

FailureRate = FailedRuns / TotalRuns

ObservedOutcomeVariance = p × (1-p)

Evaluate repeated executions under comparable conditions.

Track environmental differences, random seeds and execution order.

### 8.13 Property-based testing

Authors: Koen Claessen and John Hughes.
Paper: QuickCheck — A Lightweight Tool for Random Testing of Haskell Programs.
Year: 2000.

Property definition:

For every x ∈ D:

P(x, f(x)) = true

Example properties:

- decode(encode(x)) = x
- sort(sort(x)) = sort(x)
- f(f(x)) = f(x), when idempotency is required.

### 8.14 Formal correctness

Author: C. A. R. Hoare.
Paper: An Axiomatic Basis for Computer Programming.
Year: 1969.

Hoare triple:

{P} C {Q}

Where:

- P = precondition.
- C = program.
- Q = postcondition.

Evaluate:

- Preconditions.
- Postconditions.
- Invariants.
- Assertions.
- Contract satisfaction.
- Partial correctness.
- Total correctness.

## 9. Optimization and operational research

### 9.1 Weighted set cover

Author: Václav Chvátal.
Paper: A Greedy Heuristic for the Set-Covering Problem.
Year: 1979.

Objective:

Minimize Σ(c_t × x_t)

Subject to:

For every required obligation r:

Σ(A_rt × x_t) ≥ 1

Where:

- x_t ∈ {0,1}
- c_t = test execution cost.
- A_rt = whether test t covers obligation r.

### 9.2 Budgeted maximum coverage

Authors: Samir Khuller, Anna Moss and Joseph Naor.
Paper: The Budgeted Maximum Coverage Problem.
Year: 1999.

Objective:

Maximize Σ(w_r × y_r)

Subject to:

Σ(c_t × x_t) ≤ Budget

y_r ≤ Σ(A_rt × x_t)

x_t, y_r ∈ {0,1}

Applications:

- CI time optimization.
- Test prioritization.
- Regression suite selection.

### 9.3 Marginal coverage gain

Gain(t,S) = |Coverage(t) - Coverage(S)|

CostEfficiency(t,S) = Gain(t,S) / ExecutionCost(t)

Use as a greedy heuristic and validate against exact solutions on small datasets.

## 10. Software evolution and historical analysis

### 10.1 Code churn

Authors: Nachiappan Nagappan and Thomas Ball.
Paper: Use of Relative Code Churn Measures to Predict System Defect Density.
Year: 2005.

Operational definitions:

Churn = AddedLines + DeletedLines

RelativeChurn = Churn / max(1, LOC)

### 10.2 Change frequency

ChangeFrequency =
NumberOfChanges / ObservationPeriod

### 10.3 Temporal coupling

Authors: Thomas Zimmermann, Peter Weissgerber,
Stephan Diehl and Andreas Zeller.

Paper: Mining Version Histories to Guide Software Changes.
Year: 2004.

Using commit sets C_A and C_B:

J(A,B) = |C_A ∩ C_B| / |C_A ∪ C_B|

Confidence(A → B) =
|C_A ∩ C_B| / |C_A|

Lift(A → B) =
P(A ∩ B) / (P(A) × P(B))

### 10.4 Change entropy

Theoretical foundation: Claude Shannon.
Paper: A Mathematical Theory of Communication.
Year: 1948.

Let p_i represent the proportion of changes associated with file i.

H = -Σ(p_i × log2(p_i))

Normalized entropy:

H_normalized = H / log2(N)

Applications:

- Change dispersion.
- Pull request scope.
- Distributed modification patterns.

### 10.5 Ownership concentration

Let p_i represent each contributor's share of changes.

HHI = Σ(p_i²)

EffectiveContributors = 1 / HHI

Treat ownership metrics as repository-level maintenance context.

### 10.6 Metric regression

DeltaMetric = Metric_head - Metric_base

RelativeDelta =
(Metric_head - Metric_base) / |Metric_base|

Handle a zero baseline separately.

## 11. Statistics and probability

### 11.1 Arithmetic mean

μ = Σx_i / N

### 11.2 Population variance

σ² = Σ(x_i - μ)² / N

### 11.3 Standard deviation

σ = sqrt(σ²)

### 11.4 Z-score

Z = (x - μ) / σ

### 11.5 Median Absolute Deviation

MAD = median(|x_i - median(x)|)

Modified Z-score:

Z_modified = 0.67449 × (x - median(x)) / MAD

### 11.6 Interquartile range

IQR = Q3 - Q1

LowerFence = Q1 - 1.5 × IQR

UpperFence = Q3 + 1.5 × IQR

### 11.7 Pearson correlation

r = Cov(X,Y) / (σ_X × σ_Y)

### 11.8 Spearman rank correlation

ρ = PearsonCorrelation(Rank(X), Rank(Y))

### 11.9 Binomial failure probability

p_hat = Failures / Executions

### 11.10 Clopper-Pearson confidence interval

Authors: C. J. Clopper and Egon S. Pearson.
Paper: The Use of Confidence or Fiducial Limits Illustrated in the Case of the Binomial.
Year: 1934.

For zero observed failures:

UpperBound = 1 - α^(1/n)

For 95% confidence:

UpperBound = 1 - 0.05^(1/n)

### 11.11 Rule of three

Authors: James Hanley and Abby Lippman-Hand.
Paper: If Nothing Goes Wrong, Is Everything All Right?
Year: 1983.

Approximation for zero failures:

UpperBound ≈ 3/n

### 11.12 Bayesian inference

P(H|E) = P(E|H) × P(H) / P(E)

Beta-binomial update:

Posterior = Beta(α + failures, β + successes)

### 11.13 Logistic regression

P(defect|X) =
1 / (1 + exp(-(β0 + Σβ_i × x_i)))

Potential input features:

- Complexity.
- Churn.
- Coupling.
- Coverage.
- Mutation score.
- Dependency reach.
- Historical defects.
- Change dispersion.

Predictive models require labeled historical datasets, temporal validation and probability calibration.

## 12. Information retrieval and vector mathematics

### 12.1 Cosine similarity

Cosine(A,B) = (A · B) / (||A|| × ||B||)

### 12.2 Euclidean distance

Distance(A,B) = sqrt(Σ(A_i - B_i)²)

### 12.3 Manhattan distance

Distance(A,B) = Σ|A_i - B_i|

### 12.4 Dot product

Dot(A,B) = Σ(A_i × B_i)

### 12.5 Jaccard similarity

J(A,B) = |A ∩ B| / |A ∪ B|

### 12.6 TF-IDF

TFIDF(t,d) = TF(t,d) × log(N / DF(t))

### 12.7 Reciprocal Rank Fusion

RRF(d) = Σ 1 / (k + rank_i(d))

Applications:

- Semantic code similarity.
- Test discovery.
- Documentation retrieval.
- Requirement retrieval.
- Architectural decision retrieval.
- Historical PR retrieval.
- Similar implementation discovery.
- Hybrid lexical and semantic search.

Evaluate retrieval quality using:

- Precision@K.
- Recall@K.
- Mean Reciprocal Rank.
- Mean Average Precision.
- NDCG.
- Retrieval latency.

Semantic similarities should retain their retrieval scores and provenance.

## 13. Proposed product-specific mathematical models

These are candidate engineering models requiring empirical validation.

### 13.1 Code health score

Health = 100 × (1 - Σ(w_i × normalizedRisk_i))

Constraints:

- Σw_i = 1.
- w_i ≥ 0.
- normalizedRisk_i ∈ [0,1].

### 13.2 Review priority

Priority(f) =
w1 × ComplexityRisk +
w2 × ChurnRisk +
w3 × DependencyImpact +
w4 × TestGap +
w5 × ArchitecturalRisk

### 13.3 Test effectiveness

Effectiveness =
w1 × BranchCoverage +
w2 × MutationScore +
w3 × RequirementCoverage +
w4 × BoundaryCoverage +
w5 × Reliability

### 13.4 Architecture conformity

Conformity =
1 - ViolatingRelationships / EvaluatedRelationships

### 13.5 Change exposure

Exposure =
Σ(Importance_i × Reachable_i × TestGap_i)

### 13.6 Analysis completeness

Completeness =
ResolvedEligibleReferences / TotalEligibleReferences

Report completeness independently for:

- Symbols.
- Calls.
- Modules.
- Tests.
- Coverage.
- Requirements.
- Language support.

### 13.7 Model validation

Evaluate proposed models using:

- Precision.
- Recall.
- F1 score.
- False-positive rate.
- False-negative rate.
- ROC-AUC.
- Precision-recall AUC.
- Brier score.
- Calibration curves.
- Historical backtesting.
- Temporal holdout datasets.
- Sensitivity analysis.
- Ablation studies.

## 14. Pull request analysis workflow

1. Receive GitHub webhook.
2. Validate webhook signature.
3. Identify repository, merge base and head SHA.
4. Create an idempotent analysis job.
5. Retrieve cached baseline artifacts.
6. Detect added, modified, renamed and deleted files.
7. Parse changed source files.
8. Generate or ingest SCIP indexes.
9. Update dependency graphs.
10. Invalidate affected cached results.
11. Analyze affected functions and dependencies.
12. Calculate mathematical metrics.
13. Import available test execution reports.
14. Import coverage reports.
15. Import or execute mutation testing in isolated workers.
16. Evaluate architectural constraints.
17. Evaluate historical change patterns.
18. Retrieve related specifications and tests.
19. Compare baseline and head measurements.
20. Generate deterministic findings.
21. Calculate review priorities.
22. Publish GitHub Checks and annotations.
23. Persist versioned analysis artifacts.

## 15. Mathematical and engineering requirements

Every implemented metric must provide:

- Unique metric identifier.
- Name.
- Mathematical definition.
- Original author or attribution.
- Original paper or reference.
- Publication year.
- DOI or accessible reference URL where available.
- Formula version.
- Input requirements.
- Output range.
- Unit of measurement.
- Computational complexity.
- Memory complexity.
- Language compatibility.
- Assumptions.
- Limitations.
- Missing-data behavior.
- Zero-denominator behavior.
- Normalization strategy.
- Threshold configuration.
- Worked mathematical example.
- Reference implementation.
- Unit tests.
- Property-based tests where appropriate.
- Benchmark results.
- Evidence locations.

Classify every metric as one of:

- Established mathematical definition.
- Published software engineering metric.
- Statistical estimator.
- Empirical predictive model.
- Tool-specific convention.
- Proposed product heuristic.

## 16. Expected deliverables

Produce:

1. High-level system architecture.
2. Low-level component architecture.
3. C4 diagrams.
4. Sequence diagrams.
5. Domain models.
6. Language-independent intermediate representation.
7. Graph data model.
8. Storage architecture.
9. Mathematical specification.
10. Algorithm catalog.
11. Research bibliography with verified references.
12. Technology and library recommendations.
13. Rust, Go and TypeScript integration strategy.
14. Incremental analysis strategy.
15. Caching and invalidation strategy.
16. Performance benchmark methodology.
17. Testing strategy.
18. Security and execution isolation architecture.
19. AWS infrastructure design.
20. Cost estimation.
21. MVP scope.
22. Implementation roadmap.
23. Architecture Decision Records.
24. Competitive analysis against existing products.
25. Scientific and empirical validation methodology.

## 17. Research and design instructions

Act as a Principal Software Engineer, Software Architecture
Researcher, Applied Mathematician and Software Testing Researcher.

Critically evaluate all proposed formulas and architectural decisions.

Verify mathematical definitions against original publications
and authoritative documentation.

Correct inaccurate formulas, attributions and assumptions.

Identify additional relevant mathematical models, algorithms,
academic publications and research opportunities.

Specify which calculations are deterministic, which depend on
observations and which require empirical training.

Identify correlations between metrics to prevent double-counting
the same underlying property.

Preserve missing measurements as unknown or not applicable.

Evaluate the feasibility of supporting arbitrary programming
languages through adapters and normalized representations.

Prioritize reproducibility, mathematical correctness,
explainability, performance and operational simplicity.

Design the engine so that its deterministic analysis can operate
independently of AI models.

Use AI-assisted capabilities as optional extensions for semantic
retrieval, contextual explanations and recommendations.

Provide concrete implementation guidance, pseudocode,
mathematical examples, complexity analysis and verified references.
