import fs from 'node:fs';
import path from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { DEFAULT_CONFIG } from '../../src/config/default-config';
import { scanProject } from '../../src/core/scanner/project-scanner';
import { createSignalsProject } from './helpers/signals-project';

const goldenPath = path.resolve(
  process.cwd(),
  'tests/fixtures/golden/legacy-scan-report.json',
);
const tempDirs: string[] = [];

afterEach(() => {
  for (const dir of tempDirs.splice(0)) {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

interface StableReport {
  files: Array<{ metrics: Record<string, unknown> }>;
}

/** The full report without timestamps and the temp directory path. */
function stableReport(cwd: string): StableReport {
  const report = scanProject({
    cwd,
    config: DEFAULT_CONFIG,
    includeGit: false,
  });
  const copy = JSON.parse(JSON.stringify(report));
  delete copy.generatedAt;
  delete copy.scan.generatedAt;
  delete copy.scan.root;
  delete copy.project.root;
  return copy;
}

const metricKeys = (report: StableReport): string[][] =>
  report.files.map((file) => Object.keys(file.metrics));

describe('legacy scanProject report golden', () => {
  it('keeps the full report identical to the golden file', () => {
    const cwd = createSignalsProject();
    tempDirs.push(cwd);
    const actual = stableReport(cwd);
    expect(JSON.stringify(actual)).not.toContain(path.basename(cwd));
    if (process.env.UPDATE_GOLDEN === '1') {
      fs.writeFileSync(goldenPath, JSON.stringify(actual, null, 2) + '\n');
    }
    const expected = JSON.parse(
      fs.readFileSync(goldenPath, 'utf8'),
    ) as StableReport;
    expect(actual).toEqual(expected);
    // toEqual ignores key order, which the JSON report exposes.
    expect(metricKeys(actual)).toEqual(metricKeys(expected));
  });
});
