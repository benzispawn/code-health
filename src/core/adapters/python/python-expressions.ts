import type { Node } from 'web-tree-sitter';
import type { ControlFlowNode } from '../../../contracts/control-flow';
import type { Visit } from './python-statements';

const COMPREHENSIONS = new Set([
  'list_comprehension',
  'set_comprehension',
  'dictionary_comprehension',
  'generator_expression',
]);

/** Maps an expression that the counting rules name; otherwise `undefined`. */
export function mapExpression(
  node: Node,
  visit: Visit,
): ControlFlowNode | undefined {
  if (node.type === 'conditional_expression') {
    const [whenTrue, condition, whenFalse] = node.namedChildren;
    return {
      kind: 'conditional',
      condition: visit(condition),
      whenTrue: visit(whenTrue),
      whenFalse: visit(whenFalse),
    };
  }
  if (node.type === 'boolean_operator') {
    return {
      kind: 'logical',
      operator:
        node.childForFieldName('operator')?.text === 'or' ? 'or' : 'and',
      left: mapWhole(node.childForFieldName('left'), visit),
      right: mapWhole(node.childForFieldName('right'), visit),
    };
  }
  return COMPREHENSIONS.has(node.type)
    ? mapComprehension(node, visit)
    : undefined;
}

/**
 * Nodes of a whole expression (an operand or a returned value). A boolean or
 * conditional expression comes back as itself; anything else is wrapped, so
 * that what is inside it is not mistaken for the expression.
 */
export function mapWhole(
  node: Node | null | undefined,
  visit: Visit,
): ControlFlowNode[] {
  const inner = unwrap(node);
  const found = visit(inner);
  const [first] = found;
  if (inner?.type === 'boolean_operator' && first.kind === 'logical') {
    return [first];
  }
  if (inner?.type === 'conditional_expression') {
    return found;
  }
  return found.length ? [{ kind: 'expression', children: found }] : [];
}

/** Looks through parentheses; `not` is not one. */
function unwrap(node: Node | null | undefined): Node | null | undefined {
  let inner = node;
  while (inner?.type === 'parenthesized_expression' && inner.namedChildren[0]) {
    inner = inner.namedChildren[0];
  }
  return inner;
}

/** One loop; the clauses after the first `for` count as decisions. */
function mapComprehension(node: Node, visit: Visit): ControlFlowNode {
  const clauses = node.namedChildren.filter((child) =>
    ['for_in_clause', 'if_clause'].includes(child.type),
  );
  return {
    kind: 'loop',
    header: clauses.flatMap((clause) =>
      visit(
        clause.type === 'for_in_clause'
          ? clause.childForFieldName('right')
          : clause,
      ),
    ),
    body: visit(node.childForFieldName('body')),
    extraDecisions: clauses.length - 1,
  };
}
