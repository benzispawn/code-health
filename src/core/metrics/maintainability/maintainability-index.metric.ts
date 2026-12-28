export function calculateMaintainabilityIndex(input: {
  volume: number;
  cyclomaticComplexity: number;
  codeLines: number;
}): number {
  const raw =
    171 -
    5.2 * Math.log(Math.max(1, input.volume)) -
    0.23 * input.cyclomaticComplexity -
    16.2 * Math.log(Math.max(1, input.codeLines));
  return clamp(Math.round((raw * 100) / 171), 0, 100);
}

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}
