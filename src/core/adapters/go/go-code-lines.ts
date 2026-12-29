import type { Node } from 'web-tree-sitter';

/** Lines with code: not blank and not only comment. */
export function countCodeLines(root: Node): number {
  const rows = new Set<number>();
  const stack = [root];
  for (let node = stack.pop(); node; node = stack.pop()) {
    if (node.type === 'comment' || node.startIndex === node.endIndex) continue;
    if (node.childCount > 0) {
      stack.push(...node.children);
      continue;
    }
    for (let row = node.startPosition.row; row <= node.endPosition.row; row++) {
      rows.add(row);
    }
  }
  return rows.size;
}
