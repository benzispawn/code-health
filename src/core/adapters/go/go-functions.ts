import type { Node } from 'web-tree-sitter';
import type { FunctionModel } from '../../../contracts/file-model';
import { lineRange, parameterCount } from './go-nodes';

export const FUNCTION_TYPES = new Set([
  'function_declaration',
  'method_declaration',
]);

/** `func` and method declarations at the top level; literals are not listed. */
export function extractFunctions(root: Node): FunctionModel[] {
  return root.namedChildren
    .filter((node) => FUNCTION_TYPES.has(node.type))
    .map((fn) => ({
      name: fn.childForFieldName('name')?.text ?? '',
      ...lineRange(fn),
      decorators: [],
      parameterCount: parameterCount(fn),
      source: fn.text,
    }));
}
