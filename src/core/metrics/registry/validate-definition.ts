import type { MetricDefinition } from './types';

const SCOPES = ['file'];
const CLASSIFICATIONS = [
  'established',
  'published-metric',
  'estimator',
  'predictive',
  'heuristic',
  'tool-convention',
];
const UNCITED = ['heuristic', 'tool-convention'];
const ON_MISSING = ['unknown', 'not-applicable'];

const isText = (value: unknown): boolean =>
  typeof value === 'string' && value.trim().length > 0;

export function validateDefinition(definition: MetricDefinition): void {
  const problem = findProblem(definition);
  if (problem) {
    throw new Error(`Invalid metric "${String(definition.id)}": ${problem}`);
  }
}

function findProblem(d: MetricDefinition): string | undefined {
  return (
    textProblem(d) ??
    enumProblem(d) ??
    structureProblem(d) ??
    inputProblem(d) ??
    referenceProblem(d)
  );
}

function textProblem(d: MetricDefinition): string | undefined {
  const fields = ['id', 'name', 'description', 'formulaVersion', 'limitations'];
  const missing = fields.find(
    (field) => !isText((d as unknown as Record<string, unknown>)[field]),
  );
  return missing ? `${missing} must be a non-empty string` : undefined;
}

function enumProblem(d: MetricDefinition): string | undefined {
  if (!SCOPES.includes(d.scope)) return `unsupported scope "${d.scope}"`;
  if (!CLASSIFICATIONS.includes(d.classification)) {
    return `unsupported classification "${d.classification}"`;
  }
  if (!ON_MISSING.includes(d.onMissing)) {
    return `unsupported onMissing "${d.onMissing}"`;
  }
  return undefined;
}

function structureProblem(d: MetricDefinition): string | undefined {
  if (!Array.isArray(d.requires)) return 'requires must be an array';
  if (!d.range || typeof d.range !== 'object') return 'range is required';
  const { min, max } = d.range;
  if (min !== undefined && max !== undefined && min > max) {
    return 'range min must not exceed max';
  }
  if (typeof d.compute !== 'function') return 'compute must be a function';
  return undefined;
}

function inputProblem(d: MetricDefinition): string | undefined {
  const flags = ['needsSource', 'needsWholeProject'] as const;
  const invalid = flags.find((flag) => typeof d[flag] !== 'boolean');
  if (invalid) return `${invalid} must be a boolean`;
  if (d.collect !== undefined && typeof d.collect !== 'function') {
    return 'collect must be a function';
  }
  return undefined;
}

function referenceProblem(d: MetricDefinition): string | undefined {
  if (UNCITED.includes(d.classification)) return undefined;
  const reference = d.reference;
  if (!reference) {
    return `classification "${d.classification}" requires a reference`;
  }
  if (!isText(reference.author)) return 'reference author is required';
  if (!isText(reference.title)) return 'reference title is required';
  if (typeof reference.year !== 'number')
    return 'reference year must be a number';
  return undefined;
}
