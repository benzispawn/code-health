import type { Node } from 'web-tree-sitter';
import type { ControlFlowNode } from '../../../contracts/control-flow';
import { mapExpression, mapWhole } from './go-expressions';
import { mapStatement, type Visit } from './go-statements';

/** Control flow of a `func` declaration or literal: its body. */
export function functionFlow(
  fn: Node,
  selfCalls: string[] = [],
): ControlFlowNode[] {
  const visit: Visit = (child) =>
    child ? flowOf(child, visit, selfCalls) : [];
  return visit(fn.childForFieldName('body'));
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
  if (node.type === 'func_literal') {
    return { kind: 'function', body: functionFlow(node, selfCalls) };
  }
  if (node.type === 'return_statement') {
    return { kind: 'return', value: mapWhole(node.namedChildren[0], visit) };
  }
  return mapStatement(node, visit) ?? mapExpression(node, visit);
}

/** A call whose callee is written exactly as one of `selfCalls`. */
function isSelfCall(node: Node, selfCalls: string[]): boolean {
  if (node.type !== 'call_expression') {
    return false;
  }
  const callee = node.childForFieldName('function');
  return !!callee && selfCalls.includes(callee.text);
}
