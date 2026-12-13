import { measured } from '../../../../contracts/measured';
import type { FileMetrics } from '../../../../shared/types/project-health';
import type { MetricDefinition } from '../types';

export const LEGACY_FORMULA_VERSION = 'legacy-1';

type NumericKey = {
  [K in keyof FileMetrics]-?: FileMetrics[K] extends number ? K : never;
}[keyof FileMetrics];

type Descriptor = Omit<
  MetricDefinition,
  'formulaVersion' | 'scope' | 'requires' | 'onMissing' | 'compute'
> &
  Partial<Pick<MetricDefinition, 'onMissing' | 'requires'>>;

/** Builds a legacy-1 file metric with an explicit compute function. */
export function fileMetric(
  descriptor: Descriptor,
  compute: MetricDefinition['compute'],
): MetricDefinition {
  return {
    requires: [],
    onMissing: 'always-measured',
    ...descriptor,
    formulaVersion: LEGACY_FORMULA_VERSION,
    scope: 'file',
    compute,
  };
}

/** A metric that reports a required numeric field of the file metrics. */
export function plainMetric(
  key: NumericKey,
  descriptor: Descriptor,
): MetricDefinition {
  return fileMetric(descriptor, ({ file }) =>
    measured(file.metrics[key] as number),
  );
}
