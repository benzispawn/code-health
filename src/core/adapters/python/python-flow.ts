import type { Node } from 'web-tree-sitter';
import type { ControlFlowNode } from '../../../contracts/control-flow';
import { mapExpression, mapWhole } from './python-expressions';
import { mapStatement, type Visit } from './python-statements';

/** Control flow of a `def` or `lambda`: parameter defaults, then the body. */
export function functionFlow(
  fn: Node,
  selfCalls: string[] = [],
): ControlFlowNode[] {
  const visit: Visit = (child) =>
    child ? flowOf(child, visit, selfCalls) : [];
  const body = fn.childForFieldName('body');
  const parameters = visit(fn.childForFieldName('parameters'));
  if (fn.type === 'lambda') {
    return [...parameters, { kind: 'return', value: mapWhole(body, visit) }];
  }
  return [...parameters, ...visit(body)];
}

/** Control flow found in `node`, itself included. */
export function flowOf(
  node: Node,
  visit: Visit,
  selfCalls: string[] = [],
): ControlFlowNode[] {
  const found: ControlFlowNode[] = [];
  const stack = [node];
  while (stack.length) {
    const next = stack.pop() as Node;
    const own = ownFlow(next, visit, selfCalls);
    if (own) {
      found.push(own);
    } else {
      if (isSelfCall(next, selfCalls)) {
        found.push({ kind: 'recursion' });
      }
      stack.push(...[...next.namedChildren].reverse());
    }
  }
  return found;
}

function ownFlow(
  node: Node,
  visit: Visit,
  selfCalls: string[],
): ControlFlowNode | undefined {
  if (node.type === 'function_definition' || node.type === 'lambda') {
    return { kind: 'function', body: functionFlow(node, selfCalls) };
  }
  if (node.type === 'return_statement') {
    return { kind: 'return', value: mapWhole(node.namedChildren[0], visit) };
  }
  return mapStatement(node, visit) ?? mapExpression(node, visit);
}

/** `name`, `self.name` or `cls.name`. */
function isSelfCall(node: Node, selfCalls: string[]): boolean {
  if (node.type !== 'call') {
    return false;
  }
  const callee = node.childForFieldName('function');
  if (callee?.type === 'identifier') {
    return selfCalls.includes(callee.text);
  }
  const owner = callee?.childForFieldName('object')?.text;
  return (
    callee?.type === 'attribute' &&
    (owner === 'self' || owner === 'cls') &&
    selfCalls.includes(callee.text)
  );
}
