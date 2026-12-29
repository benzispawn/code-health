import type { Node } from 'web-tree-sitter';
import type {
  ControlFlowNode,
  IfNode,
  SwitchCase,
} from '../../../contracts/control-flow';

/** Control flow found in a node, itself included. */
export type Visit = (node: Node | null | undefined) => ControlFlowNode[];

const SWITCHES = new Set([
  'expression_switch_statement',
  'type_switch_statement',
  'select_statement',
]);

const CASES = new Set([
  'expression_case',
  'type_case',
  'communication_case',
  'default_case',
]);

/** Maps a statement that the counting rules name; otherwise `undefined`. */
export function mapStatement(
  node: Node,
  visit: Visit,
): ControlFlowNode | undefined {
  if (node.type === 'if_statement') {
    return mapIf(node, visit);
  }
  if (node.type === 'for_statement') {
    return mapLoop(node, visit);
  }
  if (SWITCHES.has(node.type)) {
    return mapSwitch(node, visit);
  }
  return isLabeledJump(node) ? { kind: 'labeled-jump' } : undefined;
}

/** `goto`, and `break` or `continue` with a label. */
function isLabeledJump(node: Node): boolean {
  if (node.type === 'goto_statement') {
    return true;
  }
  return (
    (node.type === 'break_statement' || node.type === 'continue_statement') &&
    node.namedChildren.some((child) => child.type === 'label_name')
  );
}

/**
 * The `initializer` runs before the condition; it is kept apart from it. An
 * `else if` chain is followed with a loop, so that a long one cannot overflow
 * the stack.
 */
function mapIf(node: Node, visit: Visit): IfNode {
  const chain: Node[] = [node];
  for (let next = alternativeOf(node); next?.type === 'if_statement'; ) {
    chain.push(next);
    next = alternativeOf(next);
  }
  const last = alternativeOf(chain[chain.length - 1]);
  let mapped: IfNode | undefined;
  for (const link of chain.reverse()) {
    mapped = mapIfClause(link, visit, mapped, last);
  }
  return mapped as IfNode;
}

function alternativeOf(node: Node): Node | null {
  return node.childForFieldName('alternative');
}

function mapIfClause(
  node: Node,
  visit: Visit,
  elseIf: IfNode | undefined,
  last: Node | null,
): IfNode {
  const init = visit(node.childForFieldName('initializer'));
  const mapped: IfNode = {
    kind: 'if',
    condition: [
      ...(init.length ? [{ kind: 'expression' as const, children: init }] : []),
      ...visit(node.childForFieldName('condition')),
    ],
    then: visit(node.childForFieldName('consequence')),
  };
  if (elseIf) {
    mapped.elseIf = elseIf;
  } else if (last) {
    mapped.otherwise = visit(last);
  }
  return mapped;
}

/** Everything in the `for` header: clauses, or a bare condition. */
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

function mapSwitch(node: Node, visit: Visit): ControlFlowNode {
  return {
    kind: 'switch',
    value: [
      ...visit(node.childForFieldName('initializer')),
      ...visit(node.childForFieldName('value')),
    ],
    cases: node.namedChildren
      .filter((child) => CASES.has(child.type))
      .map((clause) => mapCase(clause, visit)),
  };
}

function mapCase(clause: Node, visit: Visit): SwitchCase {
  const statements = clause.namedChildren.filter(
    (child) => child.type === 'statement_list',
  );
  return {
    isDefault: clause.type === 'default_case',
    test: [
      ...visit(clause.childForFieldName('value')),
      ...visit(clause.childForFieldName('communication')),
    ],
    body: statements.flatMap(visit),
  };
}
