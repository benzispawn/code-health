import type { Node } from 'web-tree-sitter';

/** 1-based first and last line of a node. */
export function lineRange(node: Node): { lineStart: number; lineEnd: number } {
  return {
    lineStart: node.startPosition.row + 1,
    lineEnd: node.endPosition.row + 1,
  };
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

/** Number of parameters; `a, b int` is two, an unnamed `int` is one. */
export function parameterCount(fn: Node): number {
  const list = fn.childForFieldName('parameters');
  return (list?.namedChildren ?? [])
    .filter((param) => param.type.includes('parameter_declaration'))
    .reduce(
      (sum, param) =>
        sum + Math.max(1, param.childrenForFieldName('name').length),
      0,
    );
}

/** The declared name of a type expression: `T`, `*T`, `T[K]` and `pkg.T` give `T`. */
export function typeNameOf(type: Node | null): string | undefined {
  if (!type) return undefined;
  switch (type.type) {
    case 'type_identifier':
      return type.text;
    case 'pointer_type':
      return typeNameOf(type.namedChildren[0] ?? null);
    case 'generic_type':
      return typeNameOf(type.childForFieldName('type'));
    case 'qualified_type':
      return typeNameOf(type.childForFieldName('name'));
    default:
      return undefined;
  }
}

/** The receiver parameter of a method: its type name and variable name. */
export function receiverOf(method: Node): {
  type: string | undefined;
  name: string | undefined;
} {
  const param = method.childForFieldName('receiver')?.namedChildren[0];
  return {
    type: typeNameOf(param?.childForFieldName('type') ?? null),
    name: param?.childForFieldName('name')?.text,
  };
}
