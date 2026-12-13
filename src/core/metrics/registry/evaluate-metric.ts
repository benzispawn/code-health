import { unknown, type Measured } from '../../../contracts/measured';
import type { MetricComputeInput, MetricDefinition } from './types';

/**
 * Computes a metric, reporting unknown instead of a value derived from
 * incomplete input. A parse error wins over a domain-scoped scan.
 */
export function evaluateMetric(
  definition: MetricDefinition,
  input: MetricComputeInput,
): Measured<number> {
  if (input.file.parseError && definition.needsSource) {
    return unknown('parse-error');
  }
  if (input.env.domainScoped && definition.needsWholeProject) {
    return unknown('input-missing');
  }
  return definition.compute(input);
}
