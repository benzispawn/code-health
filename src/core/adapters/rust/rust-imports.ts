import fs from 'node:fs';
import path from 'node:path';
import type { Node } from 'web-tree-sitter';
import type { ImportModel } from '../../../contracts/file-model';
import { relativePosix } from '../../../shared/fs/path-utils';

const ROOT_FILES = new Set(['lib.rs', 'main.rs', 'mod.rs']);

function isInside(cwd: string, dir: string): boolean {
  const relative = path.relative(cwd, dir);
  return (
    relative !== '..' &&
    !relative.startsWith(`..${path.sep}`) &&
    !path.isAbsolute(relative)
  );
}

/** The folder of the nearest `Cargo.toml` at or above the file, up to the project root. */
function findCrateDir(cwd: string, filePath: string): string | undefined {
  let dir = path.dirname(filePath);
  while (isInside(cwd, dir)) {
    if (fs.existsSync(path.join(dir, 'Cargo.toml'))) return dir;
    if (dir === cwd) break;
    dir = path.dirname(dir);
  }
  return undefined;
}

/** Module path of a file below `src`, or undefined when it is not there. */
function modulePath(srcDir: string, filePath: string): string[] | undefined {
  if (!isInside(srcDir, filePath)) return undefined;
  const parts = path.relative(srcDir, filePath).split(path.sep);
  const file = parts.pop() ?? '';
  if (!file.endsWith('.rs')) return undefined;
  if (!ROOT_FILES.has(file)) parts.push(file.slice(0, -3));
  return parts;
}

/** Each path a `use` argument names, as segments; groups and aliases are expanded. */
function usePaths(argument: Node): string[][] {
  const found: string[][] = [];
  const stack: { node: Node; prefix: string[] }[] = [
    { node: argument, prefix: [] },
  ];
  for (let item = stack.pop(); item; item = stack.pop()) {
    const { node, prefix } = item;
    const path = node.childForFieldName('path');
    const list = node.childForFieldName('list');
    const head = path ? [...prefix, ...segmentsOf(path)] : prefix;
    if (node.type === 'scoped_use_list' && list) {
      stack.push(
        ...[...list.namedChildren]
          .reverse()
          .map((child) => ({ node: child, prefix: head })),
      );
    } else if (node.type === 'use_as_clause' && path) {
      found.push(head);
    } else if (node.type === 'use_wildcard') {
      found.push([
        ...prefix,
        ...(node.namedChildren[0] ? segmentsOf(node.namedChildren[0]) : []),
      ]);
    } else if (node.type === 'self' && prefix.length > 0) {
      found.push(prefix);
    } else if (node.type !== 'use_list') {
      found.push([...prefix, ...segmentsOf(node)]);
    }
  }
  return found;
}

function segmentsOf(node: Node): string[] {
  const out: string[] = [];
  const stack: Node[] = [node];
  for (let current = stack.pop(); current; current = stack.pop()) {
    if (current.type === 'scoped_identifier') {
      const name = current.childForFieldName('name');
      const head = current.childForFieldName('path');
      if (name) stack.push(name);
      if (head) stack.push(head);
    } else {
      out.push(current.text);
    }
  }
  return out;
}

function candidates(base: string, segments: string[]): string[] {
  const target = path.join(base, ...segments);
  return [`${target}.rs`, path.join(target, 'mod.rs')];
}

/** The longest prefix of the segments that is a file in the project. */
function resolveSegments(
  base: string,
  segments: string[],
  files: Set<string>,
): string | undefined {
  for (let length = segments.length; length > 0; length -= 1) {
    const hit = candidates(base, segments.slice(0, length)).find((c) =>
      files.has(c),
    );
    if (hit) return hit;
  }
  return undefined;
}

function absoluteSegments(
  segments: string[],
  own: string[] | undefined,
): string[] | undefined {
  const [first, ...rest] = segments;
  if (first === 'crate') return rest;
  if (first !== 'self' && first !== 'super') return undefined;
  if (!own) return undefined;
  const base = [...own];
  let tail = segments;
  while (tail[0] === 'self' || tail[0] === 'super') {
    if (tail[0] === 'super' && base.pop() === undefined) return undefined;
    tail = tail.slice(1);
  }
  return [...base, ...tail];
}

interface Context {
  cwd: string;
  srcDir?: string;
  own?: string[];
  files: Set<string>;
}

function toImport(ctx: Context, source: string, target?: string): ImportModel {
  return {
    source,
    resolvedPath: target && relativePosix(ctx.cwd, target),
    isRelative: false,
  };
}

function useImports(ctx: Context, declaration: Node): ImportModel[] {
  const argument = declaration.childForFieldName('argument');
  if (!argument) return [];
  const seen = new Set<string>();
  const imports: ImportModel[] = [];
  for (const segments of usePaths(argument)) {
    const absolute = ctx.srcDir
      ? absoluteSegments(segments, ctx.own)
      : undefined;
    const target =
      absolute && ctx.srcDir
        ? resolveSegments(ctx.srcDir, absolute, ctx.files)
        : undefined;
    const source = segments.join('::');
    const key = target ?? `?${source}`;
    if (seen.has(key)) continue;
    seen.add(key);
    imports.push(toImport(ctx, source, target));
  }
  return imports;
}

function modImports(ctx: Context, filePath: string, mod: Node): ImportModel[] {
  const name = mod.childForFieldName('name')?.text;
  if (!name || mod.childForFieldName('body')) return [];
  const stem = path.basename(filePath, '.rs');
  const dir = ROOT_FILES.has(path.basename(filePath))
    ? path.dirname(filePath)
    : path.join(path.dirname(filePath), stem);
  const target = candidates(dir, [name]).find((c) => ctx.files.has(c));
  return [toImport(ctx, name, target)];
}

/** Imports in source order; crate-local ones point at the file that holds the module. */
export function extractImports(
  cwd: string,
  filePath: string,
  root: Node,
  allFiles: string[],
): ImportModel[] {
  const crateDir = findCrateDir(cwd, filePath);
  const srcDir = crateDir && path.join(crateDir, 'src');
  const ctx: Context = {
    cwd,
    srcDir,
    own: srcDir ? modulePath(srcDir, filePath) : undefined,
    files: new Set(allFiles),
  };
  return root.namedChildren.flatMap((node) => {
    if (node.type === 'use_declaration') return useImports(ctx, node);
    if (node.type === 'mod_item') return modImports(ctx, filePath, node);
    return [];
  });
}
