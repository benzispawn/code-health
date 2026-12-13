import { describe, expect, it, vi } from 'vitest';
import { measured } from '../../src/contracts/measured';
import { evaluateMetric } from '../../src/core/metrics/registry/evaluate-metric';
import type { MetricComputeInput } from '../../src/core/metrics/registry/types';
import { makeDefinition } from './helpers/metric-definition';

function input(parseError: boolean, domainScoped: boolean): MetricComputeInput {
  return {
    file: {
      path: 'src/a.ts',
      ...(parseError && { parseError: true }),
    } as MetricComputeInput['file'],
    env: { gitAvailable: false, domainScoped },
  };
}

describe('evaluateMetric', () => {
  it.each([
    // needsSource, needsWholeProject, parseError, domainScoped, reason
    [true, false, true, false, 'parse-error'],
    [true, true, true, true, 'parse-error'],
    [false, true, false, true, 'input-missing'],
    [false, true, true, true, 'input-missing'],
    [true, true, false, true, 'input-missing'],
  ])(
    'needsSource=%s needsWholeProject=%s parseError=%s domainScoped=%s is unknown %s without computing',
    (needsSource, needsWholeProject, parseError, domainScoped, reason) => {
      const compute = vi.fn(() => measured(7));
      const definition = makeDefinition({
        needsSource,
        needsWholeProject,
        compute,
      });

      expect(
        evaluateMetric(definition, input(parseError, domainScoped)),
      ).toEqual({ status: 'unknown', reason });
      expect(compute).not.toHaveBeenCalled();
    },
  );

  it.each([
    [true, true, false, false],
    [false, false, true, true],
    [true, false, false, true],
    [false, true, true, false],
  ])(
    'needsSource=%s needsWholeProject=%s parseError=%s domainScoped=%s returns compute(input)',
    (needsSource, needsWholeProject, parseError, domainScoped) => {
      const compute = vi.fn(() => measured(7));
      const definition = makeDefinition({
        needsSource,
        needsWholeProject,
        compute,
      });
      const given = input(parseError, domainScoped);

      expect(evaluateMetric(definition, given)).toEqual(measured(7));
      expect(compute).toHaveBeenCalledWith(given);
    },
  );
});
