import type { Node } from 'web-tree-sitter';

const EXPORTABLE = new Set([
  'function_item',
  'struct_item',
  'enum_item',
  'trait_item',
  'const_item',
  'static_item',
  'type_item',
  'mod_item',
]);

function isPlainPub(item: Node): boolean {
  const visibility = item.namedChildren.find(
    (child) => child.type === 'visibility_modifier',
  );
  return visibility?.text.trim() === 'pub';
}

/** Top-level items marked plain `pub`; `pub(crate)` and other forms do not count. */
export function countPublicExports(root: Node): number {
  return root.namedChildren.filter(
    (item) => EXPORTABLE.has(item.type) && isPlainPub(item),
  ).length;
}
