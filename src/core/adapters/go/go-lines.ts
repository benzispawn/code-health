import type { Node } from 'web-tree-sitter';
import { nodesOf } from './go-nodes';

function sourceLines(source: string): string[] {
  const lines = source.split(/\r?\n/);
  if (lines[lines.length - 1] === '') {
    lines.pop();
  }
  return lines;
}

export function countPhysicalLoc(source: string): number {
  return sourceLines(source).length;
}

export function countLoc(source: string): number {
  return sourceLines(source).filter((line) => line.trim().length > 0).length;
}

/** Lines holding a comment or part of one. */
export function countCommentLines(root: Node): number {
  const rows = new Set<number>();
  for (const node of nodesOf(root)) {
    if (node.type !== 'comment') continue;
    for (let row = node.startPosition.row; row <= node.endPosition.row; row++) {
      rows.add(row);
    }
  }
  return rows.size;
}

/** Each statement and top-level declaration once; clauses add nothing. */
export function countLogicalLoc(root: Node): number {
  let count = 0;
  for (const node of nodesOf(root)) {
    if (node.type === 'source_file' || node.type === 'statement_list') {
      count += node.namedChildren.filter((c) => c.type !== 'comment').length;
    }
  }
  return count;
}
