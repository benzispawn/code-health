import type { Node } from 'web-tree-sitter';
import { definitionOf } from './python-nodes';

/** Name bound by a module-level definition or assignment, if any. */
function boundName(statement: Node): string | undefined {
  const definition = definitionOf(statement);
  if (['function_definition', 'class_definition'].includes(definition.type)) {
    return definition.childForFieldName('name')?.text;
  }
  const assignment = statement.namedChildren[0];
  const left = assignment?.childForFieldName('left');
  return statement.type === 'expression_statement' &&
    assignment?.type === 'assignment' &&
    left?.type === 'identifier'
    ? left.text
    : undefined;
}

/** Strings in `__all__ = [...]` or `(...)`, when the module sets it. */
function declaredAll(root: Node): Set<string> | undefined {
  for (const statement of root.namedChildren) {
    const assignment = statement.namedChildren[0];
    const right = assignment?.childForFieldName('right');
    if (
      assignment?.type === 'assignment' &&
      assignment.childForFieldName('left')?.text === '__all__' &&
      (right?.type === 'list' || right?.type === 'tuple')
    ) {
      return new Set(
        right.namedChildren
          .filter((item) => item.type === 'string')
          .map((item) => item.text.replace(/^[rbuf]*['"]+|['"]+$/gi, '')),
      );
    }
  }
  return undefined;
}

/** `__all__` when set, otherwise the top-level names without a leading underscore. */
export function countPublicExports(root: Node): number {
  const declared = declaredAll(root);
  if (declared) return declared.size;
  const names = root.namedChildren
    .map(boundName)
    .filter((name): name is string => Boolean(name) && !name?.startsWith('_'));
  return new Set(names).size;
}
