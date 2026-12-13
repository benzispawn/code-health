import {
  measured,
  notApplicable,
  unknown,
} from '../../../../contracts/measured';
import type { MetricDefinition } from '../types';
import { fileMetric, plainMetric } from './define';

export function couplingDefinitions(): MetricDefinition[] {
  return [
    plainMetric('fanIn', {
      id: 'coupling.fan-in',
      name: 'Fan-in',
      description:
        'Number of import statements elsewhere that resolve to this file.',
      classification: 'tool-convention',
      range: { min: 0 },
      limitations:
        'Counts imports that resolve to a scanned file; unresolved and package imports are ignored, and one file importing this file twice counts twice.',
    }),
    plainMetric('fanOut', {
      id: 'coupling.fan-out',
      name: 'Fan-out',
      description: 'Number of imports and require calls in this file.',
      classification: 'tool-convention',
      range: { min: 0 },
      limitations:
        'Counts every import and require entry, including package and unresolved imports, not distinct files.',
    }),
    plainMetric('dependencyDepth', {
      id: 'coupling.dependency-depth',
      name: 'Dependency depth',
      description: 'Longest import chain starting at this file.',
      classification: 'heuristic',
      range: { min: 0 },
      limitations:
        'Computed over the resolved import graph of scanned files; a back edge in a cycle contributes 0, so depth inside cycles is order dependent.',
    }),
    fileMetric(
      {
        id: 'cohesion.lcom-hs.average',
        name: 'Average LCOM-HS',
        description: 'Mean LCOM-HS over the classes in the file.',
        classification: 'published-metric',
        reference: {
          author: 'Henderson-Sellers',
          title: 'Object-Oriented Metrics: Measures of Complexity',
          year: 1996,
        },
        range: { min: 0 },
        onMissing: 'not-applicable',
        limitations:
          'Not applicable when no class in the file has more than one field and more than one method; averaged over the classes where it is defined.',
      },
      ({ file }) => {
        const value = file.metrics.averageLcomHs;
        return value === undefined ? notApplicable() : measured(value);
      },
    ),
    fileMetric(
      {
        id: 'history.churn',
        name: 'Churn',
        description: 'Number of commits touching the file in the git window.',
        classification: 'tool-convention',
        range: { min: 0 },
        onMissing: 'unknown',
        limitations:
          'Counts .ts file touches over the last 90 days of git history (fixed window); unknown when git is unavailable, 0 when git works but the file has no commits in the window.',
      },
      ({ file, env }) =>
        env.gitAvailable
          ? measured(file.metrics.churn ?? 0)
          : unknown('input-missing'),
    ),
  ];
}
