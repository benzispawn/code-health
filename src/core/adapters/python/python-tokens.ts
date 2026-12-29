import type { Node } from 'web-tree-sitter';
import { docstringOf } from './python-lines';

const BODY_OWNERS = new Set(['function_definition', 'class_definition']);

/** A string is one token, whatever it holds. */
function isToken(node: Node): boolean {
  return (
    node.type === 'string' || (node.childCount === 0 && node.type !== 'module')
  );
}

/** Children to visit; the docstring of a module, class or function is left out. */
function childrenOf(node: Node): Node[] {
  const isBody =
    node.type === 'module' ||
    (node.type === 'block' && BODY_OWNERS.has(node.parent?.type ?? ''));
  const children = node.children;
  const doc = isBody ? docstringOf(node.namedChildren) : undefined;
  return doc ? children.filter((child) => child.id !== doc.id) : children;
}

/**
 * The leaf tokens of a tree, in source order, found with an explicit stack so
 * that deep expressions cannot overflow it. Comments are never tokens;
 * `skip` leaves out whole subtrees.
 */
export function* tokensOf(
  root: Node,
  skip: (node: Node) => boolean,
): Generator<Node> {
  const stack: Node[] = [root];
  for (let node = stack.pop(); node; node = stack.pop()) {
    if (node.type === 'comment' || skip(node)) {
      continue;
    }
    if (isToken(node)) {
      yield node;
    } else {
      stack.push(...childrenOf(node).reverse());
    }
  }
}
