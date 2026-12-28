import type { Node } from 'ts-morph';

/**
 * Visits `root` and what is below it, parents first and in source order.
 * `enter` says whether to go into the children of a node. The stack is its own:
 * long expressions nest too deeply for recursion.
 */
export function walk(root: Node, enter: (node: Node) => boolean): void {
  const pending = [root];
  for (let node = pending.pop(); node; node = pending.pop()) {
    if (enter(node)) {
      const children = node.forEachChildAsArray();
      for (let index = children.length - 1; index >= 0; index--) {
        pending.push(children[index]);
      }
    }
  }
}
