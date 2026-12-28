import type {
  ArrowFunction,
  CallExpression,
  ConstructorDeclaration,
  FunctionDeclaration,
  FunctionExpression,
  GetAccessorDeclaration,
  MethodDeclaration,
  SetAccessorDeclaration,
} from 'ts-morph';
import { Node, SyntaxKind } from 'ts-morph';
import type { ControlFlowNode } from '../../../contracts/control-flow';
import { mapExpression, mapWhole } from './control-flow-expressions';
import { mapStatement, type Visit } from './control-flow-statements';
import { walk } from './walk';

export type FunctionWithBody =
  | ArrowFunction
  | ConstructorDeclaration
  | FunctionDeclaration
  | FunctionExpression
  | GetAccessorDeclaration
  | MethodDeclaration
  | SetAccessorDeclaration;

/** A function, accessor or lambda that has a body; signatures do not. */
export function isFunctionWithBody(node: Node): node is FunctionWithBody {
  return (
    (Node.isArrowFunction(node) ||
      Node.isConstructorDeclaration(node) ||
      Node.isFunctionDeclaration(node) ||
      Node.isFunctionExpression(node) ||
      Node.isGetAccessorDeclaration(node) ||
      Node.isMethodDeclaration(node) ||
      Node.isSetAccessorDeclaration(node)) &&
    node.getBody() !== undefined
  );
}

/**
 * Control flow of a function: parameter defaults, then the body. `selfCalls`
 * are the callee texts of a direct recursive call, such as `walk` or
 * `this.walk`.
 */
export function functionFlow(
  node: FunctionWithBody,
  selfCalls: string[] = [],
): ControlFlowNode[] {
  const visit: Visit = (child) =>
    child ? flowOf(child, visit, selfCalls) : [];
  return [...node.getParameters().flatMap(visit), ...bodyFlow(node, visit)];
}

/** An expression-bodied arrow is `return e`. */
function bodyFlow(node: FunctionWithBody, visit: Visit): ControlFlowNode[] {
  const body = node.getBody();
  if (!body || Node.isBlock(body)) {
    return visit(body);
  }
  return [{ kind: 'return', value: mapWhole(body, visit) }];
}

/** Control flow found in `node`, itself included. */
export function flowOf(
  node: Node,
  visit: Visit,
  selfCalls: string[] = [],
): ControlFlowNode[] {
  const found: ControlFlowNode[] = [];
  walk(node, (next) => {
    const own = ownFlow(next, visit, selfCalls);
    if (own) {
      found.push(own);
    } else if (isSelfCall(next, selfCalls)) {
      found.push({ kind: 'recursion' });
    }
    return !own;
  });
  return found;
}

/** The node that stands for `node`, when the counting rules name it. */
function ownFlow(
  node: Node,
  visit: Visit,
  selfCalls: string[],
): ControlFlowNode | undefined {
  if (isFunctionWithBody(node)) {
    return { kind: 'function', body: functionFlow(node, selfCalls) };
  }
  if (Node.isReturnStatement(node)) {
    const value = node.getExpression();
    return { kind: 'return', value: value ? mapWhole(value, visit) : [] };
  }
  return mapStatement(node, visit) ?? mapExpression(node, visit);
}

function isSelfCall(node: Node, selfCalls: string[]): boolean {
  if (!Node.isCallExpression(node)) {
    return false;
  }
  const callee = calleeOf(node);
  return callee !== undefined && selfCalls.includes(callee);
}

/** `name` or `this.name`; other callees cannot be a direct recursion. */
function calleeOf(node: CallExpression): string | undefined {
  const callee = node.getExpression();
  if (Node.isIdentifier(callee)) {
    return callee.getText();
  }
  const onThis =
    Node.isPropertyAccessExpression(callee) &&
    callee.getExpression().getKind() === SyntaxKind.ThisKeyword;
  return onThis ? `this.${callee.getName()}` : undefined;
}
