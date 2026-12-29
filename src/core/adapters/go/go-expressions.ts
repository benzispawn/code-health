import type { Node } from 'web-tree-sitter';
import type { ControlFlowNode } from '../../../contracts/control-flow';
import type { Visit } from './go-statements';

/** `&&` or `||` as a binary expression; otherwise `undefined`. */
function logicalOperator(
  node: Node | null | undefined,
): 'and' | 'or' | undefined {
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
      operator: logicalOperator(link) as 'and' | 'or',
      left,
      right: mapWhole(link.childForFieldName('right'), visit),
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
  if (logicalOperator(inner) && found[0]?.kind === 'logical') {
    return [found[0]];
  }
  return found.length ? [{ kind: 'expression', children: found }] : [];
}

/** Looks through parentheses and a one-value list; `!` is not looked through. */
function unwrap(node: Node | null | undefined): Node | null | undefined {
  let inner = node;
  while (
    inner &&
    ['parenthesized_expression', 'expression_list'].includes(inner.type) &&
    inner.namedChildren.length === 1
  ) {
    inner = inner.namedChildren[0];
  }
  return inner;
}
