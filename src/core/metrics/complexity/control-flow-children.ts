import type { ControlFlowNode, IfNode } from '../../../contracts/control-flow';

/** `nodes` and everything below them, without recursion. */
export function allNodes(nodes: ControlFlowNode[]): ControlFlowNode[] {
  const all = [...nodes];
  for (let index = 0; index < all.length; index++) {
    for (const child of childrenOf(all[index])) {
      all.push(child);
    }
  }
  return all;
}

/** Every node directly below `node`, in source order. */
export function childrenOf(node: ControlFlowNode): ControlFlowNode[] {
  switch (node.kind) {
    case 'if':
      return ifChildren(node);
    case 'loop':
      return [...node.header, ...node.body];
    case 'switch':
      return [
        ...node.value,
        ...node.cases.flatMap((item) => [...item.test, ...item.body]),
      ];
    case 'try':
      return [
        ...node.block,
        ...node.handlers.flat(),
        ...(node.finalizer ?? []),
      ];
    case 'conditional':
      return [...node.condition, ...node.whenTrue, ...node.whenFalse];
    case 'logical':
      return [...node.left, ...node.right];
    case 'return':
      return node.value;
    case 'function':
      return node.body;
    case 'logical-assignment':
    case 'expression':
      return node.children;
    case 'labeled-jump':
    case 'recursion':
      return [];
  }
}

function ifChildren(node: IfNode): ControlFlowNode[] {
  return [
    ...node.condition,
    ...node.then,
    ...(node.elseIf ? [node.elseIf] : []),
    ...(node.otherwise ?? []),
  ];
}
