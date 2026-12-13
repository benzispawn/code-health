import { measuredOrUnknown } from '../../../../contracts/measured';
import type { MetricDefinition } from '../types';
import { fileMetric, plainMetric, type InputNeeds } from './define';

type OptionalKey = 'lineCoverage' | 'branchCoverage' | 'crapScore';

function coverageMetric(
  key: OptionalKey,
  descriptor: Pick<
    MetricDefinition,
    'id' | 'name' | 'description' | 'classification' | 'limitations'
  > &
    Partial<Pick<MetricDefinition, 'reference' | 'range'>> &
    Pick<InputNeeds, 'independentOfSource'>,
): MetricDefinition {
  return fileMetric(
    { range: { min: 0, max: 100 }, ...descriptor },
    ({ file }) => measuredOrUnknown(file.metrics[key]),
  );
}

export function qualityDefinitions(): MetricDefinition[] {
  return [
    coverageMetric('lineCoverage', {
      id: 'coverage.line',
      independentOfSource: true,
      name: 'Line coverage',
      description: 'Percentage of lines executed by tests.',
      classification: 'tool-convention',
      limitations:
        'Read from coverage/lcov.info and rounded to a whole percent; unknown when the file has no LCOV record or no instrumented lines.',
    }),
    coverageMetric('branchCoverage', {
      id: 'coverage.branch',
      independentOfSource: true,
      name: 'Branch coverage',
      description: 'Percentage of branches executed by tests.',
      classification: 'tool-convention',
      limitations:
        'Read from coverage/lcov.info and rounded to a whole percent; unknown when the file has no LCOV record or no instrumented branches.',
    }),
    coverageMetric('crapScore', {
      id: 'testability.crap',
      name: 'CRAP score',
      description: 'Change risk from complexity combined with test coverage.',
      classification: 'tool-convention',
      range: { min: 0 },
      limitations:
        'Uses the CRAP formula (complexity^2 * (1 - coverage)^3 + complexity, popularised by Crap4j) at file level, not per method, with complexity = max(cyclomatic, cognitive) and a blended line and branch coverage; unknown without line coverage.',
    }),
    plainMetric('controllerCount', {
      id: 'nestjs.controller-count',
      name: 'NestJS controller count',
      description: 'Number of classes decorated with @Controller.',
      classification: 'heuristic',
      range: { min: 0 },
      limitations:
        'Text-based decorator detection; aliased decorators are missed.',
    }),
    plainMetric('endpointCount', {
      id: 'nestjs.endpoint-count',
      name: 'NestJS endpoint count',
      description: 'Number of HTTP route handler decorators.',
      classification: 'heuristic',
      range: { min: 0 },
      limitations:
        'Text-based decorator detection; aliased decorators are missed.',
    }),
  ];
}
