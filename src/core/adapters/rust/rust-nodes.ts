import type { Node } from 'web-tree-sitter';

/** 1-based first and last line of a node. */
export function lineRange(node: Node): { lineStart: number; lineEnd: number } {
  return {
    lineStart: node.startPosition.row + 1,
    lineEnd: node.endPosition.row + 1,
  };
}

export function isComment(node: Node): boolean {
  return node.type === 'line_comment' || node.type === 'block_comment';
}

/**
 * The node and all named nodes below it, in source order, found with a stack
 * so that deep trees cannot overflow it.
 */
export function* nodesOf(root: Node): Generator<Node> {
  const stack = [root];
  for (let node = stack.pop(); node; node = stack.pop()) {
    yield node;
    stack.push(...[...node.namedChildren].reverse());
  }
}
