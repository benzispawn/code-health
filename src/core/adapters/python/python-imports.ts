import path from 'node:path';
import type { Node } from 'web-tree-sitter';
import type { ImportModel } from '../../../contracts/file-model';
import { relativePosix } from '../../../shared/fs/path-utils';

interface Resolver {
  cwd: string;
  filePath: string;
  allFiles: Set<string>;
}

/** The module file or package `__init__.py` at `base`, relative to the project. */
function findModule(
  { cwd, allFiles }: Resolver,
  base: string,
): string | undefined {
  const found = [`${base}.py`, path.join(base, '__init__.py')].find((file) =>
    allFiles.has(file),
  );
  return found && relativePosix(cwd, found);
}

/** Directories an absolute import may start from: the file's folder and up to the project root. */
function importRoots({ cwd, filePath }: Resolver): string[] {
  const roots: string[] = [];
  let dir = path.dirname(filePath);
  while (dir.startsWith(cwd)) {
    roots.push(dir);
    if (dir === cwd) break;
    dir = path.dirname(dir);
  }
  return roots;
}

function resolveAbsolute(
  resolver: Resolver,
  dotted: string,
): string | undefined {
  const parts = dotted.split('.');
  for (const root of importRoots(resolver)) {
    const found = findModule(resolver, path.join(root, ...parts));
    if (found) return found;
  }
  return undefined;
}

/** The dotted name of an imported item, without any `as` alias. */
function dottedNameOf(item: Node): string {
  return item.type === 'aliased_import'
    ? (item.childForFieldName('name')?.text ?? '')
    : item.text;
}

function absoluteEntry(resolver: Resolver, name: Node): ImportModel {
  const dotted = dottedNameOf(name);
  return {
    source: dotted,
    resolvedPath: resolveAbsolute(resolver, dotted),
    isRelative: false,
  };
}

/** `from <dots><module> import ...`; with no module, each imported name is tried as a file. */
function relativeEntries(
  resolver: Resolver,
  source: string,
  names: string[],
): ImportModel[] {
  const dots = source.length - source.replace(/^\.+/, '').length;
  const rest = source.slice(dots);
  const dir = path.resolve(
    path.dirname(resolver.filePath),
    ...Array<string>(dots - 1).fill('..'),
  );
  const targets = rest
    ? [findModule(resolver, path.join(dir, ...rest.split('.')))]
    : names.map((name) => findModule(resolver, path.join(dir, name)));
  const resolved = [...new Set(targets.filter(Boolean))];
  const init = findModule(resolver, path.join(dir, '__init__'));
  const paths = resolved.length > 0 || rest ? resolved : [init];
  return (paths.length > 0 ? paths : [undefined]).map((resolvedPath) => ({
    source,
    resolvedPath,
    isRelative: true,
  }));
}

function fromEntries(resolver: Resolver, statement: Node): ImportModel[] {
  const module = statement.childForFieldName('module_name');
  if (!module) return [];
  if (module.type === 'relative_import') {
    const names = statement.namedChildren
      .filter(
        (child) =>
          child.id !== module.id &&
          ['dotted_name', 'aliased_import'].includes(child.type),
      )
      .map(dottedNameOf);
    return relativeEntries(resolver, module.text, names);
  }
  return [absoluteEntry(resolver, module)];
}

function importEntries(resolver: Resolver, statement: Node): ImportModel[] {
  if (statement.type === 'import_statement') {
    return statement.namedChildren.map((name) => absoluteEntry(resolver, name));
  }
  return statement.type === 'import_from_statement'
    ? fromEntries(resolver, statement)
    : [];
}

/** Imports in source order, resolved against the project's files. */
export function extractImports(
  cwd: string,
  filePath: string,
  root: Node,
  allFiles: string[],
): ImportModel[] {
  const resolver = { cwd, filePath, allFiles: new Set(allFiles) };
  return root.namedChildren.flatMap((statement) =>
    importEntries(resolver, statement),
  );
}
