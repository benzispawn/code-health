import type { Node } from 'web-tree-sitter';
import { isComment, nodesOf } from './rust-nodes';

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

/** Last line of a node; a `//` comment's end includes its newline. */
function lastRow(node: Node): number {
  const { row, column } = node.endPosition;
  return column === 0 && row > node.startPosition.row ? row - 1 : row;
}

/** Lines holding a comment or part of one. */
export function countCommentLines(root: Node): number {
  const rows = new Set<number>();
  for (const node of nodesOf(root)) {
    if (!isComment(node)) continue;
    for (let row = node.startPosition.row; row <= lastRow(node); row++) {
      rows.add(row);
    }
  }
  return rows.size;
}

const CONTAINERS = new Set(['source_file', 'declaration_list', 'block']);
const NOT_STATEMENTS = new Set([
  'attribute_item',
  'inner_attribute_item',
  'empty_statement',
  'function_signature_item',
]);

function isStatement(node: Node): boolean {
  return !isComment(node) && !NOT_STATEMENTS.has(node.type);
}

/** Each statement and item once; clauses, arms and fields add nothing. */
export function countLogicalLoc(root: Node): number {
  let count = 0;
  for (const node of nodesOf(root)) {
    if (CONTAINERS.has(node.type)) {
      count += node.namedChildren.filter(isStatement).length;
    }
  }
  return count;
}
