import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { DEFAULT_CONFIG } from '../../src/config/default-config';
import { buildReportV1 } from '../../src/core/reporting/report-v1/build-report-v1';
import { scanProject } from '../../src/core/scanner/project-scanner';

const PARSE_AFFECTED = [
  'complexity.cyclomatic',
  'complexity.cognitive',
  'complexity.npath',
  'maintainability.index',
  'size.loc.physical',
  'size.loc.logical',
  'size.comment-lines',
  'duplication.percent',
  'coupling.fan-out',
  'coupling.dependency-depth',
  'cohesion.lcom-hs.average',
  'testability.crap',
  'nestjs.controller-count',
  'nestjs.endpoint-count',
];
const DOMAIN_AFFECTED = [
  'coupling.fan-in',
  'coupling.fan-out',
  'coupling.dependency-depth',
  'duplication.percent',
];
const PARSE_ERROR = { status: 'unknown', reason: 'parse-error' };
const INPUT_MISSING = { status: 'unknown', reason: 'input-missing' };

const BROKEN = `import { healthy } from './healthy';
export function f( { if (a && b) {
`;
const HEALTHY = `export function healthy(a: boolean): number {
  if (a) {
    return 1;
  }
  return 0;
}
`;
const USES_BROKEN = `import { f } from './broken';
export const used = f;
`;

const tempDirs: string[] = [];

afterEach(() => {
  for (const dir of tempDirs.splice(0)) {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

function project(files: Record<string, string>): string {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'code-health-unknowns-'));
  tempDirs.push(dir);
  for (const [name, content] of Object.entries(files)) {
    const target = path.join(dir, name);
    fs.mkdirSync(path.dirname(target), { recursive: true });
    fs.writeFileSync(target, content);
  }
  return dir;
}

function run(cwd: string, domain?: string) {
  const report = scanProject({
    cwd,
    config: DEFAULT_CONFIG,
    includeGit: false,
    domain,
  });
  const v1 = buildReportV1(report);
  const results = (file: string) =>
    Object.fromEntries(
      v1.metrics
        .filter((metric) => metric.path === file)
        .map((metric) => [metric.metricId, metric.result]),
    );
  return { report, v1, results };
}

const brokenProject = (): string =>
  project({
    'src/broken.ts': BROKEN,
    'src/healthy.ts': HEALTHY,
    'src/user.ts': USES_BROKEN,
    'coverage/lcov.info': [
      'SF:src/broken.ts',
      'LF:4',
      'LH:2',
      'BRF:2',
      'BRH:1',
      'end_of_record',
      '',
    ].join('\n'),
  });

describe('report v1 for files with parse errors', () => {
  it('marks only the broken file with parseError', () => {
    const { report } = run(brokenProject());
    const marked = report.files.filter((file) => 'parseError' in file);
    expect(marked.map((file) => [file.path, file.parseError])).toEqual([
      ['src/broken.ts', true],
    ]);
  });

  it('reports source-derived metrics of the broken file as unknown parse-error', () => {
    const results = run(brokenProject()).results('src/broken.ts');
    expect(
      Object.fromEntries(PARSE_AFFECTED.map((id) => [id, results[id]])),
    ).toEqual(
      Object.fromEntries(PARSE_AFFECTED.map((id) => [id, PARSE_ERROR])),
    );
  });

  it('leaves churn, coverage and fan-in of the broken file unaffected', () => {
    const results = run(brokenProject()).results('src/broken.ts');
    expect(results['history.churn']).toEqual(INPUT_MISSING);
    expect(results['coverage.line']).toEqual({
      status: 'measured',
      value: 50,
    });
    expect(results['coverage.branch']).toEqual({
      status: 'measured',
      value: 50,
    });
    expect(results['coupling.fan-in']).toEqual({
      status: 'measured',
      value: 1,
    });
  });

  it('leaves other files measured', () => {
    const results = run(brokenProject()).results('src/healthy.ts');
    for (const id of ['complexity.cyclomatic', 'size.loc.physical']) {
      expect(results[id]?.status).toBe('measured');
    }
  });

  it('does not treat type or resolution errors as parse errors', () => {
    const cwd = project({
      'src/typed.ts': `import { x } from './nowhere';
export const n: number = 'text' + x;
`,
    });
    const { report } = run(cwd);
    expect(report.files.map((file) => 'parseError' in file)).toEqual([false]);
  });

  it('reports the share of files without parse errors as completeness.parsing', () => {
    expect(run(brokenProject()).v1.completeness.parsing).toEqual({
      status: 'measured',
      value: 0.6667,
    });
    expect(
      run(project({ 'src/healthy.ts': HEALTHY })).v1.completeness.parsing,
    ).toEqual({ status: 'measured', value: 1 });
    expect(run(project({})).v1.completeness.parsing).toEqual({
      status: 'not-applicable',
    });
  });
});

const domainProject = (): string =>
  project({
    'src/billing/a.ts': `import { b } from './b';
export const a = b;
`,
    'src/billing/b.ts': `export const b = 1;
`,
    'src/users/c.ts': `import { a } from '../billing/a';
export const c = a;
`,
  });

describe('report v1 for domain-scoped scans', () => {
  it('records scan.domain only when a domain was given', () => {
    const cwd = domainProject();
    expect(run(cwd, 'billing').report.scan.domain).toBe('billing');
    expect('domain' in run(cwd).report.scan).toBe(false);
  });

  it('reports whole-project metrics as unknown input-missing', () => {
    const { results } = run(domainProject(), 'billing');
    for (const file of ['src/billing/a.ts', 'src/billing/b.ts']) {
      const actual = results(file);
      expect(
        Object.fromEntries(DOMAIN_AFFECTED.map((id) => [id, actual[id]])),
      ).toEqual(
        Object.fromEntries(DOMAIN_AFFECTED.map((id) => [id, INPUT_MISSING])),
      );
      expect(actual['complexity.cyclomatic']?.status).toBe('measured');
    }
  });

  it('keeps those metrics measured without a domain', () => {
    const results = run(domainProject()).results('src/billing/a.ts');
    for (const id of DOMAIN_AFFECTED) {
      expect(results[id]?.status).toBe('measured');
    }
  });
});
