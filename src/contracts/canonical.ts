import { createHash } from 'node:crypto';

/**
 * Serializes a value as JSON with object keys sorted at every depth, so the
 * same data always produces the same bytes. `undefined` properties are dropped.
 */
export function canonicalJson(value: unknown, indent = 2): string {
  return JSON.stringify(sortKeys(value), null, indent);
}

export function sha256(value: string): string {
  return createHash('sha256').update(value).digest('hex');
}

export function hashOf(value: unknown): string {
  return sha256(canonicalJson(value, 0));
}

function sortKeys(value: unknown): unknown {
  if (Array.isArray(value)) {
    return value.map(sortKeys);
  }
  if (value !== null && typeof value === 'object') {
    const record = value as Record<string, unknown>;
    return Object.fromEntries(
      Object.keys(record)
        .sort()
        .filter((key) => record[key] !== undefined)
        .map((key) => [key, sortKeys(record[key])]),
    );
  }
  return value;
}
