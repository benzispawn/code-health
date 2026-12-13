import { describe, expect, it } from 'vitest';
import { MetricRegistry } from '../../src/core/metrics/registry/metric-registry';
import type { MetricDefinition } from '../../src/core/metrics/registry/types';
import { makeDefinition } from './helpers/metric-definition';

const reference = {
  author: 'McCabe',
  title: 'A Complexity Measure',
  year: 1976,
};

function register(definition: MetricDefinition): void {
  new MetricRegistry().register(definition);
}

const invalid = (patch: Record<string, unknown>): MetricDefinition =>
  makeDefinition(patch as Partial<MetricDefinition>);

describe('MetricDefinition validation at register time', () => {
  it('accepts a valid definition for every classification', () => {
    for (const classification of [
      'established',
      'published-metric',
      'estimator',
      'predictive',
    ] as const) {
      expect(() =>
        register(makeDefinition({ classification, reference })),
      ).not.toThrow();
    }
    for (const classification of ['heuristic', 'tool-convention'] as const) {
      expect(() => register(makeDefinition({ classification }))).not.toThrow();
    }
  });

  it.each([
    ['empty id', { id: '' }, /id/],
    ['blank id', { id: '   ' }, /id/],
    ['missing name', { name: '' }, /name/],
    ['missing description', { description: '' }, /description/],
    ['missing formulaVersion', { formulaVersion: '' }, /formulaVersion/],
    ['invalid scope', { scope: 'module' }, /scope/],
    ['invalid classification', { classification: 'guess' }, /classification/],
    ['invalid onMissing', { onMissing: 'zero' }, /onMissing/],
    ['missing limitations', { limitations: '' }, /limitations/],
    ['blank limitations', { limitations: '  ' }, /limitations/],
    ['requires not an array', { requires: 'a' }, /requires/],
    ['missing range', { range: undefined }, /range/],
    ['range min above max', { range: { min: 5, max: 1 } }, /range/],
    ['compute not a function', { compute: undefined }, /compute/],
    [
      'cited classification without reference',
      { classification: 'published-metric' },
      /reference/,
    ],
    [
      'reference year not a number',
      {
        classification: 'established',
        reference: { ...reference, year: '1976' },
      },
      /reference.*year|year/,
    ],
    [
      'reference without author',
      {
        classification: 'established',
        reference: { ...reference, author: '' },
      },
      /author/,
    ],
    [
      'reference without title',
      { classification: 'estimator', reference: { ...reference, title: '' } },
      /title/,
    ],
  ])('rejects %s with a clear message', (_label, patch, message) => {
    expect(() => register(invalid(patch))).toThrow(message);
  });

  it.each([
    [
      'unknown classification',
      { classification: 'bogus' },
      /unsupported classification "bogus"/,
    ],
    [
      'requires not an array',
      { requires: undefined },
      /requires must be an array/,
    ],
    ['missing range', { range: undefined }, /range is required/],
    ['null range', { range: null }, /range is required/],
    ['range not an object', { range: 5 }, /range is required/],
    [
      'min above max',
      { range: { min: 2, max: 1 } },
      /range min must not exceed max/,
    ],
    ['unsupported scope', { scope: 'project' }, /unsupported scope/],
    [
      'unsupported onMissing',
      { onMissing: 'zero' },
      /unsupported onMissing "zero"/,
    ],
    ['compute missing', { compute: 'nope' }, /compute must be a function/],
  ])('names the field for %s', (_label, patch, message) => {
    expect(() => register(invalid(patch))).toThrow(message);
  });

  it.each([
    ['min equal to max', { min: 3, max: 3 }],
    ['min only', { min: 0 }],
    ['max only', { max: 10 }],
    ['negative min', { min: -1, max: 1 }],
    ['empty range', {}],
  ])('accepts %s', (_label, range) => {
    expect(() => register(makeDefinition({ range }))).not.toThrow();
  });

  it('rejects onMissing always-measured: no metric can be always measured', () => {
    expect(() => register(invalid({ onMissing: 'always-measured' }))).toThrow(
      /unsupported onMissing "always-measured"/,
    );
  });

  it('names the offending metric id in the error', () => {
    expect(() => register(invalid({ id: 'x.y', limitations: '' }))).toThrow(
      /x\.y/,
    );
  });
});

describe('MetricDefinition input needs', () => {
  it.each([
    ['missing needsSource', { needsSource: undefined }, /needsSource/],
    ['non-boolean needsSource', { needsSource: 'true' }, /needsSource/],
    [
      'missing needsWholeProject',
      { needsWholeProject: undefined },
      /needsWholeProject/,
    ],
    [
      'non-boolean needsWholeProject',
      { needsWholeProject: 0 },
      /needsWholeProject/,
    ],
  ])('rejects %s', (_label, patch, message) => {
    expect(() => register(invalid(patch))).toThrow(message);
  });
});

describe('MetricDefinition collect step', () => {
  it('rejects a collect that is not a function', () => {
    expect(() => register(invalid({ collect: 'nope' }))).toThrow(/collect/);
  });
});
