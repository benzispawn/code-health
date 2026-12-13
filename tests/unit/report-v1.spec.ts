import path from 'node:path';
import Ajv from 'ajv';
import { describe, expect, it } from 'vitest';
import { DEFAULT_CONFIG } from '../../src/config/default-config';
import { canonicalJson } from '../../src/contracts/canonical';
import {
  measured,
  measuredOrUnknown,
  notApplicable,
  unknown,
} from '../../src/contracts/measured';
import { REPORT_V1_JSON_SCHEMA } from '../../src/contracts/report-v1.schema';
import { buildReportV1 } from '../../src/core/reporting/report-v1/build-report-v1';
import { scanProject } from '../../src/core/scanner/project-scanner';

const fixture = (name: string): string =>
  path.resolve(process.cwd(), 'tests/fixtures/projects', name);

const validate = new Ajv({ strict: true }).compile(REPORT_V1_JSON_SCHEMA);

function reportFor(name: string) {
  const scanned = scanProject({
    cwd: fixture(name),
    config: DEFAULT_CONFIG,
    includeGit: false,
  });
  return { scanned, v1: buildReportV1(scanned) };
}

describe('Measured helpers', () => {
  it('keeps unknown and not-applicable distinct from zero', () => {
    expect(measured(0)).toEqual({ status: 'measured', value: 0 });
    expect(unknown('input-missing')).toEqual({
      status: 'unknown',
      reason: 'input-missing',
    });
    expect(notApplicable()).toEqual({ status: 'not-applicable' });
    expect(measuredOrUnknown<number>(undefined).status).toBe('unknown');
    expect(measuredOrUnknown(0)).toEqual({ status: 'measured', value: 0 });
  });
});

describe('canonicalJson', () => {
  it('sorts keys at every depth and drops undefined', () => {
    expect(
      canonicalJson({ b: 1, a: { d: undefined, c: [{ z: 1, y: 2 }] } }, 0),
    ).toBe('{"a":{"c":[{"y":2,"z":1}]},"b":1}');
  });
});

describe('buildReportV1', () => {
  it('produces a report that satisfies the published schema', () => {
    for (const name of ['mvp-metrics', 'layered-invalid', 'package-cycle']) {
      const { v1 } = reportFor(name);
      const valid = validate(JSON.parse(canonicalJson(v1)));
      expect(validate.errors, name).toBeNull();
      expect(valid).toBe(true);
    }
  });

  it('reports churn as unknown when git history was not read', () => {
    const { v1 } = reportFor('mvp-metrics');
    const churn = v1.metrics.filter(
      (item) => item.metricId === 'history.churn',
    );

    expect(churn.length).toBeGreaterThan(0);
    for (const item of churn) {
      expect(item.result).toEqual({
        status: 'unknown',
        reason: 'input-missing',
      });
    }
    expect(v1.subject.commit).toBeUndefined();
  });

  it('reports missing coverage as unknown, not zero', () => {
    const { v1 } = reportFor('layered-invalid');
    const coverage = v1.metrics.filter(
      (item) => item.metricId === 'coverage.line',
    );

    expect(coverage.length).toBeGreaterThan(0);
    expect(coverage.every((item) => item.result.status === 'unknown')).toBe(
      true,
    );
    expect(v1.summary.averageLineCoverage.status).toBe('unknown');
  });

  it('uses repository-relative paths only', () => {
    const { v1 } = reportFor('layered-invalid');
    const json = canonicalJson(v1);

    expect(json).not.toContain(fixture('layered-invalid'));
    expect(json).not.toContain(process.cwd());
  });

  it('turns architecture violations into findings with rule ids and fingerprints', () => {
    const { v1 } = reportFor('layered-invalid');
    const finding = v1.findings.find(
      (item) =>
        item.ruleId === 'CH-ARCH-003' &&
        item.location.path === 'src/billing/billing.controller.ts',
    );

    expect(finding?.level).toBe('error');
    expect(finding?.evidence.related).toContain(
      'src/billing/repositories/plan.repository.ts',
    );
    for (const item of v1.findings) {
      expect(item.fingerprint).toMatch(/^[0-9a-f]{64}$/);
    }
    expect(new Set(v1.findings.map((item) => item.fingerprint)).size).toBe(
      v1.findings.length,
    );
  });

  it('is identical across runs except for the run block', () => {
    const first = reportFor('mvp-metrics').v1;
    const second = reportFor('mvp-metrics').v1;
    const withoutRun = (value: typeof first) =>
      canonicalJson({ ...value, run: undefined });

    expect(withoutRun(second)).toBe(withoutRun(first));
  });

  it('changes the config hash when the config changes', () => {
    const base = reportFor('mvp-metrics').v1;
    const scanned = scanProject({
      cwd: fixture('mvp-metrics'),
      config: {
        ...DEFAULT_CONFIG,
        thresholds: { ...DEFAULT_CONFIG.thresholds, fanOut: 99 },
      },
      includeGit: false,
    });

    expect(buildReportV1(scanned).inputs.configHash).not.toBe(
      base.inputs.configHash,
    );
  });
});
