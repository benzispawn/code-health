import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { DEFAULT_CONFIG } from '../../src/config/default-config';
import { defaultMetricRegistry } from '../../src/core/metrics/registry/default-registry';
import { buildReportV1 } from '../../src/core/reporting/report-v1/build-report-v1';
import { scanProject } from '../../src/core/scanner/project-scanner';

const V2 = [
  'complexity.cyclomatic',
  'complexity.cognitive',
  'complexity.npath',
  'maintainability.index',
  'halstead.volume',
  'halstead.difficulty',
  'halstead.effort',
];
const HALSTEAD = [
  ['halstead.volume', 'halsteadVolume'],
  ['halstead.difficulty', 'halsteadDifficulty'],
  ['halstead.effort', 'halsteadEffort'],
] as const;

const HEALTHY = `export function healthy(a: boolean): number {
  if (a) {
    return 1;
  }
  return 0;
}
`;
const BROKEN = `export function f( { if (a && b) {
`;

const tempDirs: string[] = [];
afterEach(() => {
  for (const dir of tempDirs.splice(0)) {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

function project(files: Record<string, string>): string {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'code-health-halstead-'));
  tempDirs.push(dir);
  for (const [name, content] of Object.entries(files)) {
    const target = path.join(dir, name);
    fs.mkdirSync(path.dirname(target), { recursive: true });
    fs.writeFileSync(target, content);
  }
  return dir;
}

function scan(cwd: string, domain?: string) {
  return scanProject({
    cwd,
    config: DEFAULT_CONFIG,
    includeGit: false,
    domain,
  });
}

describe('formula version 2 metrics in the default registry', () => {
  it('versions exactly the complexity, maintainability and halstead metrics as 2', () => {
    const versions = Object.fromEntries(
      defaultMetricRegistry()
        .all()
        .map((d) => [d.id, d.formulaVersion]),
    );
    for (const id of V2) expect(versions[id]).toBe('2');
    for (const [id, version] of Object.entries(versions)) {
      if (!V2.includes(id)) expect(version).toBe('legacy-1');
    }
  });

  it.each(HALSTEAD)('defines %s as a file metric over %s', (id) => {
    const definition = defaultMetricRegistry().get(id);
    expect(definition).toBeDefined();
    expect(definition?.scope).toBe('file');
    expect(definition?.needsSource).toBe(true);
    expect(definition?.needsWholeProject).toBe(false);
    expect(definition?.range).toEqual({ min: 0 });
    expect(definition?.classification).toBe('published-metric');
    expect(definition?.reference?.author).toContain('Halstead');
    expect(definition?.reference?.title).toBe('Elements of Software Science');
    expect(definition?.reference?.year).toBe(1977);
    expect(definition?.description).toBeTruthy();
    expect(definition?.limitations).toMatch(/types/i);
    expect(definition?.limitations).toMatch(/imports/i);
    expect(definition?.limitations).toMatch(/not a time/i);
  });

  it.each([
    'complexity.cyclomatic',
    'complexity.cognitive',
    'complexity.npath',
    'maintainability.index',
  ])('no longer calls %s text or keyword based', (id) => {
    const limitations = defaultMetricRegistry().get(id)?.limitations ?? '';
    expect(limitations).not.toMatch(/keyword/i);
    expect(limitations).not.toMatch(/\btext\b/i);
  });

  it('computes halstead metrics from the file metrics', () => {
    const registry = defaultMetricRegistry();
    const file = {
      metrics: {
        halsteadVolume: 12.5,
        halsteadDifficulty: 3,
        halsteadEffort: 37.5,
      },
    } as never;
    const env = { gitAvailable: false, domainScoped: false };
    expect(registry.get('halstead.volume')?.compute({ file, env })).toEqual({
      status: 'measured',
      value: 12.5,
    });
    expect(registry.get('halstead.effort')?.compute({ file, env })).toEqual({
      status: 'measured',
      value: 37.5,
    });
  });
});

describe('halstead metrics in reports', () => {
  it('lists halstead and changed metrics with formulaVersion 2 per file in json-v1', () => {
    const v1 = buildReportV1(scan(project({ 'src/a.ts': HEALTHY })));
    const mine = v1.metrics.filter((m) => m.path === 'src/a.ts');
    for (const id of V2) {
      expect(mine.find((m) => m.metricId === id)?.formulaVersion).toBe('2');
    }
    expect(
      mine.find((m) => m.metricId === 'size.loc.physical')?.formulaVersion,
    ).toBe('legacy-1');
  });

  it('reports halstead metrics as unknown parse-error for a broken file', () => {
    const v1 = buildReportV1(scan(project({ 'src/b.ts': BROKEN })));
    for (const [id] of HALSTEAD) {
      expect(v1.metrics.find((m) => m.metricId === id)?.result).toEqual({
        status: 'unknown',
        reason: 'parse-error',
      });
    }
  });

  it('keeps halstead metrics measured under --domain like complexity', () => {
    const v1 = buildReportV1(
      scan(project({ 'src/billing/a.ts': HEALTHY }), 'billing'),
    );
    for (const [id] of HALSTEAD) {
      expect(v1.metrics.find((m) => m.metricId === id)?.result.status).toBe(
        'measured',
      );
    }
  });

  it('puts the three halstead numbers right after npathComplexity in legacy file metrics', () => {
    const report = scan(project({ 'src/a.ts': HEALTHY }));
    const keys = Object.keys(report.files[0]?.metrics ?? {});
    const at = keys.indexOf('npathComplexity');
    expect(at).toBeGreaterThanOrEqual(0);
    expect(keys.slice(at + 1, at + 4)).toEqual([
      'halsteadVolume',
      'halsteadDifficulty',
      'halsteadEffort',
    ]);
    expect(typeof report.files[0]?.metrics.halsteadVolume).toBe('number');
  });
});

describe('package version', () => {
  it('is 0.4.0', () => {
    const pkg = JSON.parse(
      fs.readFileSync(path.resolve(process.cwd(), 'package.json'), 'utf8'),
    ) as { version: string };
    expect(pkg.version).toBe('0.4.0');
  });
});
