import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import type { FileModel } from '../../../src/contracts/file-model';
import { typescriptAdapter } from '../../../src/core/adapters/typescript/typescript-adapter';

/** Parses one source text through the adapter, in a removed-afterwards temp dir. */
export function parseSource(
  source: string,
  extension: 'ts' | 'tsx' = 'ts',
): FileModel {
  const cwd = fs.mkdtempSync(path.join(os.tmpdir(), 'code-health-source-'));
  try {
    const file = path.join(cwd, `sample.${extension}`);
    fs.writeFileSync(file, source);
    return typescriptAdapter.load({ cwd, files: [file] }).parse(file);
  } finally {
    fs.rmSync(cwd, { recursive: true, force: true });
  }
}
