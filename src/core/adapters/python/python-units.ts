import type { Node } from 'web-tree-sitter';
import type {
  ControlFlowNode,
  UnitModel,
} from '../../../contracts/control-flow';
import { flowOf, functionFlow } from './python-flow';
import { lineRange } from './python-nodes';
import type { Visit } from './python-statements';

/** Outermost `def`s and lambdas; what is nested in them belongs to them. */
export function extractUnits(root: Node): UnitModel[] {
  const units: UnitModel[] = [];
  const stack = [root];
  while (stack.length) {
    const node = stack.pop() as Node;
    if (node.type === 'function_definition' || node.type === 'lambda') {
      units.push(toUnit(node));
    } else {
      stack.push(...[...node.namedChildren].reverse());
    }
  }
  return units;
}

function toUnit(fn: Node): UnitModel {
  const decorated = fn.parent?.type === 'decorated_definition' ? fn.parent : fn;
  const name = nameOf(fn);
  return {
    name,
    ...lineRange(decorated),
    body: [
      ...decoratorFlow(decorated, fn),
      ...functionFlow(fn, selfCallsOf(fn, name)),
    ],
  };
}

function decoratorFlow(decorated: Node, fn: Node): ControlFlowNode[] {
  const visit: Visit = (child) => (child ? flowOf(child, visit) : []);
  return decorated === fn
    ? []
    : decorated.namedChildren
        .filter((c) => c.type === 'decorator')
        .flatMap(visit);
}

/** A lambda is named by the variable it is assigned to. */
function nameOf(fn: Node): string {
  if (fn.type === 'function_definition') {
    return fn.childForFieldName('name')?.text ?? '';
  }
  const parent = fn.parent;
  const target = parent?.childForFieldName('left');
  const isAssigned =
    parent?.type === 'assignment' &&
    parent.childForFieldName('right')?.id === fn.id;
  return isAssigned && target?.type === 'identifier'
    ? target.text
    : 'anonymous';
}

function selfCallsOf(fn: Node, name: string): string[] {
  if (name === 'anonymous') {
    return [];
  }
  const inClass =
    fn.parent?.parent?.type === 'class_definition' ||
    fn.parent?.parent?.parent?.type === 'class_definition';
  return fn.type === 'function_definition' && inClass
    ? [`self.${name}`, `cls.${name}`]
    : [name];
}
