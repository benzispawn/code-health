import fs from 'node:fs';
import path from 'node:path';
import type { Node } from 'web-tree-sitter';
import type { ImportModel } from '../../../contracts/file-model';
import { relativePosix } from '../../../shared/fs/path-utils';
import { nodesOf } from './go-nodes';

interface Module {
  dir: string;
  path: string;
}

/** The nearest `go.mod` at or above the file's folder, up to the project root. */
function findModule(cwd: string, filePath: string): Module | undefined {
  let dir = path.dirname(filePath);
  while (dir.startsWith(cwd)) {
    const modFile = path.join(dir, 'go.mod');
    if (fs.existsSync(modFile)) {
      const match = /^module\s+["`]?([^\s"`]+)/m.exec(
        fs.readFileSync(modFile, 'utf8'),
      );
      return match ? { dir, path: match[1] } : undefined;
    }
    if (dir === cwd) break;
    dir = path.dirname(dir);
  }
  return undefined;
}

function packageFiles(
  cwd: string,
  module: Module,
  source: string,
  allFiles: string[],
): string[] {
  if (source !== module.path && !source.startsWith(`${module.path}/`)) {
    return [];
  }
  const dir = path.join(module.dir, source.slice(module.path.length));
  return allFiles
    .filter(
      (file) =>
        path.dirname(file) === dir &&
        file.endsWith('.go') &&
        !file.endsWith('_test.go'),
    )
    .map((file) => relativePosix(cwd, file))
    .sort();
}

function importPaths(root: Node): string[] {
  return [...nodesOf(root)]
    .filter((node) => node.type === 'import_spec')
    .map((spec) => spec.childForFieldName('path')?.text ?? '')
    .map((text) => text.slice(1, -1))
    .filter(Boolean);
}

/** Imports in source order; module-local ones point at the package's files. */
export function extractImports(
  cwd: string,
  filePath: string,
  root: Node,
  allFiles: string[],
): ImportModel[] {
  const module = findModule(cwd, filePath);
  return importPaths(root).flatMap((source) => {
    const files = module ? packageFiles(cwd, module, source, allFiles) : [];
    return (files.length > 0 ? files : [undefined]).map((resolvedPath) => ({
      source,
      resolvedPath,
      isRelative: false,
    }));
  });
}
