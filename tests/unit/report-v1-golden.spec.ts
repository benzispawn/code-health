import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { DEFAULT_CONFIG } from '../../src/config/default-config';
import { canonicalJson } from '../../src/contracts/canonical';
import { buildReportV1 } from '../../src/core/reporting/report-v1/build-report-v1';
import { scanProject } from '../../src/core/scanner/project-scanner';

const root = process.cwd();
const goldenDir = path.resolve(root, 'tests/fixtures/golden');

function actualFor(name: string): string {
  const scanned = scanProject({
    cwd: path.resolve(root, 'tests/fixtures/projects', name),
    config: DEFAULT_CONFIG,
    includeGit: false,
  });
  const v1 = buildReportV1(scanned);
  return canonicalJson({ metrics: v1.metrics, summary: v1.summary }) + '\n';
}

describe('report v1 golden values (no metric value may change)', () => {
  it.each(['mvp-metrics', 'layered-invalid'])(
    'keeps metrics and summary of %s identical to the golden file',
    (name) => {
      const goldenPath = path.join(goldenDir, `${name}.metrics.json`);
      const actual = actualFor(name);
      if (process.env.UPDATE_GOLDEN === '1') {
        fs.mkdirSync(goldenDir, { recursive: true });
        fs.writeFileSync(goldenPath, actual);
      }
      const expected = fs.readFileSync(goldenPath, 'utf8');
      expect(
        actual,
        `Metric output of ${name} differs from ${goldenPath}. Metric values must not change in the registry refactor. Regenerate ONLY if the change is intended: UPDATE_GOLDEN=1 npx vitest run tests/unit/report-v1-golden.spec.ts`,
      ).toBe(expected);
    },
  );
});
