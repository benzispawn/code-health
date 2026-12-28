/**
 * Halstead measures from a file's operator and operand counts, by
 * `docs/counting-rules.md`. Effort is a historical estimate, not a time.
 */
import type { HalsteadCounts } from '../../../contracts/control-flow';

export interface HalsteadMeasures {
  volume: number;
  difficulty: number;
  effort: number;
}

export function halsteadMeasures(counts: HalsteadCounts): HalsteadMeasures {
  const volume = volumeOf(counts);
  const difficulty = difficultyOf(counts);
  return { volume, difficulty, effort: difficulty * volume };
}

function volumeOf(counts: HalsteadCounts): number {
  const vocabulary = counts.distinctOperators + counts.distinctOperands;
  const length = counts.totalOperators + counts.totalOperands;
  return vocabulary === 0 ? 0 : length * Math.log2(vocabulary);
}

/** 0 when there are no operands, where the ratio is undefined. */
function difficultyOf(counts: HalsteadCounts): number {
  if (counts.distinctOperands === 0) {
    return 0;
  }
  return (
    (counts.distinctOperators / 2) *
    (counts.totalOperands / counts.distinctOperands)
  );
}
