import type { Node } from 'web-tree-sitter';
import type { UnitModel } from '../../../contracts/control-flow';
import { functionFlow } from './rust-flow';
import { lineRange } from './rust-nodes';

const UNIT_TYPES = new Set(['function_item', 'closure_expression']);

/** Outermost `fn`s with a body and closures; what is nested belongs to them. */
export function extractUnits(root: Node): UnitModel[] {
  const units: UnitModel[] = [];
  const stack = [root];
  while (stack.length) {
    const node = stack.pop() as Node;
    if (UNIT_TYPES.has(node.type)) {
      units.push(toUnit(node));
    } else {
      stack.push(...[...node.namedChildren].reverse());
    }
  }
  return units;
}

function toUnit(fn: Node): UnitModel {
  const name = nameOf(fn);
  return {
    name,
    ...lineRange(fn),
    body: functionFlow(fn, selfCallsOf(fn, name)),
  };
}

/** A closure is named by the `static` or `const` it initialises. */
function nameOf(fn: Node): string {
  if (fn.type === 'function_item') {
    return fn.childForFieldName('name')?.text ?? '';
  }
  const owner = fn.parent;
  const isItem = owner?.type === 'static_item' || owner?.type === 'const_item';
  return (isItem && owner.childForFieldName('name')?.text) || 'anonymous';
}

/** `name`, `self.name` and `Self::name` for a `fn`; none for a closure. */
function selfCallsOf(fn: Node, name: string): string[] {
  return fn.type === 'function_item'
    ? [name, `self.${name}`, `Self::${name}`]
    : [];
}
