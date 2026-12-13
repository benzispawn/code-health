import { measured } from '../../../src/contracts/measured';
import type { MetricDefinition } from '../../../src/core/metrics/registry/types';

export function makeDefinition(
  overrides: Partial<MetricDefinition> = {},
): MetricDefinition {
  return {
    id: 'test.metric',
    name: 'Test metric',
    description: 'A metric used by tests.',
    formulaVersion: 'test-1',
    scope: 'file',
    classification: 'heuristic',
    requires: [],
    range: { min: 0 },
    onMissing: 'unknown',
    needsSource: false,
    needsWholeProject: false,
    limitations: 'Only used in tests.',
    compute: () => measured(1),
    ...overrides,
  };
}
