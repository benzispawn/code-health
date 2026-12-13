import type { MetricDefinition } from '../types';
import { plainMetric } from './define';

const TEXT_BASED =
  'Computed per function from its source text (keyword matching, not an AST walk) and summed per file, so words in comments and strings are counted and a file without functions scores 0.';

export function complexityDefinitions(): MetricDefinition[] {
  return [
    plainMetric('cyclomaticComplexity', {
      id: 'complexity.cyclomatic',
      needsWholeProject: false,
      name: 'Cyclomatic complexity',
      description:
        'Number of linearly independent paths, approximated from branching keywords and summed over the functions of the file.',
      classification: 'published-metric',
      reference: {
        author: 'McCabe',
        title: 'A Complexity Measure',
        year: 1976,
      },
      range: { min: 0 },
      limitations: `${TEXT_BASED} Counts if, for, while, case, catch, &&, || and every ?, including ?. and ?? and optional types, so it can overcount.`,
    }),
    plainMetric('cognitiveComplexity', {
      id: 'complexity.cognitive',
      needsWholeProject: false,
      name: 'Cognitive complexity',
      description:
        'Estimate of how hard code is to understand, weighting nesting.',
      classification: 'published-metric',
      reference: {
        author: 'Campbell',
        title: 'Cognitive Complexity: An Overview and Evaluation',
        year: 2018,
      },
      range: { min: 0 },
      limitations: `${TEXT_BASED} It is line-based: nesting is tracked by counting lines that end with { or start with }, and && or || add at most 1 per line, so results can differ from the SonarSource specification.`,
    }),
    plainMetric('npathComplexity', {
      id: 'complexity.npath',
      needsWholeProject: false,
      name: 'NPath complexity',
      description:
        'Estimated number of acyclic execution paths, summed over the functions of the file.',
      classification: 'published-metric',
      reference: {
        author: 'Nejmeh',
        title:
          'NPATH: a measure of execution path complexity and its applications',
        year: 1988,
      },
      range: { min: 0 },
      limitations:
        'Text-based keyword estimate per function: 2^decisions (if, for, while, case, catch and ?; && and || are not counted), with decisions capped at 10 and the result capped at 1000, then summed per file. Large functions saturate; a file without functions scores 0.',
    }),
    plainMetric('maintainabilityIndex', {
      id: 'maintainability.index',
      needsWholeProject: false,
      name: 'Maintainability index',
      description: 'Composite 0-100 score where higher is easier to maintain.',
      classification: 'published-metric',
      reference: {
        author: 'Coleman, Ash, Lowther and Oman',
        title: 'Using metrics to evaluate software system maintainability',
        year: 1994,
      },
      range: { min: 0, max: 100 },
      limitations:
        'The index originates with Oman and Hagemeister, 1992. Uses a volume stand-in, non-blank lines * log2(functions + 1), instead of Halstead volume, with natural-log terms rescaled to 0-100; the complexity input is the text-based file cyclomatic count.',
    }),
  ];
}
