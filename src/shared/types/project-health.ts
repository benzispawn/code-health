import type { CodeHealthConfig } from './config';

export interface ProjectHealthReport {
  scan: ScanMetadata;
  project: ProjectInfo;
  summary: HealthSummary;
  files: FileAnalysis[];
  domains: DomainAnalysis[];
  architecture: ArchitectureAnalysis;
  packageStability: PackageStabilityAnalysis[];
  unusedExports: UnusedExportAnalysis[];
  duplication: DuplicationAnalysis;
  changeCoupling: ChangeCouplingAnalysis;
  hotspots: HotspotAnalysis[];
  recommendations: RefactorRecommendation[];
  generatedAt: string;
  config: CodeHealthConfig;
}

export interface ScanMetadata {
  root: string;
  commit?: string;
  generatedAt: string;
  scannedFileCount: number;
  /** Set when the scan was limited to one domain (`--domain`). */
  domain?: string;
}

export interface ProjectInfo {
  name: string;
  framework: string;
  sourceRoot: string;
  architecture: string;
  root: string;
}

export interface HealthSummary {
  score: number;
  complexityScore: number;
  maintainabilityScore: number;
  couplingScore: number;
  architectureScore: number;
  testabilityScore: number;
  fileCount: number;
  functionCount: number;
  criticalFindingCount: number;
  duplicationPercent: number;
  maxDependencyDepth: number;
  averageLineCoverage?: number;
  averageBranchCoverage?: number;
  maxCrapScore?: number;
  apiSurfaceSize: number;
  publicExportCount: number;
  controllerCount: number;
  endpointCount: number;
  packageCycleCount: number;
}

export interface FileAnalysis {
  path: string;
  domain?: string;
  layer?: string;
  loc: number;
  functions: FunctionAnalysis[];
  classes: ClassAnalysis[];
  imports: ImportAnalysis[];
  changeCoupling: CoupledFileAnalysis[];
  metrics: FileMetrics;
  score: number;
  /** Set when the file has syntax errors, so source metrics are unreliable. */
  parseError?: true;
}

export interface FunctionAnalysis {
  name: string;
  lineStart: number;
  lineEnd: number;
  loc: number;
  decorators: string[];
  cyclomaticComplexity: number;
  cognitiveComplexity: number;
  npathComplexity?: number;
  parameterCount: number;
}

export interface ClassAnalysis {
  name: string;
  decorators: string[];
  lineStart: number;
  lineEnd: number;
  loc: number;
  methods: string[];
  methodCount: number;
  instanceFields: string[];
  cohesion?: ClassCohesionAnalysis;
}

export interface ClassCohesionAnalysis {
  fieldCount: number;
  methodCount: number;
  methodFieldIntersections: number;
  lcomHs?: number;
}

export interface ImportAnalysis {
  source: string;
  resolvedPath?: string;
  isRelative: boolean;
}

export interface FileMetrics {
  maintainabilityIndex: number;
  cyclomaticComplexity: number;
  cognitiveComplexity: number;
  npathComplexity: number;
  halsteadVolume: number;
  halsteadDifficulty: number;
  halsteadEffort: number;
  physicalLoc: number;
  logicalLoc: number;
  commentLines: number;
  commentRatio: number;
  duplicationPercent: number;
  dependencyDepth: number;
  publicExportCount: number;
  controllerCount: number;
  endpointCount: number;
  fanIn: number;
  fanOut: number;
  averageLcomHs?: number;
  crapScore?: number;
  churn?: number;
  coverage?: number;
  lineCoverage?: number;
  branchCoverage?: number;
}

export interface DomainAnalysis {
  name: string;
  fileCount: number;
  averageScore: number;
  architectureViolations: number;
}

export interface ArchitectureAnalysis {
  score: number;
  violations: ArchitectureViolation[];
  circularDependencies: CircularDependency[];
  packageCycles: CircularDependency[];
  dependencyGraph: DependencyGraph;
}

export interface ArchitectureViolation {
  file: string;
  importedFile?: string;
  rule: string;
  message: string;
  severity: 'warning' | 'error';
}

export interface CircularDependency {
  files: string[];
}

export interface PackageStabilityAnalysis {
  packagePath: string;
  afferentCoupling: number;
  efferentCoupling: number;
  instability: number;
}

export interface DependencyGraph {
  nodes: string[];
  edges: DependencyEdge[];
}

export interface DependencyEdge {
  from: string;
  to: string;
}

export interface DuplicationAnalysis {
  percent: number;
  groups: DuplicationGroupAnalysis[];
}

export interface ChangeCouplingAnalysis {
  minSharedCommits: number;
  maxFilesPerCommit: number;
  pairs: ChangeCouplingPairAnalysis[];
}

export interface ChangeCouplingPairAnalysis {
  files: [string, string];
  sharedCommits: number;
  couplingPercent: number;
}

export interface CoupledFileAnalysis {
  file: string;
  sharedCommits: number;
  couplingPercent: number;
}

export interface UnusedExportAnalysis {
  file: string;
  exportName: string;
  kind: 'class' | 'function' | 'const';
  reason: string;
}

export interface DuplicationGroupAnalysis {
  fingerprint: string;
  normalizedText: string;
  occurrences: DuplicationOccurrenceAnalysis[];
  lineCount: number;
  severity: 'Low' | 'Medium' | 'High';
}

export interface DuplicationOccurrenceAnalysis {
  file: string;
  lineStart: number;
  lineEnd: number;
}

export interface HotspotAnalysis {
  file: string;
  complexityScore: number;
  churnScore: number;
  architectureRisk: number;
  crapScore: number;
  refactorPriority: number;
  priority: 'Low' | 'Medium' | 'High' | 'Very High';
}

export interface RefactorRecommendation {
  file: string;
  type:
    | 'extract-method'
    | 'split-service'
    | 'fix-architecture'
    | 'add-tests'
    | 'reduce-coupling';
  priority: 'Low' | 'Medium' | 'High' | 'Very High';
  reason: string;
}
