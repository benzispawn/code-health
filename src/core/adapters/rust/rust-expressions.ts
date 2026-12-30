import type { Node } from 'web-tree-sitter';
import type { ControlFlowNode } from '../../../contracts/control-flow';
import type { Visit } from './rust-statements';

type Operator = 'and' | 'or';

/** `&&` or `||` as a binary expression; otherwise `undefined`. */
function logicalOperator(node: Node | null | undefined): Operator | undefined {
  if (node?.type !== 'binary_expression') {
    return undefined;
  }
  const operator = node.childForFieldName('operator')?.text;
  if (operator === '&&') return 'and';
  return operator === '||' ? 'or' : undefined;
}

/**
 * Maps an expression that the counting rules name; otherwise `undefined`. A
 * chain of `&&` and `||` is followed down its left side with a loop and built
 * from the bottom, so that a long one cannot overflow the stack.
 */
export function mapExpression(
  node: Node,
  visit: Visit,
): ControlFlowNode | undefined {
  if (node.type === 'let_chain') {
    return mapLetChain(node, visit);
  }
  if (!logicalOperator(node)) {
    return undefined;
  }
  const spine: Node[] = [node];
  for (
    let left = unwrap(node.childForFieldName('left'));
    logicalOperator(left);
    left = unwrap(left?.childForFieldName('left'))
  ) {
    spine.push(left as Node);
  }
  const bottom = spine[spine.length - 1];
  let left = mapWhole(bottom.childForFieldName('left'), visit);
  let mapped: ControlFlowNode | undefined;
  for (const link of spine.reverse()) {
    mapped = {
      kind: 'logical',
      operator: logicalOperator(link) as Operator,
      left,
      right: mapWhole(link.childForFieldName('right'), visit),
    };
    left = [mapped];
  }
  return mapped;
}

/** `if let A = x && b && let C = y`: each operand is joined by `&&`. */
function mapLetChain(node: Node, visit: Visit): ControlFlowNode | undefined {
  const [first, ...rest] = node.namedChildren;
  let left = mapWhole(first, visit);
  let mapped: ControlFlowNode | undefined;
  for (const operand of rest) {
    mapped = {
      kind: 'logical',
      operator: 'and',
      left,
      right: mapWhole(operand, visit),
    };
    left = [mapped];
  }
  return mapped;
}

/**
 * Nodes of a whole expression (an operand or a returned value). A `&&` or
 * `||` comes back as itself; anything else is wrapped, so that what is inside
 * it is not mistaken for the expression.
 */
export function mapWhole(
  node: Node | null | undefined,
  visit: Visit,
): ControlFlowNode[] {
  const inner = unwrap(node);
  const found = visit(inner);
  const isLogical = logicalOperator(inner) || inner?.type === 'let_chain';
  if (isLogical && found[0]?.kind === 'logical') {
    return [found[0]];
  }
  return found.length ? [{ kind: 'expression', children: found }] : [];
}

/** Looks through parentheses; `!` is not looked through. */
function unwrap(node: Node | null | undefined): Node | null | undefined {
  let inner = node;
  while (
    inner?.type === 'parenthesized_expression' &&
    inner.namedChildren.length === 1
  ) {
    inner = inner.namedChildren[0];
  }
  return inner;
}
