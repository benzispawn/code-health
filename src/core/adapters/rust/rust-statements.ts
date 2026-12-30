import type { Node } from 'web-tree-sitter';
import type {
  ControlFlowNode,
  IfNode,
  SwitchCase,
} from '../../../contracts/control-flow';

/** Control flow found in a node, itself included. */
export type Visit = (node: Node | null | undefined) => ControlFlowNode[];

const LOOPS = new Set([
  'while_expression',
  'loop_expression',
  'for_expression',
]);

/** Maps a statement that the counting rules name; otherwise `undefined`. */
export function mapStatement(
  node: Node,
  visit: Visit,
): ControlFlowNode | undefined {
  if (node.type === 'if_expression') {
    return mapIf(node, visit);
  }
  if (node.type === 'let_declaration') {
    return mapLetElse(node, visit);
  }
  if (LOOPS.has(node.type)) {
    return mapLoop(node, visit);
  }
  if (node.type === 'match_expression') {
    return mapMatch(node, visit);
  }
  return isLabeledJump(node) ? { kind: 'labeled-jump' } : undefined;
}

/** `break` or `continue` with a label. */
function isLabeledJump(node: Node): boolean {
  return (
    (node.type === 'break_expression' || node.type === 'continue_expression') &&
    node.namedChildren.some((child) => child.type === 'label')
  );
}

/**
 * An `else if` chain is followed with a loop, so that a long one cannot
 * overflow the stack.
 */
function mapIf(node: Node, visit: Visit): IfNode {
  const chain: Node[] = [node];
  for (let next = elseIfOf(node); next; next = elseIfOf(next)) {
    chain.push(next);
  }
  const last = elseBlockOf(chain[chain.length - 1]);
  let mapped: IfNode | undefined;
  for (const link of chain.reverse()) {
    mapped = mapIfClause(link, visit, mapped, last);
  }
  return mapped as IfNode;
}

function elseClauseOf(node: Node): Node | undefined {
  return node.childForFieldName('alternative')?.namedChildren[0];
}

function elseIfOf(node: Node): Node | undefined {
  const next = elseClauseOf(node);
  return next?.type === 'if_expression' ? next : undefined;
}

function elseBlockOf(node: Node): Node | undefined {
  const next = elseClauseOf(node);
  return next?.type === 'if_expression' ? undefined : next;
}

function mapIfClause(
  node: Node,
  visit: Visit,
  elseIf: IfNode | undefined,
  last: Node | undefined,
): IfNode {
  const mapped: IfNode = {
    kind: 'if',
    condition: visit(node.childForFieldName('condition')),
    then: visit(node.childForFieldName('consequence')),
  };
  if (elseIf) {
    mapped.elseIf = elseIf;
  } else if (last) {
    mapped.otherwise = visit(last);
  }
  return mapped;
}

/**
 * `let PATTERN = value else { ... };` is an `if` whose block is the diverging
 * branch. It is the `then`, so that cognitive complexity charges the `if` once;
 * NPath is the same as with an `else`.
 */
function mapLetElse(node: Node, visit: Visit): ControlFlowNode | undefined {
  const otherwise = node.childForFieldName('alternative');
  if (!otherwise) {
    return undefined;
  }
  return {
    kind: 'if',
    condition: visit(node.childForFieldName('value')),
    then: visit(otherwise),
  };
}

/** Everything but the body: a condition, an iterated value, or nothing. */
function mapLoop(node: Node, visit: Visit): ControlFlowNode {
  const body = node.childForFieldName('body');
  return {
    kind: 'loop',
    header: node.namedChildren
      .filter((child) => child.id !== body?.id)
      .flatMap(visit),
    body: visit(body),
  };
}

/** A `match` is exhaustive, so it has no path for "no arm matched". */
function mapMatch(node: Node, visit: Visit): ControlFlowNode {
  const arms = node.childForFieldName('body')?.namedChildren ?? [];
  return {
    kind: 'switch',
    exhaustive: true,
    value: visit(node.childForFieldName('value')),
    cases: arms.filter((arm) => arm.type === 'match_arm').map(mapArm(visit)),
  };
}

const mapArm =
  (visit: Visit) =>
  (arm: Node): SwitchCase => {
    const pattern = arm.childForFieldName('pattern');
    return {
      isDefault: isWildcard(pattern),
      test: visit(pattern?.childForFieldName('condition')),
      body: visit(arm.childForFieldName('value')),
    };
  };

/** A bare `_`, with no guard. */
function isWildcard(pattern: Node | null): boolean {
  return pattern?.text === '_';
}
