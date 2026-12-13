export type UnknownReason =
  | 'input-missing'
  | 'unsupported-language'
  | 'parse-error';

export type Measured<T> =
  | { status: 'measured'; value: T }
  | { status: 'unknown'; reason: UnknownReason }
  | { status: 'not-applicable' };

export function measured<T>(value: T): Measured<T> {
  return { status: 'measured', value };
}

export function unknown<T = never>(reason: UnknownReason): Measured<T> {
  return { status: 'unknown', reason };
}

export function notApplicable<T = never>(): Measured<T> {
  return { status: 'not-applicable' };
}

export function measuredOrUnknown<T>(
  value: T | undefined,
  reason: UnknownReason = 'input-missing',
): Measured<T> {
  return value === undefined ? unknown(reason) : measured(value);
}
