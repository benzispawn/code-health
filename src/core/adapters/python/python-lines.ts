import type { Node } from 'web-tree-sitter';
import { bodyOf, nodesOf } from './python-nodes';

const BODY_OWNERS = new Set(['function_definition', 'class_definition']);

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

/** A docstring is a string that is the first statement of a body. */
export function docstringOf(statements: Node[]): Node | undefined {
  const first = statements[0];
  return first?.type === 'expression_statement' &&
    first.namedChildren[0]?.type === 'string'
    ? first
    : undefined;
}

function docstringRowsOf(node: Node): number[] {
  const statements =
    node.type === 'module'
      ? node.namedChildren
      : BODY_OWNERS.has(node.type)
        ? bodyOf(node)
        : [];
  const doc = docstringOf(statements);
  if (!doc) {
    return [];
  }
  const rows: number[] = [];
  for (let row = doc.startPosition.row; row <= doc.endPosition.row; row++) {
    rows.push(row);
  }
  return rows;
}

/** Lines holding a comment or part of a docstring. */
export function countCommentLines(root: Node): number {
  const lines = new Set<number>();
  for (const node of nodesOf(root)) {
    if (node.type === 'comment') {
      lines.add(node.startPosition.row);
    }
    docstringRowsOf(node).forEach((row) => lines.add(row));
  }
  return lines.size;
}

/** Comments and `case` clauses are not statements, as `elif` and `except` are not. */
const NOT_STATEMENTS = new Set(['comment', 'case_clause']);

/** Simple and compound statements; a line may hold several. */
export function countLogicalLoc(root: Node): number {
  let count = 0;
  for (const node of nodesOf(root)) {
    if (node.type === 'module' || node.type === 'block') {
      count += node.namedChildren.filter(
        (child) => !NOT_STATEMENTS.has(child.type),
      ).length;
    }
  }
  return count;
}
