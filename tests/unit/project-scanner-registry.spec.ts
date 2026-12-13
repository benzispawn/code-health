import fs from 'node:fs';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { DEFAULT_CONFIG } from '../../src/config/default-config';
import type * as Validator from '../../src/core/architecture/architecture-validator';
import { validateArchitecture } from '../../src/core/architecture/architecture-validator';
import type * as DefaultRegistry from '../../src/core/metrics/registry/default-registry';
import { scanProject } from '../../src/core/scanner/project-scanner';
import type { FileMetrics } from '../../src/shared/types/project-health';
import { makeDefinition } from './helpers/metric-definition';
import { createSignalsProject } from './helpers/signals-project';

const probe = vi.hoisted(() => ({
  enabled: false,
  seen: new Map<string, unknown>(),
}));

vi.mock(
  '../../src/core/architecture/architecture-validator',
  async (importOriginal) => {
    const actual = await importOriginal<typeof Validator>();
    return { validateArchitecture: vi.fn(actual.validateArchitecture) };
  },
);

// Adds one metric to the default registry, the way a new metric module would.
vi.mock(
  '../../src/core/metrics/registry/default-registry',
  async (importOriginal) => {
    const actual = await importOriginal<typeof DefaultRegistry>();
    return {
      defaultMetricRegistry: () => {
        const registry = actual.defaultMetricRegistry();
        if (!probe.enabled) return registry;
        registry.register(
          makeDefinition({
            id: 'test.probe',
            requires: [
              'coupling.fan-in',
              'coupling.dependency-depth',
              'duplication.percent',
              'coverage.line',
              'coverage.branch',
              'testability.crap',
              'history.churn',
            ],
            collect: (files) => {
              for (const file of files) {
                probe.seen.set(file.path, collected(file.metrics));
              }
              return new Map(
                files.map((file) => [file.path, { commentRatio: 12345 }]),
              );
            },
          }),
        );
        return registry;
      },
    };
  },
);

function collected(metrics: FileMetrics) {
  const {
    fanIn,
    dependencyDepth,
    duplicationPercent,
    lineCoverage,
    branchCoverage,
    crapScore,
    churn,
  } = metrics;
  return {
    fanIn,
    dependencyDepth,
    duplicationPercent,
    lineCoverage,
    branchCoverage,
    crapScore,
    churn,
  };
}

const tempDirs: string[] = [];

afterEach(() => {
  probe.enabled = false;
  probe.seen.clear();
  vi.mocked(validateArchitecture).mockClear();
  for (const dir of tempDirs.splice(0)) {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

function scan() {
  const cwd = createSignalsProject();
  tempDirs.push(cwd);
  return scanProject({ cwd, config: DEFAULT_CONFIG, includeGit: false });
}

describe('scanProject pipeline', () => {
  it('calls validateArchitecture exactly once', () => {
    scan();
    expect(validateArchitecture).toHaveBeenCalledTimes(1);
  });

  it('runs a newly registered collector after the metrics it requires', () => {
    probe.enabled = true;
    const report = scan();

    expect(report.files.map((file) => file.metrics.commentRatio)).toEqual(
      report.files.map(() => 12345),
    );
    expect(Object.fromEntries(probe.seen)).toEqual(
      Object.fromEntries(
        report.files.map((file) => [file.path, collected(file.metrics)]),
      ),
    );
  });
});
