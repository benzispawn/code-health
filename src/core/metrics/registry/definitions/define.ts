import { measured } from '../../../../contracts/measured';
import type {
  FileAnalysis,
  FileMetrics,
} from '../../../../shared/types/project-health';
import type { MetricDefinition, MetricPatches } from '../types';

export const LEGACY_FORMULA_VERSION = 'legacy-1';
export const FORMULA_VERSION = '2';

type NumericKey = {
  [K in keyof FileMetrics]-?: FileMetrics[K] extends number ? K : never;
}[keyof FileMetrics];

type Defaulted = 'onMissing' | 'requires' | 'needsSource';

type Descriptor = Omit<
  MetricDefinition,
  'formulaVersion' | 'scope' | 'compute' | Defaulted
> &
  Partial<Pick<MetricDefinition, Defaulted | 'formulaVersion'>>;

/**
 * Builds a legacy-1 file metric with an explicit compute function. Unless the
 * descriptor says otherwise, the value comes from the file's own source.
 * needsWholeProject has no default, so a cross-file metric cannot forget it.
 */
export function fileMetric(
  descriptor: Descriptor,
  compute: MetricDefinition['compute'],
): MetricDefinition {
  return {
    requires: [],
    onMissing: 'unknown',
    needsSource: true,
    formulaVersion: LEGACY_FORMULA_VERSION,
    ...descriptor,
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

/** Builds collect patches from one value set per file. */
export function patchEach(
  files: FileAnalysis[],
  patch: (file: FileAnalysis) => Partial<FileMetrics>,
): MetricPatches {
  return new Map(files.map((file) => [file.path, patch(file)]));
}
