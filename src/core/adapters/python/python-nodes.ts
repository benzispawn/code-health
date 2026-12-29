import type { Node } from 'web-tree-sitter';

/** Unwraps `@decorator` definitions to the function or class inside. */
export function definitionOf(node: Node): Node {
  return node.childForFieldName('definition') ?? node;
}

export function decoratorNames(node: Node): string[] {
  return node.namedChildren
    .filter((child) => child.type === 'decorator')
    .map((decorator) => decorator.namedChildren[0])
    .filter((expression): expression is Node => Boolean(expression))
    .map(
      (expression) =>
        expression.childForFieldName('function')?.text ?? expression.text,
    );
}

/** 1-based first and last line of a node. */
export function lineRange(node: Node): { lineStart: number; lineEnd: number } {
  return {
    lineStart: node.startPosition.row + 1,
    lineEnd: node.endPosition.row + 1,
  };
}

/** Statements in the body of a function or class. */
export function bodyOf(node: Node): Node[] {
  return node.childForFieldName('body')?.namedChildren ?? [];
}

const SEPARATORS = new Set([
  'keyword_separator',
  'positional_separator',
  'comment',
]);

/** Parameter count, not counting `self`, `cls`, `*` or `/`. */
export function parameterCount(fn: Node): number {
  const params = (
    fn.childForFieldName('parameters')?.namedChildren ?? []
  ).filter((param) => !SEPARATORS.has(param.type));
  const first = params[0];
  const isReceiver =
    first?.type === 'identifier' && ['self', 'cls'].includes(first.text);
  return params.length - (isReceiver ? 1 : 0);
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
