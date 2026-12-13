import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import Ajv from 'ajv';
import { afterEach, describe, expect, it } from 'vitest';
import { REPORT_V1_JSON_SCHEMA } from '../../src/contracts/report-v1.schema';
import { runCliAndCapture } from './cli-helper';

const tempRoots: string[] = [];
const validate = new Ajv({ strict: true }).compile(REPORT_V1_JSON_SCHEMA);

function copyFixture(name: string): string {
  const cwd = fs.mkdtempSync(path.join(os.tmpdir(), 'code-health-v1-'));
  tempRoots.push(cwd);
  fs.cpSync(path.resolve(process.cwd(), 'tests/fixtures/projects', name), cwd, {
    recursive: true,
  });
  return cwd;
}

function readJson(cwd: string, file: string): Record<string, unknown> {
  return JSON.parse(
    fs.readFileSync(path.join(cwd, 'reports/code-health', file), 'utf8'),
  );
}

describe('code-health report --format json-v1 / sarif', () => {
  afterEach(() => {
    for (const root of tempRoots.splice(0)) {
      fs.rmSync(root, { recursive: true, force: true });
    }
  });

  it('writes a schema-valid versioned JSON report', async () => {
    const cwd = copyFixture('layered-invalid');

    const output = await runCliAndCapture([
      'report',
      '--cwd',
      cwd,
      '--format',
      'json-v1',
    ]);
    const report = readJson(cwd, 'code-health-report.v1.json');

    expect(output).toContain(
      'created reports/code-health/code-health-report.v1.json',
    );
    expect(validate(report)).toBe(true);
    expect(report.schemaVersion).toBe('1.0.0');
    expect(JSON.stringify(report)).not.toContain(cwd);
  });

  it('writes SARIF 2.1.0 with fingerprints for every finding', async () => {
    const cwd = copyFixture('layered-invalid');

    await runCliAndCapture(['report', '--cwd', cwd, '--format', 'sarif']);
    const sarif = readJson(cwd, 'code-health.sarif') as {
      version: string;
      runs: Array<{
        tool: { driver: { name: string; rules: Array<{ id: string }> } };
        results: Array<{
          ruleId: string;
          level: string;
          partialFingerprints: Record<string, string>;
          locations: Array<{
            physicalLocation: { artifactLocation: { uri: string } };
          }>;
        }>;
      }>;
    };
    const [run] = sarif.runs;
    const ruleIds = new Set(run.tool.driver.rules.map((rule) => rule.id));

    expect(sarif.version).toBe('2.1.0');
    expect(run.tool.driver.name).toBe('code-health');
    expect(run.results.length).toBeGreaterThan(0);
    for (const result of run.results) {
      expect(ruleIds.has(result.ruleId)).toBe(true);
      expect(['note', 'warning', 'error']).toContain(result.level);
      expect(result.partialFingerprints['codeHealth/v1']).toMatch(
        /^[0-9a-f]{64}$/,
      );
      expect(
        result.locations[0].physicalLocation.artifactLocation.uri,
      ).not.toMatch(/^\//);
    }
    expect(run.results.map((result) => result.ruleId)).toContain('CH-ARCH-003');
  });

  it('leaves the legacy json format unchanged', async () => {
    const cwd = copyFixture('layered-invalid');

    await runCliAndCapture(['report', '--cwd', cwd, '--format', 'json']);
    const legacy = readJson(cwd, 'code-health-report.json');

    expect(legacy.schemaVersion).toBeUndefined();
    expect(legacy.project).toBeDefined();
    expect(legacy.files).toBeDefined();
  });

  it('still rejects unknown formats', async () => {
    const cwd = copyFixture('layered-invalid');

    await expect(
      runCliAndCapture(['report', '--cwd', cwd, '--format', 'xml']),
    ).rejects.toThrow('Unsupported report format: xml');
  });
});
