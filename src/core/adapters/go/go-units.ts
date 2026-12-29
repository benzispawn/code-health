import type { Node } from 'web-tree-sitter';
import type { UnitModel } from '../../../contracts/control-flow';
import { functionFlow } from './go-flow';
import { lineRange, receiverOf } from './go-nodes';

const UNIT_TYPES = new Set([
  'function_declaration',
  'method_declaration',
  'func_literal',
]);

/** Outermost functions, methods and literals; what is nested belongs to them. */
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

/**
 * A literal is named by the package-level variable it alone initialises; a
 * literal inside a function is part of that function, so it is never a unit.
 */
function nameOf(fn: Node): string {
  if (fn.type !== 'func_literal') {
    return fn.childForFieldName('name')?.text ?? '';
  }
  const list = fn.parent;
  const spec = list?.parent;
  const target = spec?.childForFieldName('name');
  const isOnlyValue =
    list?.type === 'expression_list' && list.namedChildren.length === 1;
  return spec?.type === 'var_spec' &&
    isOnlyValue &&
    target?.type === 'identifier'
    ? target.text
    : 'anonymous';
}

/** `name` for a function, `recv.name` for a method; none for anonymous. */
function selfCallsOf(fn: Node, name: string): string[] {
  if (fn.type === 'method_declaration') {
    const { name: receiver } = receiverOf(fn);
    return receiver ? [`${receiver}.${name}`] : [];
  }
  return name === 'anonymous' ? [] : [name];
}
