import type { Node } from 'web-tree-sitter';

/** Parts of the file that carry no tokens for the metrics. */
const NOT_COUNTED = new Set([
  'line_comment',
  'block_comment',
  'use_declaration',
  'attribute_item',
  'inner_attribute_item',
  'lifetime',
  'type_parameters',
  'where_clause',
  'struct_item',
  'enum_item',
  'trait_item',
  'union_item',
  'type_item',
  'type_identifier',
  'primitive_type',
  'generic_type',
  'scoped_type_identifier',
  'reference_type',
  'pointer_type',
  'array_type',
  'tuple_type',
  'function_type',
  'abstract_type',
  'dynamic_type',
  'bounded_type',
  'never_type',
  'unit_type',
  'type_arguments',
]);

/** Wrappers of a qualified or turbofish struct literal name. */
const NAME_WRAPPERS = new Set([
  'scoped_type_identifier',
  'generic_type_with_turbofish',
]);

const BRACES = new Set(['{', '}']);

const STRINGS = new Set(['string_literal', 'raw_string_literal']);

/** Parents whose `:` introduces a type annotation. */
const ANNOTATED = new Set(['parameter', 'let_declaration']);

/** Parents whose `::` introduces type arguments. */
const TURBOFISH = new Set(['generic_function', 'generic_type_with_turbofish']);

/** The `:` of a type annotation and the `::` of a turbofish belong to the type. */
function isTypeSyntax(node: Node): boolean {
  // `parent` walks from the root, so it is read for these two tokens only.
  if (node.type === ':') return ANNOTATED.has(node.parent?.type ?? '');
  return node.type === '::' && TURBOFISH.has(node.parent?.type ?? '');
}

/** The name of a struct literal, as `Foo` or `a::Foo` in `Foo { a: 1 }`: a value, not a type. */
function isStructLiteralName(node: Node): boolean {
  let parent = node.parent;
  while (parent && NAME_WRAPPERS.has(parent.type)) {
    parent = parent.parent;
  }
  return parent?.type === 'struct_expression';
}

function isCounted(node: Node): boolean {
  if (isTypeSyntax(node)) return false;
  if (
    node.type === 'type_identifier' ||
    node.type === 'scoped_type_identifier'
  ) {
    return isStructLiteralName(node);
  }
  return !NOT_COUNTED.has(node.type);
}

/** The parts of a node to read: `impl` and inline `mod` count through their bodies only. */
function partsOf(node: Node): Node[] {
  if (node.type === 'impl_item' || node.type === 'mod_item') {
    const body = node.childForFieldName('body');
    return body ? body.children.filter((part) => !BRACES.has(part.type)) : [];
  }
  return node.children;
}

function isToken(node: Node): boolean {
  return (
    STRINGS.has(node.type) ||
    node.type === 'boolean_literal' ||
    node.childCount === 0
  );
}

/**
 * The leaf tokens of a tree in source order, found with an explicit stack so
 * that deep expressions cannot overflow it. A string is one token.
 */
export function* tokensOf(root: Node): Generator<Node> {
  const stack: Node[] = [root];
  for (let node = stack.pop(); node; node = stack.pop()) {
    if (!isCounted(node)) continue;
    if (isToken(node)) {
      yield node;
    } else {
      stack.push(...[...partsOf(node)].reverse());
    }
  }
}
