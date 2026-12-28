import type { Node } from 'web-tree-sitter';
import type {
  ControlFlowNode,
  IfNode,
  SwitchCase,
} from '../../../contracts/control-flow';

/** Control flow found in a node, itself included. */
export type Visit = (node: Node | null | undefined) => ControlFlowNode[];

/** Maps a statement that the counting rules name; otherwise `undefined`. */
export function mapStatement(
  node: Node,
  visit: Visit,
): ControlFlowNode | undefined {
  switch (node.type) {
    case 'if_statement':
      return mapIf(node, node.childrenForFieldName('alternative'), visit);
    case 'for_statement':
    case 'while_statement':
      return mapLoop(node, visit);
    case 'try_statement':
      return mapTry(node, visit);
    case 'match_statement':
      return mapMatch(node, visit);
    default:
      return undefined;
  }
}

/** `node` is an `if` or `elif`; `rest` are the clauses after it. */
function mapIf(node: Node, rest: Node[], visit: Visit): IfNode {
  const mapped: IfNode = {
    kind: 'if',
    condition: visit(node.childForFieldName('condition')),
    then: visit(node.childForFieldName('consequence')),
  };
  const [next, ...others] = rest;
  if (next?.type === 'elif_clause') {
    mapped.elseIf = mapIf(next, others, visit);
  } else if (next) {
    mapped.otherwise = visit(next.childForFieldName('body'));
  }
  return mapped;
}

/** An `else` clause is not a branch of its own, so it sits with the header. */
function mapLoop(node: Node, visit: Visit): ControlFlowNode {
  const header = ['condition', 'left', 'right'].map((field) =>
    node.childForFieldName(field),
  );
  const orElse = node
    .childForFieldName('alternative')
    ?.childForFieldName('body');
  return {
    kind: 'loop',
    header: [...header, orElse].flatMap(visit),
    body: visit(node.childForFieldName('body')),
  };
}

function mapTry(node: Node, visit: Visit): ControlFlowNode {
  const clauses = node.namedChildren;
  const finalizer = clauses.find((child) => child.type === 'finally_clause');
  const orElse = clauses.find((child) => child.type === 'else_clause');
  return {
    kind: 'try',
    block: [
      ...visit(node.childForFieldName('body')),
      ...ignoredByPaths(orElse, visit),
    ],
    handlers: clauses
      .filter((child) => child.type === 'except_clause')
      .map((handler) => visit(handler)),
    ...(finalizer && { finalizer: visit(finalizer) }),
  };
}

/** The `else` of a `try` counts decisions but adds no paths: it is wrapped. */
function ignoredByPaths(
  clause: Node | undefined,
  visit: Visit,
): ControlFlowNode[] {
  const children = visit(clause);
  return children.length ? [{ kind: 'expression', children }] : [];
}

function mapMatch(node: Node, visit: Visit): ControlFlowNode {
  const cases = node.childForFieldName('body')?.namedChildren ?? [];
  return {
    kind: 'switch',
    value: visit(node.childForFieldName('subject')),
    cases: cases
      .filter((clause) => clause.type === 'case_clause')
      .map((clause) => mapCase(clause, visit)),
  };
}

function mapCase(clause: Node, visit: Visit): SwitchCase {
  const pattern = clause.namedChildren.find((c) => c.type === 'case_pattern');
  const guard = clause.childForFieldName('guard');
  const isWildcard = pattern?.text === '_' && !guard;
  return {
    isDefault: isWildcard,
    test: visit(guard),
    body: visit(clause.childForFieldName('consequence')),
  };
}
