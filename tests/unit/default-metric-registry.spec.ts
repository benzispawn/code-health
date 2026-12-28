import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { DEFAULT_CONFIG } from '../../src/config/default-config';
import { MetricRegistry } from '../../src/core/metrics/registry/metric-registry';
import { defaultMetricRegistry } from '../../src/core/metrics/registry/default-registry';
import { buildReportV1 } from '../../src/core/reporting/report-v1/build-report-v1';
import { scanProject } from '../../src/core/scanner/project-scanner';
import type {
  FileAnalysis,
  FileMetrics,
} from '../../src/shared/types/project-health';

const EXPECTED_IDS = [
  'complexity.cyclomatic',
  'complexity.cognitive',
  'complexity.npath',
  'maintainability.index',
  'halstead.volume',
  'halstead.difficulty',
  'halstead.effort',
  'size.loc.physical',
  'size.loc.logical',
  'size.comment-lines',
  'duplication.percent',
  'coupling.fan-in',
  'coupling.fan-out',
  'coupling.dependency-depth',
  'cohesion.lcom-hs.average',
  'history.churn',
  'coverage.line',
  'coverage.branch',
  'testability.crap',
  'nestjs.controller-count',
  'nestjs.endpoint-count',
];

const V2_IDS = [
  'complexity.cyclomatic',
  'complexity.cognitive',
  'complexity.npath',
  'maintainability.index',
  'halstead.volume',
  'halstead.difficulty',
  'halstead.effort',
];

function fileWith(metrics: Partial<FileMetrics>): FileAnalysis {
  return {
    path: 'src/a.ts',
    loc: 10,
    functions: [],
    classes: [],
    imports: [],
    changeCoupling: [],
    score: 100,
    metrics: {
      maintainabilityIndex: 80,
      cyclomaticComplexity: 3,
      cognitiveComplexity: 2,
      npathComplexity: 4,
      physicalLoc: 10,
      logicalLoc: 8,
      commentLines: 1,
      commentRatio: 0.1,
      duplicationPercent: 0,
      dependencyDepth: 1,
      publicExportCount: 1,
      controllerCount: 0,
      endpointCount: 0,
      fanIn: 2,
      fanOut: 3,
      ...metrics,
    },
  };
}

function compute(
  id: string,
  metrics: Partial<FileMetrics>,
  gitAvailable: boolean,
) {
  const definition = defaultMetricRegistry().get(id);
  if (!definition) throw new Error(`metric ${id} is not registered`);
  return definition.compute({
    file: fileWith(metrics),
    env: { gitAvailable, domainScoped: false },
  });
}

describe('defaultMetricRegistry', () => {
  it('registers the 21 file metrics in order, file scope, formula 2 only for complexity, maintainability and halstead', () => {
    const registry = defaultMetricRegistry();
    expect(registry).toBeInstanceOf(MetricRegistry);
    expect(registry.all().map((d) => d.id)).toEqual(EXPECTED_IDS);
    for (const definition of registry.all()) {
      expect(definition.formulaVersion).toBe(
        V2_IDS.includes(definition.id) ? '2' : 'legacy-1',
      );
      expect(definition.scope).toBe('file');
    }
  });

  it('builds an independent registry on each call', () => {
    expect(defaultMetricRegistry()).not.toBe(defaultMetricRegistry());
  });

  it('passes validation for every definition when re-registered', () => {
    const copy = new MetricRegistry();
    for (const definition of defaultMetricRegistry().all()) {
      expect(() => copy.register(definition)).not.toThrow();
    }
    expect(
      copy
        .resolveOrder()
        .map((d) => d.id)
        .sort(),
    ).toEqual([...EXPECTED_IDS].sort());
  });

  it.each([
    ['complexity.cyclomatic', 'McCabe', 1976],
    ['complexity.cognitive', 'Campbell', 2018],
    ['complexity.npath', 'Nejmeh', 1988],
    ['maintainability.index', 'Coleman', 1994],
    ['cohesion.lcom-hs.average', 'Henderson-Sellers', 1996],
  ])('cites %s as %s (%i)', (id, author, year) => {
    const definition = defaultMetricRegistry().get(id);
    expect(['published-metric', 'established']).toContain(
      definition?.classification,
    );
    expect(definition?.reference?.author).toContain(author);
    expect(definition?.reference?.year).toBe(year);
  });

  it('classifies testability.crap as an uncited tool-convention mentioning Crap4j', () => {
    const definition = defaultMetricRegistry().get('testability.crap');
    expect(definition?.classification).toBe('tool-convention');
    expect(definition?.reference).toBeUndefined();
    expect(definition?.limitations).toMatch(/crap4j/i);
  });

  it.each([
    ['history.churn', /90[- ]day/i],
    ['coupling.fan-out', /package/i],
    ['size.loc.logical', /statements/i],
    ['complexity.npath', /cap/i],
  ])('documents the corrected facts in %s limitations', (id, pattern) => {
    expect(defaultMetricRegistry().get(id)?.limitations).toMatch(pattern);
  });

  it('states that NPath has no cap and no longer mentions the old cap of 10', () => {
    const limitations =
      defaultMetricRegistry().get('complexity.npath')?.limitations;
    expect(limitations).toMatch(/no cap/i);
    expect(limitations).not.toMatch(/capped at 10/i);
  });

  it('cites the Coleman 1994 title and credits Oman and Hagemeister 1992 for the index', () => {
    const definition = defaultMetricRegistry().get('maintainability.index');
    expect(definition?.reference?.title).toBe(
      'Using metrics to evaluate software system maintainability',
    );
    expect(definition?.limitations).toMatch(/Oman and Hagemeister.*1992/);
  });

  it.each([
    'coupling.fan-in',
    'coupling.dependency-depth',
    'duplication.percent',
  ])('says %s only counts scanned files, after exclude patterns', (id) => {
    const limitations = defaultMetricRegistry().get(id)?.limitations;
    expect(limitations).toMatch(/scanned/i);
    expect(limitations).toMatch(/exclude/i);
  });

  it('declares lcom not-applicable and every other metric unknown when missing', () => {
    expect(
      defaultMetricRegistry()
        .all()
        .map((d) => [d.id, d.onMissing]),
    ).toEqual(
      EXPECTED_IDS.map((id) => [
        id,
        id === 'cohesion.lcom-hs.average' ? 'not-applicable' : 'unknown',
      ]),
    );
  });

  it('states the Halstead volume stand-in for maintainability.index', () => {
    expect(
      defaultMetricRegistry().get('maintainability.index')?.limitations,
    ).toMatch(/halstead/i);
  });

  it('computes history.churn as unknown input-missing when git is unavailable', () => {
    expect(compute('history.churn', { churn: 5 }, false)).toEqual({
      status: 'unknown',
      reason: 'input-missing',
    });
    expect(compute('history.churn', { churn: 5 }, true)).toEqual({
      status: 'measured',
      value: 5,
    });
    expect(compute('history.churn', {}, true)).toEqual({
      status: 'measured',
      value: 0,
    });
  });

  it('computes coverage and crap as unknown when coverage is missing', () => {
    for (const id of ['coverage.line', 'coverage.branch', 'testability.crap']) {
      expect(compute(id, {}, true)).toEqual({
        status: 'unknown',
        reason: 'input-missing',
      });
    }
    expect(compute('coverage.line', { lineCoverage: 0 }, true)).toEqual({
      status: 'measured',
      value: 0,
    });
  });

  it('computes LCOM as not-applicable when undefined, measured otherwise', () => {
    expect(compute('cohesion.lcom-hs.average', {}, true)).toEqual({
      status: 'not-applicable',
    });
    expect(
      compute('cohesion.lcom-hs.average', { averageLcomHs: 0.5 }, true),
    ).toEqual({ status: 'measured', value: 0.5 });
  });

  it('measures plain metrics from file metrics', () => {
    expect(compute('complexity.cyclomatic', {}, false)).toEqual({
      status: 'measured',
      value: 3,
    });
    expect(compute('coupling.fan-out', {}, false)).toEqual({
      status: 'measured',
      value: 3,
    });
  });

  it('feeds buildMetrics: ids, versions and scope match the registry per file', () => {
    const scanned = scanProject({
      cwd: path.resolve(process.cwd(), 'tests/fixtures/projects/mvp-metrics'),
      config: DEFAULT_CONFIG,
      includeGit: false,
    });
    const metrics = buildReportV1(scanned).metrics;
    const registry = defaultMetricRegistry();
    const first = metrics[0]?.path;
    const forFirst = metrics.filter((m) => m.path === first);
    expect(forFirst.map((m) => m.metricId)).toEqual(EXPECTED_IDS);
    for (const metric of forFirst) {
      const definition = registry.get(metric.metricId);
      expect(metric.formulaVersion).toBe(definition?.formulaVersion);
      expect(metric.scope).toBe(definition?.scope);
    }
  });
});

describe('defaultMetricRegistry input needs and collectors', () => {
  const INDEPENDENT_OF_SOURCE = [
    'coupling.fan-in',
    'history.churn',
    'coverage.line',
    'coverage.branch',
  ];
  const NEEDS_WHOLE_PROJECT = [
    'duplication.percent',
    'coupling.fan-in',
    'coupling.fan-out',
    'coupling.dependency-depth',
  ];

  it('declares needsSource and needsWholeProject for all 21 metrics', () => {
    expect(
      defaultMetricRegistry()
        .all()
        .map((d) => [d.id, d.needsSource, d.needsWholeProject]),
    ).toEqual(
      EXPECTED_IDS.map((id) => [
        id,
        !INDEPENDENT_OF_SOURCE.includes(id),
        NEEDS_WHOLE_PROJECT.includes(id),
      ]),
    );
  });

  it.each([
    'coupling.fan-in',
    'history.churn',
    'duplication.percent',
    'coverage.line',
    'coverage.branch',
    'testability.crap',
    'coupling.dependency-depth',
  ])('gives %s a collect step', (id) => {
    expect(typeof defaultMetricRegistry().get(id)?.collect).toBe('function');
  });

  it('makes testability.crap require complexity and coverage', () => {
    const requires = defaultMetricRegistry().get('testability.crap')?.requires;
    expect([...(requires ?? [])].sort()).toEqual([
      'complexity.cognitive',
      'complexity.cyclomatic',
      'coverage.branch',
      'coverage.line',
    ]);
  });
});
