import type {
  ClassModel,
  FileModel,
  FunctionModel,
} from '../../contracts/file-model';
import type { CodeHealthConfig } from '../../shared/types/config';
import type {
  ClassAnalysis,
  ClassCohesionAnalysis,
  FileAnalysis,
  FileMetrics,
  FunctionAnalysis,
} from '../../shared/types/project-health';
import { detectDomain } from '../architecture/domain-boundary-rules';
import { detectLayer } from '../architecture/layer-rules';
import { calculateCognitiveComplexity } from '../metrics/complexity/cognitive.metric';
import { calculateCyclomaticComplexity } from '../metrics/complexity/cyclomatic.metric';
import { estimateNPathComplexity } from '../metrics/complexity/npath.metric';
import { calculateFanOut } from '../metrics/coupling/fan-out.metric';
import { calculateLcomHs } from '../metrics/design/lcom-hs.metric';
import { calculateMaintainabilityIndex } from '../metrics/maintainability/maintainability-index.metric';

const HTTP_ROUTE_DECORATORS = new Set([
  'Get',
  'Post',
  'Put',
  'Patch',
  'Delete',
  'Options',
  'Head',
  'All',
]);

export function analyzeFileModel(
  model: FileModel,
  config: CodeHealthConfig,
): FileAnalysis {
  const functions = model.functions.map(analyzeFunction);
  const classes = model.classes.map(analyzeClass);

  return {
    path: model.path,
    domain: detectDomain(model.path, config),
    layer: detectLayer(model.path, config),
    loc: model.loc,
    functions,
    classes,
    imports: model.imports,
    changeCoupling: [],
    metrics: calculateFileMetrics(model, functions, classes),
    score: 100,
    ...(model.parseError && { parseError: true }),
  };
}

function analyzeFunction(model: FunctionModel): FunctionAnalysis {
  return {
    name: model.name,
    lineStart: model.lineStart,
    lineEnd: model.lineEnd,
    loc: lineSpan(model),
    decorators: model.decorators,
    cyclomaticComplexity: calculateCyclomaticComplexity(model.source),
    cognitiveComplexity: calculateCognitiveComplexity(model.source),
    npathComplexity: estimateNPathComplexity(model.source),
    parameterCount: model.parameterCount,
  };
}

function analyzeClass(model: ClassModel): ClassAnalysis {
  return {
    name: model.name,
    decorators: model.decorators,
    lineStart: model.lineStart,
    lineEnd: model.lineEnd,
    loc: lineSpan(model),
    methods: model.methods,
    methodCount: model.methods.length,
    instanceFields: model.instanceFields,
    cohesion: analyzeCohesion(model),
  };
}

function analyzeCohesion(model: ClassModel): ClassCohesionAnalysis | undefined {
  if (
    model.methodFieldUsage.length === 0 &&
    model.instanceFields.length === 0
  ) {
    return undefined;
  }

  return calculateLcomHs({
    fieldNames: model.instanceFields,
    methodFieldUsage: model.methodFieldUsage.map((fields) => new Set(fields)),
  });
}

function calculateFileMetrics(
  model: FileModel,
  functions: FunctionAnalysis[],
  classes: ClassAnalysis[],
): FileMetrics {
  const { loc, physicalLoc, commentLines } = model;
  const cyclomaticComplexity = sum(
    functions.map((item) => item.cyclomaticComplexity),
  );

  return {
    maintainabilityIndex: calculateMaintainabilityIndex({
      loc,
      cyclomaticComplexity,
      functionCount: functions.length,
    }),
    cyclomaticComplexity,
    cognitiveComplexity: sum(functions.map((item) => item.cognitiveComplexity)),
    npathComplexity: sum(functions.map((item) => item.npathComplexity ?? 0)),
    physicalLoc,
    logicalLoc: model.logicalLoc,
    commentLines,
    commentRatio:
      physicalLoc === 0 ? 0 : Math.round((commentLines / physicalLoc) * 100),
    duplicationPercent: 0,
    dependencyDepth: 0,
    publicExportCount: model.publicExportCount,
    controllerCount: countControllers(classes),
    endpointCount: countEndpoints(functions),
    fanIn: 0,
    fanOut: calculateFanOut(model.imports),
    averageLcomHs: averageLcomHs(classes),
    // Filled by the metric registry; declared here so that the key order
    // of the JSON report does not depend on the order collectors run in.
    churn: undefined,
    coverage: undefined,
    lineCoverage: undefined,
    branchCoverage: undefined,
    crapScore: undefined,
  };
}

function countControllers(classes: ClassAnalysis[]): number {
  return classes.filter((item) => item.decorators.includes('Controller'))
    .length;
}

function countEndpoints(functions: FunctionAnalysis[]): number {
  return functions.filter((item) =>
    item.decorators.some((decorator) => HTTP_ROUTE_DECORATORS.has(decorator)),
  ).length;
}

function averageLcomHs(classes: ClassAnalysis[]): number | undefined {
  const values = classes
    .map((item) => item.cohesion?.lcomHs)
    .filter((value): value is number => value !== undefined);
  return values.length === 0 ? undefined : sum(values) / values.length;
}

function lineSpan(range: { lineStart: number; lineEnd: number }): number {
  return Math.max(1, range.lineEnd - range.lineStart + 1);
}

function sum(values: number[]): number {
  return values.reduce((total, value) => total + value, 0);
}
