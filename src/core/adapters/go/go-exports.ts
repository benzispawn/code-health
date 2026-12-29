import type { Node } from 'web-tree-sitter';

const SPEC_TYPES = new Set([
  'type_spec',
  'type_alias',
  'const_spec',
  'var_spec',
]);

function isExported(name: string): boolean {
  return /^\p{Lu}/u.test(name);
}

function specsOf(declaration: Node): Node[] {
  return declaration.namedChildren.flatMap((child) =>
    child.type === 'var_spec_list' ? child.namedChildren : [child],
  );
}

function declaredNames(statement: Node): string[] {
  if (statement.type === 'function_declaration') {
    return [statement.childForFieldName('name')?.text ?? ''];
  }
  return specsOf(statement)
    .filter((spec) => SPEC_TYPES.has(spec.type))
    .flatMap((spec) => spec.childrenForFieldName('name'))
    .map((name) => name.text);
}

/** Top-level functions, types, constants and variables with a capital first letter. */
export function countPublicExports(root: Node): number {
  const names = root.namedChildren.flatMap(declaredNames).filter(isExported);
  return new Set(names).size;
}
