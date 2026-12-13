import { describe, expect, it } from 'vitest';
import { MetricRegistry } from '../../src/core/metrics/registry/metric-registry';
import { makeDefinition } from './helpers/metric-definition';

function registryWith(...ids: Array<[string, string[]?]>): MetricRegistry {
  const registry = new MetricRegistry();
  for (const [id, requires] of ids) {
    registry.register(makeDefinition({ id, requires: requires ?? [] }));
  }
  return registry;
}

const ids = (registry: MetricRegistry): string[] =>
  registry.resolveOrder().map((definition) => definition.id);

describe('MetricRegistry registration', () => {
  it('returns registered definitions through get and all in registration order', () => {
    const registry = registryWith(['b'], ['a']);
    expect(registry.get('a')?.id).toBe('a');
    expect(registry.get('missing')).toBeUndefined();
    expect(registry.all().map((definition) => definition.id)).toEqual([
      'b',
      'a',
    ]);
  });

  it('rejects a duplicate id', () => {
    const registry = registryWith(['a']);
    expect(() => registry.register(makeDefinition({ id: 'a' }))).toThrow(
      /duplicate.*a/i,
    );
  });

  it('rejects requires naming an unregistered id', () => {
    const registry = new MetricRegistry();
    expect(() =>
      registry.register(makeDefinition({ id: 'a', requires: ['ghost'] })),
    ).toThrow(/ghost/);
    expect(registry.get('a')).toBeUndefined();
  });

  it('rejects a metric requiring itself (a cycle cannot otherwise be built)', () => {
    const registry = new MetricRegistry();
    expect(() =>
      registry.register(makeDefinition({ id: 'a', requires: ['a'] })),
    ).toThrow(/a.*(requires itself|cycle)/i);
  });
});

describe('MetricRegistry.resolveOrder', () => {
  it('puts dependencies before dependents and breaks ties by id', () => {
    const registry = registryWith(
      ['a'],
      ['c', ['a']],
      ['b', ['a']],
      ['d', ['b', 'c']],
      ['z'],
    );
    expect(ids(registry)).toEqual(['a', 'b', 'c', 'd', 'z']);
  });

  it('is deterministic regardless of registration order', () => {
    const forward = registryWith(['a'], ['b', ['a']], ['c'], ['d', ['c']]);
    const backward = registryWith(['c'], ['d', ['c']], ['a'], ['b', ['a']]);
    expect(ids(forward)).toEqual(ids(backward));
    expect(ids(forward)).toEqual(['a', 'b', 'c', 'd']);
  });

  it('returns an empty order for an empty registry and lists each id once', () => {
    expect(ids(new MetricRegistry())).toEqual([]);
    const registry = registryWith(['a'], ['b', ['a']], ['c', ['a', 'b']]);
    expect(ids(registry)).toEqual(['a', 'b', 'c']);
  });
});
