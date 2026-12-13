import {
  measured,
  measuredOrUnknown,
  notApplicable,
  type Measured,
} from '../../../contracts/measured';
import type { MetricResult } from '../../../contracts/report-v1';
import { LEGACY_FORMULA_VERSION as LEGACY_VERSION } from '../../metrics/registry/definitions/define';
import { defaultMetricRegistry } from '../../metrics/registry/default-registry';
import { evaluateMetric } from '../../metrics/registry/evaluate-metric';
import type { ProjectHealthReport } from '../../../shared/types/project-health';

/** Formula version of metrics as computed before the Phase 3 rewrite. */
export const LEGACY_FORMULA_VERSION = LEGACY_VERSION;

export function buildMetrics(report: ProjectHealthReport): MetricResult[] {
  const env = {
    gitAvailable: report.scan.commit !== undefined,
    domainScoped: report.scan.domain !== undefined,
  };
  const definitions = defaultMetricRegistry().all();
  return [...report.files]
    .sort((left, right) => left.path.localeCompare(right.path))
    .flatMap((file) =>
      definitions.map((definition) => ({
        metricId: definition.id,
        formulaVersion: definition.formulaVersion,
        scope: definition.scope,
        path: file.path,
        result: evaluateMetric(definition, { file, env }),
      })),
    );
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

  const parsed = report.files.filter((file) => !file.parseError);

  return {
    imports: ratio(resolved.length, relativeImports.length),
    coverage: ratio(withCoverage.length, report.files.length),
    parsing: ratio(parsed.length, report.files.length),
  };
}

function ratio(numerator: number, denominator: number): Measured<number> {
  return denominator === 0
    ? notApplicable()
    : measured(Number((numerator / denominator).toFixed(4)));
}
