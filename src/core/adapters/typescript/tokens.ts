import { Node } from 'ts-morph';

/**
 * The tokens of `node` in source order, without comments. Subtrees that `skip`
 * accepts contribute none.
 */
export function tokensOf(
  node: Node,
  skip: (child: Node) => boolean = () => false,
): Node[] {
  const tokens: Node[] = [];
  // A stack of its own: long expressions nest too deeply for recursion.
  const pending = [node];
  for (let next = pending.pop(); next; next = pending.pop()) {
    if (isComment(next) || skip(next)) {
      continue;
    }
    const children = next.getChildren();
    if (children.length === 0 && next.getWidth() > 0) {
      tokens.push(next);
    }
    for (let index = children.length - 1; index >= 0; index--) {
      pending.push(children[index]);
    }
  }
  return tokens;
}

/**
 * ts-morph lists comments among the children of statement lists. In JSX a
 * comment is written as an empty `{}`, which is part of it.
 */
function isComment(node: Node): boolean {
  if (Node.isJsxExpression(node)) {
    return node.getExpression() === undefined;
  }
  const kind = node.getKindName();
  return kind.startsWith('JSDoc') || kind.endsWith('CommentTrivia');
}
