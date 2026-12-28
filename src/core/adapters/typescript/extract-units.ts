import type { SourceFile } from 'ts-morph';
import { Node } from 'ts-morph';
import type {
  ControlFlowNode,
  UnitModel,
} from '../../../contracts/control-flow';
import type { Visit } from './control-flow-statements';
import {
  flowOf,
  functionFlow,
  isFunctionWithBody,
  type FunctionWithBody,
} from './extract-control-flow';
import { lineAt } from './line-at';
import { walk } from './walk';
import { isWrapper } from './wrappers';

/** Outermost function-like bodies; what is nested in them belongs to them. */
export function extractUnits(sourceFile: SourceFile): UnitModel[] {
  const units: UnitModel[] = [];
  walk(sourceFile, (node) => {
    if (!isFunctionWithBody(node)) {
      return true;
    }
    units.push(toUnit(sourceFile, node));
    return false;
  });
  return units;
}

function toUnit(sourceFile: SourceFile, node: FunctionWithBody): UnitModel {
  const owner = ownerOf(node);
  const name = nameOf(node, owner);
  return {
    name,
    lineStart: lineAt(sourceFile, (owner ?? node).getStart()),
    lineEnd: lineAt(sourceFile, node.getEnd()),
    body: [
      ...decoratorFlow(owner ?? node),
      ...functionFlow(node, selfCallsOf(node, owner, name)),
    ],
  };
}

/** Decorators belong to the unit they are written on. */
function decoratorFlow(node: Node): ControlFlowNode[] {
  const visit: Visit = (child) => (child ? flowOf(child, visit) : []);
  return Node.isDecoratable(node) ? node.getDecorators().flatMap(visit) : [];
}

/** The variable or property a lambda is assigned to. */
function ownerOf(node: FunctionWithBody) {
  if (!Node.isArrowFunction(node) && !Node.isFunctionExpression(node)) {
    return undefined;
  }
  let parent = node.getParentOrThrow();
  while (isWrapper(parent)) {
    parent = parent.getParentOrThrow();
  }
  return Node.isVariableDeclaration(parent) ||
    Node.isPropertyDeclaration(parent) ||
    Node.isPropertyAssignment(parent)
    ? parent
    : undefined;
}

function nameOf(node: FunctionWithBody, owner: ReturnType<typeof ownerOf>) {
  if (owner) {
    return owner.getName();
  }
  if (Node.isConstructorDeclaration(node)) {
    return 'constructor';
  }
  const named = Node.isArrowFunction(node) ? undefined : node.getName();
  return named ?? 'anonymous';
}

/**
 * The callees that mean the unit calls itself. Members are reached through
 * `this`; an arrow in an object literal has no way to name itself. A named
 * function expression is also known by its own name.
 */
function selfCallsOf(
  node: FunctionWithBody,
  owner: ReturnType<typeof ownerOf>,
  name: string,
): string[] {
  const ownName = Node.isFunctionExpression(node) ? node.getName() : undefined;
  const calls = ownName ? [ownName] : [];
  const isMember =
    Node.isMethodDeclaration(node) ||
    Node.isPropertyDeclaration(owner) ||
    (Node.isPropertyAssignment(owner) && Node.isFunctionExpression(node));
  if (isMember) {
    calls.push(`this.${name}`);
  } else if (
    Node.isFunctionDeclaration(node) ||
    Node.isVariableDeclaration(owner)
  ) {
    calls.push(name);
  }
  return calls;
}
