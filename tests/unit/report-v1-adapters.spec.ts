import path from 'node:path';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { DEFAULT_CONFIG } from '../../src/config/default-config';
import { scanProject } from '../../src/core/scanner/project-scanner';

const ADAPTER = '../../src/core/adapters/typescript/typescript-adapter';

afterEach(() => {
  vi.doUnmock(ADAPTER);
  vi.resetModules();
});

describe('report v1 inputs.adapters', () => {
  it("takes the id and version from the TypeScript adapter's metadata", async () => {
    // Scan first, with the real modules; only the report builder sees the stub.
    const scanned = scanProject({
      cwd: path.resolve(process.cwd(), 'tests/fixtures/projects/mvp-metrics'),
      config: DEFAULT_CONFIG,
      includeGit: false,
    });
    vi.resetModules();
    vi.doMock(ADAPTER, () => ({
      typescriptAdapter: {
        id: 'stub.adapter',
        version: 'stub-9',
        extensions: ['.ts'],
      },
    }));
    const { buildReportV1 } =
      await import('../../src/core/reporting/report-v1/build-report-v1.js');

    expect(buildReportV1(scanned).inputs.adapters).toEqual([
      { id: 'stub.adapter', version: 'stub-9' },
    ]);
  });
});
