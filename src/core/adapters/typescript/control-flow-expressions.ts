import type { BinaryExpression, ConditionalExpression } from 'ts-morph';
import { Node, SyntaxKind } from 'ts-morph';
import type {
  ControlFlowNode,
  LogicalNode,
} from '../../../contracts/control-flow';
import type { Visit } from './control-flow-statements';
import { isWrapper } from './wrappers';

const LOGICAL = new Map<SyntaxKind, LogicalNode['operator']>([
  [SyntaxKind.AmpersandAmpersandToken, 'and'],
  [SyntaxKind.BarBarToken, 'or'],
  [SyntaxKind.QuestionQuestionToken, 'coalesce'],
]);

const LOGICAL_ASSIGNMENTS = new Set<SyntaxKind>([
  SyntaxKind.AmpersandAmpersandEqualsToken,
  SyntaxKind.BarBarEqualsToken,
  SyntaxKind.QuestionQuestionEqualsToken,
]);

/** Maps an expression that the counting rules name; otherwise `undefined`. */
export function mapExpression(
  node: Node,
  visit: Visit,
): ControlFlowNode | undefined {
  if (Node.isConditionalExpression(node)) return mapConditional(node, visit);
  if (Node.isBinaryExpression(node)) return mapBinary(node, visit);
  return undefined;
}

/**
 * Nodes of a whole expression (an operand or a returned value). A short-circuit
 * or conditional expression comes back as itself; anything else is wrapped, so
 * that what is inside it is not mistaken for the expression.
 */
export function mapWhole(node: Node, visit: Visit): ControlFlowNode[] {
  const inner = unwrap(node);
  const found = visit(inner);
  const [first] = found;
  if (isShortCircuit(inner) && first.kind === 'logical') {
    return [first];
  }
  if (Node.isConditionalExpression(inner)) {
    return found;
  }
  return found.length ? [{ kind: 'expression', children: found }] : [];
}

function isShortCircuit(node: Node): boolean {
  return (
    Node.isBinaryExpression(node) &&
    LOGICAL.has(node.getOperatorToken().getKind())
  );
}

/** Looks through parentheses and type-only wrappers; `!` is not one. */
function unwrap(node: Node): Node {
  let inner = node;
  while (isWrapper(inner)) {
    inner = inner.getExpression();
  }
  return inner;
}

function mapConditional(
  node: ConditionalExpression,
  visit: Visit,
): ControlFlowNode {
  return {
    kind: 'conditional',
    condition: visit(node.getCondition()),
    whenTrue: visit(node.getWhenTrue()),
    whenFalse: visit(node.getWhenFalse()),
  };
}

function mapBinary(
  node: BinaryExpression,
  visit: Visit,
): ControlFlowNode | undefined {
  const token = node.getOperatorToken().getKind();
  const operator = LOGICAL.get(token);
  if (operator) {
    return {
      kind: 'logical',
      operator,
      left: mapWhole(node.getLeft(), visit),
      right: mapWhole(node.getRight(), visit),
    };
  }
  if (!LOGICAL_ASSIGNMENTS.has(token)) {
    return undefined;
  }
  const children = [node.getLeft(), node.getRight()].flatMap(visit);
  return { kind: 'logical-assignment', children };
}
