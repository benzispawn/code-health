import {
  measured,
  notApplicable,
  unknown,
} from '../../../../contracts/measured';
import {
  buildDependencyGraph,
  calculateDependencyDepths,
} from '../../../architecture/dependency-graph';
import type { FileAnalysis } from '../../../../shared/types/project-health';
import { applyFanIn } from '../../coupling/fan-in.metric';
import type { MetricDefinition, MetricPatches } from '../types';
import { fileMetric, patchEach, plainMetric } from './define';

function collectFanIn(files: FileAnalysis[]): MetricPatches {
  return patchEach(applyFanIn(files), ({ metrics }) => ({
    fanIn: metrics.fanIn,
  }));
}

function collectDependencyDepth(files: FileAnalysis[]): MetricPatches {
  const depths = calculateDependencyDepths(buildDependencyGraph(files));
  return patchEach(files, (file) => ({
    dependencyDepth: depths.get(file.path) ?? 0,
  }));
}

export function couplingDefinitions(): MetricDefinition[] {
  return [
    plainMetric('fanIn', {
      id: 'coupling.fan-in',
      needsSource: false,
      needsWholeProject: true,
      collect: collectFanIn,
      name: 'Fan-in',
      description:
        'Number of import statements elsewhere that resolve to this file.',
      classification: 'tool-convention',
      range: { min: 0 },
      limitations:
        'Counts imports that resolve to a scanned file (files left out by exclude patterns are not seen); unresolved and package imports are ignored, and one file importing this file twice counts twice. Unknown for --domain runs.',
    }),
    plainMetric('fanOut', {
      id: 'coupling.fan-out',
      needsWholeProject: true,
      name: 'Fan-out',
      description: 'Number of imports and require calls in this file.',
      classification: 'tool-convention',
      range: { min: 0 },
      limitations:
        'Counts package and unresolved imports; a named import counts once for each scanned file that declares its names, so files left out by exclude patterns can lower the count. Unknown for --domain runs.',
    }),
    plainMetric('dependencyDepth', {
      id: 'coupling.dependency-depth',
      needsWholeProject: true,
      collect: collectDependencyDepth,
      name: 'Dependency depth',
      description: 'Longest import chain starting at this file.',
      classification: 'heuristic',
      range: { min: 0 },
      limitations:
        'Computed over the resolved import graph of scanned files (files left out by exclude patterns are not seen); a back edge in a cycle contributes 0, so depth inside cycles is order dependent. Unknown for --domain runs.',
    }),
    fileMetric(
      {
        id: 'cohesion.lcom-hs.average',
        needsWholeProject: false,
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
        needsWholeProject: false,
        name: 'Churn',
        description: 'Number of commits touching the file in the git window.',
        classification: 'tool-convention',
        range: { min: 0 },
        needsSource: false,
        collect: (files, { churn }) =>
          patchEach(files, (file) => ({ churn: churn.get(file.path) ?? 0 })),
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
