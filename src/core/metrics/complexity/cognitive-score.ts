import type {
  ControlFlowNode,
  IfNode,
  LogicalNode,
} from '../../../contracts/control-flow';
import { childrenOf } from './control-flow-children';

/** Cognitive increments of `nodes` found `nesting` levels deep. */
export function cognitiveScore(
  nodes: ControlFlowNode[],
  nesting: number,
): number {
  return nodes.reduce((total, node) => total + scoreNode(node, nesting), 0);
}

/** 1 plus the current nesting; `inner` parts are one level deeper. */
function structure(
  nesting: number,
  outer: ControlFlowNode[],
  inner: ControlFlowNode[],
): number {
  return (
    1 +
    nesting +
    cognitiveScore(outer, nesting) +
    cognitiveScore(inner, nesting + 1)
  );
}

function scoreNode(node: ControlFlowNode, nesting: number): number {
  switch (node.kind) {
    case 'if':
      return (
        structure(nesting, node.condition, node.then) + scoreElse(node, nesting)
      );
    case 'conditional':
      return structure(nesting, node.condition, [
        ...node.whenTrue,
        ...node.whenFalse,
      ]);
    case 'loop':
      return structure(nesting, node.header, node.body);
    case 'switch':
      return structure(
        nesting,
        node.value,
        node.cases.flatMap((item) => [...item.test, ...item.body]),
      );
    case 'try':
      return (
        cognitiveScore([...node.block, ...(node.finalizer ?? [])], nesting) +
        node.handlers.reduce(
          (total, handler) => total + structure(nesting, [], handler),
          0,
        )
      );
    case 'logical':
      return scoreLogical(node, nesting);
    case 'function':
      return cognitiveScore(node.body, nesting + 1);
    case 'labeled-jump':
      return 1;
    default:
      return cognitiveScore(childrenOf(node), nesting);
  }
}

/** `else if` and `else` add 1 whatever the nesting. */
function scoreElse(node: IfNode, nesting: number): number {
  if (node.elseIf) {
    return (
      1 +
      cognitiveScore(node.elseIf.condition, nesting) +
      cognitiveScore(node.elseIf.then, nesting + 1) +
      scoreElse(node.elseIf, nesting)
    );
  }
  return node.otherwise ? 1 + cognitiveScore(node.otherwise, nesting + 1) : 0;
}

/** 1 for each run of the same operator, read left to right; `??` is free. */
function scoreLogical(node: LogicalNode, nesting: number): number {
  if (node.operator === 'coalesce') {
    return cognitiveScore(childrenOf(node), nesting);
  }
  const operators: string[] = [];
  const operands: ControlFlowNode[] = [];
  collectRun(node, operators, operands);
  const runs = operators.filter(
    (operator, index) => operator !== operators[index - 1],
  ).length;
  return runs + cognitiveScore(operands, nesting);
}

function collectRun(
  node: LogicalNode,
  operators: string[],
  operands: ControlFlowNode[],
): void {
  const visit = (side: ControlFlowNode[]): void => {
    const [first] = side;
    if (side.length === 1 && continuesRun(first)) {
      collectRun(first, operators, operands);
    } else {
      operands.push(...side);
    }
  };
  visit(node.left);
  operators.push(node.operator);
  visit(node.right);
}

function continuesRun(node: ControlFlowNode): node is LogicalNode {
  return node.kind === 'logical' && node.operator !== 'coalesce';
}
