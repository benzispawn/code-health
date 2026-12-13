import { describe, expect, it } from 'vitest';
import { collectMetrics } from '../../src/core/metrics/registry/collect-metrics';
import { MetricRegistry } from '../../src/core/metrics/registry/metric-registry';
import type { MetricDefinition } from '../../src/core/metrics/registry/types';
import type { FileAnalysis } from '../../src/shared/types/project-health';
import { makeDefinition } from './helpers/metric-definition';

type Context = Parameters<typeof collectMetrics>[2];

// These collectors ignore the context, so its shape is not pinned here.
const context = {} as Context;

function file(path: string): FileAnalysis {
  return {
    path,
    metrics: { physicalLoc: 10, fanIn: 0, dependencyDepth: 0 },
  } as FileAnalysis;
}

function registryOf(...definitions: MetricDefinition[]): MetricRegistry {
  const registry = new MetricRegistry();
  for (const definition of definitions) registry.register(definition);
  return registry;
}

describe('collectMetrics', () => {
  it('runs collectors in resolveOrder so a dependent sees required values', () => {
    const calls: string[] = [];
    const base = makeDefinition({
      id: 'z.base',
      collect: (files) => {
        calls.push('z.base');
        return new Map(files.map((f) => [f.path, { fanIn: 7 }]));
      },
    });
    const dependent = makeDefinition({
      id: 'm.dependent',
      requires: ['z.base'],
      collect: (files) => {
        calls.push('m.dependent');
        return new Map(
          files.map((f) => [f.path, { dependencyDepth: f.metrics.fanIn * 2 }]),
        );
      },
    });
    const independent = makeDefinition({
      id: 'a.independent',
      collect: () => {
        calls.push('a.independent');
        return new Map();
      },
    });

    const result = collectMetrics(
      registryOf(base, dependent, independent),
      [file('src/a.ts'), file('src/b.ts')],
      context,
    );

    expect(calls).toEqual(['a.independent', 'z.base', 'm.dependent']);
    expect(result.map((f) => [f.path, f.metrics])).toEqual([
      ['src/a.ts', { physicalLoc: 10, fanIn: 7, dependencyDepth: 14 }],
      ['src/b.ts', { physicalLoc: 10, fanIn: 7, dependencyDepth: 14 }],
    ]);
  });

  it('returns new file objects, leaving inputs and unlisted files as they were', () => {
    const files = [file('src/a.ts'), file('src/b.ts')];
    const registry = registryOf(
      makeDefinition({ id: 'no.collector' }),
      makeDefinition({
        id: 'one.file',
        collect: () => new Map([['src/a.ts', { fanIn: 3 }]]),
      }),
    );

    const result = collectMetrics(registry, files, context);

    expect(result.map((f) => f.metrics.fanIn)).toEqual([3, 0]);
    expect(files).toEqual([file('src/a.ts'), file('src/b.ts')]);
    expect(result[0]).not.toBe(files[0]);
  });
});
