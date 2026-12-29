import type { Node } from 'web-tree-sitter';

/** Parts of the file that carry no tokens for the metrics. */
const NOT_COUNTED = new Set([
  'comment',
  'package_clause',
  'import_declaration',
  'type_declaration',
  'type_identifier',
  'pointer_type',
  'slice_type',
  'array_type',
  'implicit_length_array_type',
  'map_type',
  'struct_type',
  'interface_type',
  'function_type',
  'channel_type',
  'generic_type',
  'qualified_type',
  'type_arguments',
  'type_parameter_list',
  'parenthesized_type',
]);

const STRINGS = new Set(['interpreted_string_literal', 'raw_string_literal']);

function isToken(node: Node): boolean {
  return STRINGS.has(node.type) || node.childCount === 0;
}

/**
 * The leaf tokens of a tree in source order, found with an explicit stack so
 * that deep expressions cannot overflow it. A string is one token.
 */
export function* tokensOf(root: Node): Generator<Node> {
  const stack: Node[] = [root];
  for (let node = stack.pop(); node; node = stack.pop()) {
    if (NOT_COUNTED.has(node.type)) continue;
    if (isToken(node)) {
      yield node;
    } else {
      stack.push(...[...node.children].reverse());
    }
  }
}
