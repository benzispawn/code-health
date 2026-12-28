import type { MetricDefinition } from '../types';
import { FORMULA_VERSION, plainMetric } from './define';

const MODEL_BASED =
  'Computed from the language-neutral file model, so words in comments and strings never count. Nested functions fold into the enclosing unit, and each top-level unit is summed per file; a file without functions scores 0.';

export function complexityDefinitions(): MetricDefinition[] {
  return [
    plainMetric('cyclomaticComplexity', {
      id: 'complexity.cyclomatic',
      formulaVersion: FORMULA_VERSION,
      needsWholeProject: false,
      name: 'Cyclomatic complexity',
      description:
        'Number of linearly independent paths, counted from the decision points of the file model and summed over the functions of the file.',
      classification: 'published-metric',
      reference: {
        author: 'McCabe',
        title: 'A Complexity Measure',
        year: 1976,
      },
      range: { min: 0 },
      limitations: `${MODEL_BASED} Each decision point and each short-circuit operator adds 1.`,
    }),
    plainMetric('cognitiveComplexity', {
      id: 'complexity.cognitive',
      formulaVersion: FORMULA_VERSION,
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
      limitations: `${MODEL_BASED} Nesting is taken from the structure of the model, not from line shapes; results can still differ from the SonarSource specification in edge cases.`,
    }),
    plainMetric('npathComplexity', {
      id: 'complexity.npath',
      formulaVersion: FORMULA_VERSION,
      needsWholeProject: false,
      name: 'NPath complexity',
      description:
        'Number of acyclic execution paths, summed over the functions of the file.',
      classification: 'published-metric',
      reference: {
        author: 'Nejmeh',
        title:
          'NPATH: a measure of execution path complexity and its applications',
        year: 1988,
      },
      range: { min: 0 },
      limitations: `${MODEL_BASED} The path count has no cap, so large functions can produce very large values.`,
    }),
    plainMetric('maintainabilityIndex', {
      id: 'maintainability.index',
      formulaVersion: FORMULA_VERSION,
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
        'The index originates with Oman and Hagemeister, 1992. Uses the real Halstead volume of the whole file (file totals) with the file cyclomatic complexity and lines of code, with natural-log terms rescaled to 0-100. Types and imports are excluded from the Halstead counts.',
    }),
    ...halsteadDefinitions(),
  ];
}

const HALSTEAD_LIMITATIONS =
  'Counts operators and operands of the file model; types and imports are excluded. Values are measured per file, and effort is a historical estimate, not a time.';

const HALSTEAD_REFERENCE = {
  author: 'Halstead',
  title: 'Elements of Software Science',
  year: 1977,
};

function halsteadDefinitions(): MetricDefinition[] {
  const shared = {
    formulaVersion: FORMULA_VERSION,
    needsWholeProject: false,
    classification: 'published-metric',
    reference: HALSTEAD_REFERENCE,
    range: { min: 0 },
    limitations: HALSTEAD_LIMITATIONS,
  } as const;
  return [
    plainMetric('halsteadVolume', {
      ...shared,
      id: 'halstead.volume',
      name: 'Halstead volume',
      description:
        'Program size in bits: length times log2 of the vocabulary of distinct operators and operands.',
    }),
    plainMetric('halsteadDifficulty', {
      ...shared,
      id: 'halstead.difficulty',
      name: 'Halstead difficulty',
      description:
        'How error-prone the code is to write or read, from distinct operators and operand reuse.',
    }),
    plainMetric('halsteadEffort', {
      ...shared,
      id: 'halstead.effort',
      name: 'Halstead effort',
      description: 'Difficulty times volume, a measure of mental effort.',
    }),
  ];
}
