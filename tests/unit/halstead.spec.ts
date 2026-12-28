import { describe, expect, it } from 'vitest';
import { halsteadMeasures } from '../../src/core/metrics/maintainability/halstead.metric';

const counts = (n1: number, n2: number, N1: number, N2: number) => ({
  distinctOperators: n1,
  distinctOperands: n2,
  totalOperators: N1,
  totalOperands: N2,
});

describe('halsteadMeasures', () => {
  it.each([
    // V = 4 log2 4, D = (2/2)(2/2)
    ['two of each', counts(2, 2, 2, 2), 8, 1],
    // V = 11 log2 9, D = (6/2)(5/3)
    ['a small function', counts(6, 3, 6, 5), 11 * Math.log2(9), 5],
  ])('computes volume, difficulty and effort for %s', (_n, input, v, d) => {
    const measures = halsteadMeasures(input);

    expect(measures.volume).toBeCloseTo(v, 10);
    expect(measures.difficulty).toBeCloseTo(d, 10);
    expect(measures.effort).toBeCloseTo(d * v, 10);
  });

  it('is all zeros for no tokens', () => {
    expect(halsteadMeasures(counts(0, 0, 0, 0))).toEqual({
      volume: 0,
      difficulty: 0,
      effort: 0,
    });
  });

  it('stays finite when there are operators but no operands', () => {
    const measures = halsteadMeasures(counts(1, 0, 2, 0));

    expect(measures).toEqual({ volume: 0, difficulty: 0, effort: 0 });
  });
});
