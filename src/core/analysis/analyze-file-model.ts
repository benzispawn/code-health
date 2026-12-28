import type {
  ClassModel,
  FileModel,
  FunctionModel,
} from '../../contracts/file-model';
import type { UnitModel } from '../../contracts/control-flow';
import type { FrameworkFacts } from '../../contracts/framework-extension';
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
import { nestjsExtension } from '../frameworks/nestjs/nestjs-extension';
import {
  cognitiveOf,
  cyclomaticOf,
  npathOf,
} from '../metrics/complexity/control-flow-complexity';
import { calculateFanOut } from '../metrics/coupling/fan-out.metric';
import { calculateLcomHs } from '../metrics/design/lcom-hs.metric';
import { halsteadMeasures } from '../metrics/maintainability/halstead.metric';
import { calculateMaintainabilityIndex } from '../metrics/maintainability/maintainability-index.metric';

export function analyzeFileModel(
  model: FileModel,
  config: CodeHealthConfig,
): FileAnalysis {
  const functions = model.functions.map((item) =>
    analyzeFunction(item, model.units),
  );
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
    metrics: calculateFileMetrics(model, classes),
    score: 100,
    ...(model.parseError && { parseError: true }),
  };
}

function analyzeFunction(
  model: FunctionModel,
  units: UnitModel[],
): FunctionAnalysis {
  const unit = enclosingUnit(model, units);
  return {
    name: model.name,
    lineStart: model.lineStart,
    lineEnd: model.lineEnd,
    loc: lineSpan(model),
    decorators: model.decorators,
    cyclomaticComplexity: unit ? cyclomaticOf(unit) : 1,
    cognitiveComplexity: unit ? cognitiveOf(unit) : 0,
    npathComplexity: unit ? npathOf(unit) : 1,
    parameterCount: model.parameterCount,
  };
}

/** The unit whose lines contain the function's lines (units never nest). */
function enclosingUnit(
  model: FunctionModel,
  units: UnitModel[],
): UnitModel | undefined {
  return units.find(
    (unit) =>
      unit.lineStart <= model.lineStart && unit.lineEnd >= model.lineEnd,
  );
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
  classes: ClassAnalysis[],
): FileMetrics {
  const { physicalLoc, commentLines } = model;
  const framework = analyzeFramework(model);
  const cyclomaticComplexity = sum(model.units.map(cyclomaticOf));
  const halstead = halsteadMeasures(model.halstead);

  return {
    maintainabilityIndex: calculateMaintainabilityIndex({
      volume: halstead.volume,
      cyclomaticComplexity: model.units.length === 0 ? 1 : cyclomaticComplexity,
      codeLines: model.codeLines,
    }),
    cyclomaticComplexity,
    cognitiveComplexity: sum(model.units.map(cognitiveOf)),
    npathComplexity: sum(model.units.map(npathOf)),
    halsteadVolume: halstead.volume,
    halsteadDifficulty: halstead.difficulty,
    halsteadEffort: halstead.effort,
    physicalLoc,
    logicalLoc: model.logicalLoc,
    commentLines,
    commentRatio:
      physicalLoc === 0 ? 0 : Math.round((commentLines / physicalLoc) * 100),
    duplicationPercent: 0,
    dependencyDepth: 0,
    publicExportCount: model.publicExportCount,
    controllerCount: framework.controllerCount,
    endpointCount: framework.endpointCount,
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

function analyzeFramework(model: FileModel): FrameworkFacts {
  if (!nestjsExtension.languages.includes(model.language)) {
    return { controllerCount: 0, endpointCount: 0 };
  }

  return nestjsExtension.analyze(model);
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
