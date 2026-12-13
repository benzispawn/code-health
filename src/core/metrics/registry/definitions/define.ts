import { measured, unknown } from '../../../../contracts/measured';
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
  Partial<Pick<MetricDefinition, 'onMissing' | 'requires'>> &
  InputNeeds;

export interface InputNeeds {
  /** Set when the value does not come from parsing the file's source. */
  independentOfSource?: boolean;
  /** Set when the value is only correct if the whole project was scanned. */
  needsWholeProject?: boolean;
}

/** Builds a legacy-1 file metric with an explicit compute function. */
export function fileMetric(
  descriptor: Descriptor,
  compute: MetricDefinition['compute'],
): MetricDefinition {
  const { independentOfSource, needsWholeProject, ...fields } = descriptor;
  return {
    requires: [],
    onMissing: 'unknown',
    ...fields,
    formulaVersion: LEGACY_FORMULA_VERSION,
    scope: 'file',
    compute: guardInputs({ independentOfSource, needsWholeProject }, compute),
  };
}

/**
 * Reports unknown instead of a value derived from incomplete input. A parse
 * error wins over a domain-scoped scan.
 */
function guardInputs(
  { independentOfSource, needsWholeProject }: InputNeeds,
  compute: MetricDefinition['compute'],
): MetricDefinition['compute'] {
  return (input) => {
    if (input.file.parseError && !independentOfSource) {
      return unknown('parse-error');
    }
    if (input.env.domainScoped && needsWholeProject) {
      return unknown('input-missing');
    }
    return compute(input);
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
