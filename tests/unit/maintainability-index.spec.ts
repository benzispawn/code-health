import { describe, expect, it } from 'vitest';
import { calculateMaintainabilityIndex } from '../../src/core/metrics/maintainability/maintainability-index.metric';

describe('calculateMaintainabilityIndex', () => {
  it('applies the documented formula to volume, cyclomatic and code lines', () => {
    // 100 * (171 - 5.2 ln 16 - 0.23 * 2 - 16.2 ln 10) / 171 = 69.49
    expect(
      calculateMaintainabilityIndex({
        volume: 16,
        cyclomaticComplexity: 2,
        codeLines: 10,
      }),
    ).toBe(69);
  });

  it('takes volume and code lines as at least 1', () => {
    // 100 * (171 - 0.23 * 100) / 171 = 86.55, with no log term.
    expect(
      calculateMaintainabilityIndex({
        volume: 0,
        cyclomaticComplexity: 100,
        codeLines: 0,
      }),
    ).toBe(87);
  });

  it('clamps to 0..100', () => {
    expect(
      calculateMaintainabilityIndex({
        volume: 1,
        cyclomaticComplexity: 0,
        codeLines: 1,
      }),
    ).toBe(100);
    expect(
      calculateMaintainabilityIndex({
        volume: 1e9,
        cyclomaticComplexity: 500,
        codeLines: 1e6,
      }),
    ).toBe(0);
  });
});
