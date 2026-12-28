import type {
  CaseOrDefaultClause,
  IfStatement,
  SwitchStatement,
  TryStatement,
} from 'ts-morph';
import { Node } from 'ts-morph';
import type {
  ControlFlowNode,
  IfNode,
  SwitchCase,
} from '../../../contracts/control-flow';

export type Visit = (node: Node | undefined) => ControlFlowNode[];

/** Maps a statement that the counting rules name; otherwise `undefined`. */
export function mapStatement(
  node: Node,
  visit: Visit,
): ControlFlowNode | undefined {
  if (Node.isIfStatement(node)) return mapIf(node, visit);
  if (Node.isSwitchStatement(node)) return mapSwitch(node, visit);
  if (Node.isTryStatement(node)) return mapTry(node, visit);
  if (isLabeledJump(node)) return { kind: 'labeled-jump' };
  return mapLoop(node, visit);
}

function mapIf(node: IfStatement, visit: Visit): IfNode {
  const elseStatement = node.getElseStatement();
  const mapped: IfNode = {
    kind: 'if',
    condition: visit(node.getExpression()),
    then: visit(node.getThenStatement()),
  };
  if (Node.isIfStatement(elseStatement)) {
    mapped.elseIf = mapIf(elseStatement, visit);
  } else if (elseStatement) {
    mapped.otherwise = visit(elseStatement);
  }
  return mapped;
}

function mapLoop(node: Node, visit: Visit): ControlFlowNode | undefined {
  if (Node.isForStatement(node)) {
    const header = [
      node.getInitializer(),
      node.getCondition(),
      node.getIncrementor(),
    ].flatMap(visit);
    return { kind: 'loop', header, body: visit(node.getStatement()) };
  }
  if (Node.isForInStatement(node) || Node.isForOfStatement(node)) {
    const header = [node.getInitializer(), node.getExpression()].flatMap(visit);
    return { kind: 'loop', header, body: visit(node.getStatement()) };
  }
  if (Node.isWhileStatement(node) || Node.isDoStatement(node)) {
    const header = visit(node.getExpression());
    return { kind: 'loop', header, body: visit(node.getStatement()) };
  }
  return undefined;
}

function mapSwitch(node: SwitchStatement, visit: Visit): ControlFlowNode {
  return {
    kind: 'switch',
    value: visit(node.getExpression()),
    cases: node.getClauses().map((clause) => mapClause(clause, visit)),
  };
}

function mapClause(clause: CaseOrDefaultClause, visit: Visit): SwitchCase {
  const isCase = Node.isCaseClause(clause);
  return {
    isDefault: !isCase,
    test: isCase ? visit(clause.getExpression()) : [],
    body: clause.getStatements().flatMap(visit),
  };
}

function mapTry(node: TryStatement, visit: Visit): ControlFlowNode {
  const handler = node.getCatchClause();
  const finalizer = node.getFinallyBlock();
  return {
    kind: 'try',
    block: visit(node.getTryBlock()),
    handlers: handler ? [visit(handler.getBlock())] : [],
    ...(finalizer && { finalizer: visit(finalizer) }),
  };
}

function isLabeledJump(node: Node): boolean {
  return (
    (Node.isBreakStatement(node) || Node.isContinueStatement(node)) &&
    node.getLabel() !== undefined
  );
}
