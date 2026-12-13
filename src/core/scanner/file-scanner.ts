import fs from 'node:fs';
import path from 'node:path';
import type { CodeHealthConfig } from '../../shared/types/config';
import { matchesPattern } from '../../shared/fs/glob';
import { relativePosix } from '../../shared/fs/path-utils';

export function findSourceFiles(
  cwd: string,
  config: CodeHealthConfig,
  domain?: string,
): string[] {
  const sourceRoot = path.resolve(cwd, config.project.sourceRoot);
  if (!fs.existsSync(sourceRoot)) {
    return [];
  }

  const files = walk(sourceRoot)
    .filter((filePath) => filePath.endsWith('.ts') || filePath.endsWith('.tsx'))
    .filter((filePath) => isIncluded(cwd, filePath, config))
    .filter((filePath) => {
      if (!domain) {
        return true;
      }
      const relative = relativePosix(cwd, filePath);
      return (
        relative.includes(`/${domain}/`) || relative.endsWith(`/${domain}.ts`)
      );
    })
    .sort();

  return files;
}

function walk(directory: string): string[] {
  const entries = fs.readdirSync(directory, { withFileTypes: true });
  const files: string[] = [];

  for (const entry of entries) {
    const fullPath = path.join(directory, entry.name);
    if (entry.isDirectory()) {
      if (
        entry.name === 'node_modules' ||
        entry.name === 'dist' ||
        entry.name === '.git'
      ) {
        continue;
      }
      files.push(...walk(fullPath));
    } else if (entry.isFile()) {
      files.push(fullPath);
    }
  }

  return files;
}

function isIncluded(
  cwd: string,
  filePath: string,
  config: CodeHealthConfig,
): boolean {
  const relative = relativePosix(cwd, filePath);
  const included = config.scan.include.some((pattern) =>
    matchesPattern(relative, pattern),
  );
  const excluded = config.scan.exclude.some((pattern) =>
    matchesPattern(relative, pattern),
  );
  return included && !excluded;
}
