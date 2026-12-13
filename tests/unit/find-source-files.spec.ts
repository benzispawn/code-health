import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { DEFAULT_CONFIG } from '../../src/config/default-config';
import { findSourceFiles } from '../../src/core/scanner/file-scanner';
import type { CodeHealthConfig } from '../../src/shared/types/config';

const roots: string[] = [];

function project(files: string[]): string {
  const cwd = fs.mkdtempSync(path.join(os.tmpdir(), 'code-health-find-'));
  roots.push(cwd);
  for (const file of files) {
    fs.mkdirSync(path.dirname(path.join(cwd, file)), { recursive: true });
    fs.writeFileSync(path.join(cwd, file), '');
  }
  return cwd;
}

function relative(cwd: string, found: string[]): string[] {
  return found.map((file) =>
    path.relative(cwd, file).split(path.sep).join('/'),
  );
}

function withInclude(include: string[]): CodeHealthConfig {
  return { ...DEFAULT_CONFIG, scan: { ...DEFAULT_CONFIG.scan, include } };
}

describe('findSourceFiles', () => {
  afterEach(() => {
    for (const root of roots.splice(0)) {
      fs.rmSync(root, { recursive: true, force: true });
    }
  });

  it('returns nothing when the source root does not exist', () => {
    const cwd = project(['README.md']);

    expect(findSourceFiles(cwd, DEFAULT_CONFIG)).toEqual([]);
  });

  it('returns included files sorted, skipping excluded ones', () => {
    const cwd = project([
      'src/b.ts',
      'src/a.ts',
      'src/a.spec.ts',
      'src/a.module.ts',
      'src/notes.md',
    ]);

    expect(relative(cwd, findSourceFiles(cwd, DEFAULT_CONFIG))).toEqual([
      'src/a.ts',
      'src/b.ts',
    ]);
  });

  it('accepts .tsx files and rejects other extensions', () => {
    const cwd = project(['src/view.tsx', 'src/code.ts', 'src/script.js']);

    expect(
      relative(cwd, findSourceFiles(cwd, withInclude(['src/**']))),
    ).toEqual(['src/code.ts', 'src/view.tsx']);
  });

  it('does not descend into node_modules, dist or .git', () => {
    const cwd = project([
      'src/a.ts',
      'src/node_modules/dep/index.ts',
      'src/dist/out.ts',
      'src/.git/hook.ts',
    ]);

    expect(relative(cwd, findSourceFiles(cwd, DEFAULT_CONFIG))).toEqual([
      'src/a.ts',
    ]);
  });

  it('filters by domain directory or domain file name only', () => {
    const cwd = project([
      'src/billing/plan.ts',
      'src/billing.ts',
      'src/xbilling.ts',
      'src/users/user.ts',
      'src/billing-extra/other.ts',
    ]);

    expect(
      relative(cwd, findSourceFiles(cwd, DEFAULT_CONFIG, 'billing')),
    ).toEqual(['src/billing.ts', 'src/billing/plan.ts']);
  });
});
