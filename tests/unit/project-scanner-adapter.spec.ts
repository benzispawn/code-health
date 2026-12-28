import path from 'node:path';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { DEFAULT_CONFIG } from '../../src/config/default-config';
import { createTsMorphProject } from '../../src/core/adapters/typescript/ts-morph-project';
import { typescriptAdapter } from '../../src/core/adapters/typescript/typescript-adapter';
import { scanProject } from '../../src/core/scanner/project-scanner';
import { relativePosix } from '../../src/shared/fs/path-utils';

afterEach(() => {
  vi.restoreAllMocks();
});

describe('scanProject and the TypeScript adapter', () => {
  it('builds report files from the models typescriptAdapter.load parses', () => {
    const load = vi
      .spyOn(typescriptAdapter, 'load')
      .mockImplementation(({ cwd, files }) => ({
        project: createTsMorphProject(cwd, files),
        parse: (filePath) => ({
          path: relativePosix(cwd, filePath),
          language: 'typescript',
          functions: [],
          classes: [],
          imports: [],
          units: [],
          halstead: {
            distinctOperators: 0,
            distinctOperands: 0,
            totalOperators: 0,
            totalOperands: 0,
          },
          codeLines: 0,
          loc: 4242,
          physicalLoc: 4242,
          logicalLoc: 7,
          commentLines: 0,
          publicExportCount: 99,
        }),
      }));
    const cwd = path.resolve(
      process.cwd(),
      'tests/fixtures/projects/mvp-metrics',
    );

    const report = scanProject({
      cwd,
      config: DEFAULT_CONFIG,
      includeGit: false,
    });

    expect(load).toHaveBeenCalledOnce();
    expect(report.files.length).toBeGreaterThan(0);
    for (const file of report.files) {
      expect(file.loc).toBe(4242);
      expect(file.metrics.publicExportCount).toBe(99);
    }
  });
});
