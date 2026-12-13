import {
  measured,
  measuredOrUnknown,
  notApplicable,
  unknown,
  type Measured,
} from '../../../contracts/measured';
import type { MetricResult } from '../../../contracts/report-v1';
import type {
  FileAnalysis,
  ProjectHealthReport,
} from '../../../shared/types/project-health';

/** Formula version of metrics as computed before the Phase 3 rewrite. */
export const LEGACY_FORMULA_VERSION = 'legacy-1';

export function buildMetrics(report: ProjectHealthReport): MetricResult[] {
  const gitAvailable = report.scan.commit !== undefined;
  return [...report.files]
    .sort((left, right) => left.path.localeCompare(right.path))
    .flatMap((file) => fileMetrics(file, gitAvailable));
}

function fileMetrics(
  file: FileAnalysis,
  gitAvailable: boolean,
): MetricResult[] {
  const m = file.metrics;
  const entries: Array<[string, Measured<number>]> = [
    ['complexity.cyclomatic', measured(m.cyclomaticComplexity)],
    ['complexity.cognitive', measured(m.cognitiveComplexity)],
    ['complexity.npath', measured(m.npathComplexity)],
    ['maintainability.index', measured(m.maintainabilityIndex)],
    ['size.loc.physical', measured(m.physicalLoc)],
    ['size.loc.logical', measured(m.logicalLoc)],
    ['size.comment-lines', measured(m.commentLines)],
    ['duplication.percent', measured(m.duplicationPercent)],
    ['coupling.fan-in', measured(m.fanIn)],
    ['coupling.fan-out', measured(m.fanOut)],
    ['coupling.dependency-depth', measured(m.dependencyDepth)],
    [
      'cohesion.lcom-hs.average',
      m.averageLcomHs === undefined
        ? notApplicable()
        : measured(m.averageLcomHs),
    ],
    [
      'history.churn',
      gitAvailable ? measured(m.churn ?? 0) : unknown('input-missing'),
    ],
    ['coverage.line', measuredOrUnknown(m.lineCoverage)],
    ['coverage.branch', measuredOrUnknown(m.branchCoverage)],
    ['testability.crap', measuredOrUnknown(m.crapScore)],
    ['nestjs.controller-count', measured(m.controllerCount)],
    ['nestjs.endpoint-count', measured(m.endpointCount)],
  ];

  return entries.map(([metricId, result]) => ({
    metricId,
    formulaVersion: LEGACY_FORMULA_VERSION,
    scope: 'file',
    path: file.path,
    result,
  }));
}

export function buildSummary(
  report: ProjectHealthReport,
): Record<string, Measured<number>> {
  const summary: Record<string, Measured<number>> = {};
  for (const [key, value] of Object.entries(report.summary)) {
    summary[key] = measuredOrUnknown(value as number | undefined);
  }
  return summary;
}

export function buildCompleteness(
  report: ProjectHealthReport,
): Record<string, Measured<number>> {
  const relativeImports = report.files.flatMap((file) =>
    file.imports.filter((item) => item.isRelative),
  );
  const resolved = relativeImports.filter((item) => item.resolvedPath);
  const withCoverage = report.files.filter(
    (file) => file.metrics.lineCoverage !== undefined,
  );

  return {
    imports: ratio(resolved.length, relativeImports.length),
    coverage: ratio(withCoverage.length, report.files.length),
  };
}

function ratio(numerator: number, denominator: number): Measured<number> {
  return denominator === 0
    ? notApplicable()
    : measured(Number((numerator / denominator).toFixed(4)));
}
