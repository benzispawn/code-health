import { describe, expect, it } from 'vitest';
import {
  calculatePackageStability,
  packagePathForFile,
} from '../../src/core/metrics/coupling/package-stability.metric';
import type { DependencyGraph } from '../../src/shared/types/project-health';

describe('packagePathForFile', () => {
  it('keeps top-level and one-level files in their own directory', () => {
    expect(packagePathForFile('main.ts')).toBe('.');
    expect(packagePathForFile('src/main.ts')).toBe('src');
    expect(packagePathForFile('src/a/b/c.ts')).toBe('src/a/b');
  });

  it('applies a group when any one of its patterns matches', () => {
    expect(
      packagePathForFile('src/domain/a.ts', {
        core: ['src/domain/**', 'src/never/**'],
      }),
    ).toBe('core');
  });

  it('groups files by their parent directory', () => {
    expect(packagePathForFile('src/billing/billing.controller.ts')).toBe(
      'src/billing',
    );
    expect(packagePathForFile('src/main.ts')).toBe('src');
  });

  it('uses a configured group override when the file matches its patterns', () => {
    expect(
      packagePathForFile('src/domain/billing/billing.service.ts', {
        'core-domain': ['src/domain/**'],
      }),
    ).toBe('core-domain');
  });

  it('falls back to directory-based grouping when no override matches', () => {
    expect(
      packagePathForFile('src/billing/billing.controller.ts', {
        'core-domain': ['src/domain/**'],
      }),
    ).toBe('src/billing');
  });
});

describe('calculatePackageStability', () => {
  it('computes afferent coupling, efferent coupling, and instability', () => {
    const graph: DependencyGraph = {
      nodes: ['src/app', 'src/domain', 'src/shared'],
      edges: [
        { from: 'src/app', to: 'src/domain' },
        { from: 'src/app', to: 'src/shared' },
        { from: 'src/domain', to: 'src/shared' },
      ],
    };

    expect(calculatePackageStability(graph)).toEqual([
      {
        packagePath: 'src/app',
        afferentCoupling: 0,
        efferentCoupling: 2,
        instability: 1,
      },
      {
        packagePath: 'src/domain',
        afferentCoupling: 1,
        efferentCoupling: 1,
        instability: 0.5,
      },
      {
        packagePath: 'src/shared',
        afferentCoupling: 2,
        efferentCoupling: 0,
        instability: 0,
      },
    ]);
  });
});
