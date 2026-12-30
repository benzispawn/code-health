import type {
  ConditionalNode,
  ControlFlowNode,
  IfNode,
  LoopNode,
} from '../../../contracts/control-flow';
import { childrenOf } from './control-flow-children';

/** Keeps NPath an exact integer. */
const capped = (value: number): number =>
  Math.min(value, Number.MAX_SAFE_INTEGER);

/** Statements in sequence multiply. */
export function pathsThrough(nodes: ControlFlowNode[]): number {
  return nodes.reduce((total, node) => capped(total * pathsOf(node)), 1);
}

function pathsOf(node: ControlFlowNode): number {
  switch (node.kind) {
    case 'if':
      return ifPaths(node);
    case 'loop':
      return loopPaths(node);
    case 'switch':
      return switchPaths(node);
    case 'try':
      return capped(
        node.handlers.reduce(
          (total, handler) => total + pathsThrough(handler),
          pathsThrough(node.block),
        ) * pathsThrough(node.finalizer ?? []),
      );
    case 'return':
      return withNested(returnPaths(node.value), node.value);
    case 'function':
      return pathsThrough(node.body);
    default:
      return nestedPaths(childrenOf(node));
  }
}

function loopPaths(node: LoopNode): number {
  const bools = booleans(node.header) + (node.extraDecisions ?? 0);
  return withNested(pathsThrough(node.body) + bools + 1, node.header);
}

function ifPaths(node: IfNode): number {
  let otherPaths = 1;
  if (node.elseIf) {
    otherPaths = ifPaths(node.elseIf);
  } else if (node.otherwise) {
    otherPaths = pathsThrough(node.otherwise);
  }
  return withNested(
    pathsThrough(node.then) + booleans(node.condition) + otherPaths,
    node.condition,
  );
}

function switchPaths(
  node: Extract<ControlFlowNode, { kind: 'switch' }>,
): number {
  const casePaths = node.cases.reduce(
    (total, item) => total + pathsThrough(item.body),
    0,
  );
  const covered = node.exhaustive || node.cases.some((item) => item.isDefault);
  const fallThrough = covered ? 0 : 1;
  return withNested(booleans(node.value) + casePaths + fallThrough, [
    ...node.value,
    ...node.cases.flatMap((item) => item.test),
  ]);
}

function returnPaths(value: ControlFlowNode[]): number {
  const [first] = value;
  return value.length === 1 && first.kind === 'conditional'
    ? conditionalPaths(first)
    : Math.max(1, booleans(value));
}

function conditionalPaths(node: ConditionalNode): number {
  return booleans(childrenOf(node)) + 2;
}

/** Functions inside an expression, such as callbacks, multiply in. */
function withNested(paths: number, expression: ControlFlowNode[]): number {
  return capped(paths * nestedPaths(expression));
}

function nestedPaths(nodes: ControlFlowNode[]): number {
  return nodes.reduce(
    (total, node) =>
      capped(
        total *
          (isUnitLike(node) ? pathsOf(node) : nestedPaths(childrenOf(node))),
      ),
    1,
  );
}

/** A function or a loop inside an expression has paths of its own. */
function isUnitLike(node: ControlFlowNode): boolean {
  return node.kind === 'function' || node.kind === 'loop';
}

/** `&&`, `||`, `??` and conditional expressions, outside nested functions. */
function booleans(nodes: ControlFlowNode[]): number {
  return nodes.reduce((total, node) => {
    if (isUnitLike(node)) {
      return total;
    }
    const own = node.kind === 'logical' || node.kind === 'conditional' ? 1 : 0;
    return total + own + booleans(childrenOf(node));
  }, 0);
}
