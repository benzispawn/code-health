import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { DEFAULT_CONFIG } from '../../src/config/default-config';
import { scanFileWithTsMorph } from '../../src/core/scanner/ts-morph-file-scanner';
import {
  createTsMorphProject,
  getRequiredSourceFile,
} from '../../src/core/scanner/ts-morph-project';

let cwd: string;
let filePath: string;

beforeEach(() => {
  cwd = fs.mkdtempSync(path.join(os.tmpdir(), 'code-health-file-scan-'));
  filePath = path.join(cwd, 'src/billing/rate.service.ts');
  fs.mkdirSync(path.dirname(filePath), { recursive: true });
  fs.writeFileSync(
    filePath,
    'export function rate(pro: boolean): number {\n  return pro ? 2 : 1;\n}\n',
  );
});

afterEach(() => {
  fs.rmSync(cwd, { recursive: true, force: true });
});

describe('scanFileWithTsMorph', () => {
  it('returns the analysis of the parsed file', () => {
    const project = createTsMorphProject(cwd, [filePath]);

    expect(
      scanFileWithTsMorph(cwd, filePath, [filePath], DEFAULT_CONFIG, project),
    ).toMatchObject({
      path: 'src/billing/rate.service.ts',
      domain: 'billing',
      layer: 'service',
      loc: 3,
      functions: [{ name: 'rate', cyclomaticComplexity: 2 }],
      metrics: { cyclomaticComplexity: 2, publicExportCount: 1 },
    });
  });
});

describe('getRequiredSourceFile', () => {
  it('throws for a path the project did not load', () => {
    const project = createTsMorphProject(cwd, [filePath]);
    const unknownPath = path.join(cwd, 'src/unknown.ts');

    expect(() => getRequiredSourceFile(project, unknownPath)).toThrow(
      `Unable to load source file: ${unknownPath}`,
    );
  });
});
