import type { Node } from 'web-tree-sitter';
import { tokensOf } from './python-tokens';

/** Lines with code: not blank, not a comment, not part of a docstring. */
export function countCodeLines(root: Node): number {
  const rows = new Set<number>();
  for (const token of tokensOf(root, () => false)) {
    for (
      let row = token.startPosition.row;
      row <= token.endPosition.row;
      row++
    ) {
      rows.add(row);
    }
  }
  return rows.size;
}
