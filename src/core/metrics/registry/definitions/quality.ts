import { measuredOrUnknown } from '../../../../contracts/measured';
import type { FileAnalysis } from '../../../../shared/types/project-health';
import { calculateCrapScore } from '../../testability/crap-score.metric';
import { calculateEffectiveCoverage } from '../../testability/effective-coverage.metric';
import type {
  MetricCollectContext,
  MetricDefinition,
  MetricPatches,
} from '../types';
import { fileMetric, patchEach, plainMetric } from './define';

type OptionalKey = 'lineCoverage' | 'branchCoverage' | 'crapScore';

function coverageMetric(
  key: OptionalKey,
  descriptor: Pick<
    MetricDefinition,
    | 'id'
    | 'name'
    | 'description'
    | 'classification'
    | 'limitations'
    | 'needsWholeProject'
  > &
    Partial<
      Pick<
        MetricDefinition,
        'reference' | 'range' | 'requires' | 'needsSource' | 'collect'
      >
    >,
): MetricDefinition {
  return fileMetric(
    { range: { min: 0, max: 100 }, ...descriptor },
    ({ file }) => measuredOrUnknown(file.metrics[key]),
  );
}

function collectLineCoverage(
  files: FileAnalysis[],
  { coverage }: MetricCollectContext,
): MetricPatches {
  return patchEach(files, (file) => {
    const lineCoverage = coverage.get(file.path)?.lineCoverage;
    // `coverage` is the legacy alias of line coverage.
    return { coverage: lineCoverage, lineCoverage };
  });
}

function collectBranchCoverage(
  files: FileAnalysis[],
  { coverage }: MetricCollectContext,
): MetricPatches {
  return patchEach(files, (file) => ({
    branchCoverage: coverage.get(file.path)?.branchCoverage,
  }));
}

function collectCrapScore(
  files: FileAnalysis[],
  { config }: MetricCollectContext,
): MetricPatches {
  return patchEach(files, (file) => ({
    crapScore: calculateCrapScore({
      complexity: Math.max(
        file.metrics.cyclomaticComplexity,
        file.metrics.cognitiveComplexity,
      ),
      coveragePercent: calculateEffectiveCoverage(file, config),
    }),
  }));
}

export function qualityDefinitions(): MetricDefinition[] {
  return [
    coverageMetric('lineCoverage', {
      id: 'coverage.line',
      needsWholeProject: false,
      needsSource: false,
      collect: collectLineCoverage,
      name: 'Line coverage',
      description: 'Percentage of lines executed by tests.',
      classification: 'tool-convention',
      limitations:
        'Read from coverage/lcov.info and rounded to a whole percent; unknown when the file has no LCOV record or no instrumented lines.',
    }),
    coverageMetric('branchCoverage', {
      id: 'coverage.branch',
      needsWholeProject: false,
      needsSource: false,
      collect: collectBranchCoverage,
      name: 'Branch coverage',
      description: 'Percentage of branches executed by tests.',
      classification: 'tool-convention',
      limitations:
        'Read from coverage/lcov.info and rounded to a whole percent; unknown when the file has no LCOV record or no instrumented branches.',
    }),
    coverageMetric('crapScore', {
      id: 'testability.crap',
      needsWholeProject: false,
      requires: [
        'complexity.cyclomatic',
        'complexity.cognitive',
        'coverage.line',
        'coverage.branch',
      ],
      collect: collectCrapScore,
      name: 'CRAP score',
      description: 'Change risk from complexity combined with test coverage.',
      classification: 'tool-convention',
      range: { min: 0 },
      limitations:
        'Uses the CRAP formula (complexity^2 * (1 - coverage)^3 + complexity, popularised by Crap4j) at file level, not per method, with complexity = max(cyclomatic, cognitive) and a blended line and branch coverage; unknown without line coverage.',
    }),
    plainMetric('controllerCount', {
      id: 'nestjs.controller-count',
      needsWholeProject: false,
      name: 'NestJS controller count',
      description: 'Number of classes decorated with @Controller.',
      classification: 'heuristic',
      range: { min: 0 },
      limitations:
        'Text-based decorator detection; aliased decorators are missed.',
    }),
    plainMetric('endpointCount', {
      id: 'nestjs.endpoint-count',
      needsWholeProject: false,
      name: 'NestJS endpoint count',
      description: 'Number of HTTP route handler decorators.',
      classification: 'heuristic',
      range: { min: 0 },
      limitations:
        'Text-based decorator detection; aliased decorators are missed.',
    }),
  ];
}
