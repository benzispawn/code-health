import type { Node } from 'web-tree-sitter';
import type { FunctionModel } from '../../../contracts/file-model';
import { lineRange } from './rust-nodes';

const PARAMETER_TYPES = new Set(['parameter', 'self_parameter']);

/** Number of parameters; `self` counts as one. */
function parameterCount(fn: Node): number {
  const list = fn.childForFieldName('parameters');
  return (list?.namedChildren ?? []).filter((p) => PARAMETER_TYPES.has(p.type))
    .length;
}

/**
 * Every `fn` with a body that is not inside another one, in source order,
 * found with a stack so that deep trees cannot overflow it.
 */
export function extractFunctions(root: Node): FunctionModel[] {
  const found: FunctionModel[] = [];
  const stack = [root];
  for (let node = stack.pop(); node; node = stack.pop()) {
    if (node.type === 'function_item') {
      found.push({
        name: node.childForFieldName('name')?.text ?? '',
        ...lineRange(node),
        decorators: [],
        parameterCount: parameterCount(node),
        source: node.text,
      });
      continue;
    }
    stack.push(...[...node.namedChildren].reverse());
  }
  return found;
}
