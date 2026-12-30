import type { Node } from 'web-tree-sitter';
import type { ClassModel } from '../../../contracts/file-model';
import { isComment, lineRange, nodesOf } from './rust-nodes';

const TYPE_ITEMS = new Set([
  'struct_item',
  'enum_item',
  'union_item',
  'trait_item',
]);

/** The declared name of an `impl` target: `T<A>`, `path::T` and `&T` give `T`. */
function targetName(type: Node | null): string | undefined {
  if (!type) return undefined;
  switch (type.type) {
    case 'type_identifier':
      return type.text;
    case 'generic_type':
      return targetName(type.childForFieldName('type'));
    case 'scoped_type_identifier':
      return type.childForFieldName('name')?.text;
    default:
      return undefined;
  }
}

function functionsIn(body: Node | null): Node[] {
  return (body?.namedChildren ?? []).filter(
    (node) => node.type === 'function_item',
  );
}

function methodsOf(name: string, item: Node, root: Node): Node[] {
  if (item.type === 'trait_item')
    return functionsIn(item.childForFieldName('body'));
  return root.namedChildren
    .filter(
      (node) =>
        node.type === 'impl_item' &&
        targetName(node.childForFieldName('type')) === name,
    )
    .flatMap((impl) => functionsIn(impl.childForFieldName('body')));
}

function fieldNames(item: Node): string[] {
  const body = item.childForFieldName('body');
  if (body?.type === 'ordered_field_declaration_list') {
    return body.childrenForFieldName('type').map((_, index) => String(index));
  }
  if (body?.type !== 'field_declaration_list') return [];
  return body.namedChildren
    .filter((node) => node.type === 'field_declaration')
    .map((field) => field.childForFieldName('name')?.text ?? '')
    .filter(Boolean);
}

function fieldsUsedBy(method: Node, fields: string[]): string[] {
  const used = [...nodesOf(method)]
    .filter(
      (node) =>
        node.type === 'field_expression' &&
        node.childForFieldName('value')?.text === 'self',
    )
    .map((node) => node.childForFieldName('field')?.text ?? '')
    .filter((name) => fields.includes(name));
  return [...new Set(used)];
}

function attributeName(attribute: Node): string {
  const path = attribute.namedChildren.find((n) => n.type !== 'token_tree');
  return path?.text ?? '';
}

/** Attribute names on the lines directly above the item, in source order. */
function decoratorsOf(item: Node): string[] {
  const names: string[] = [];
  for (
    let prev = item.previousNamedSibling;
    prev;
    prev = prev.previousNamedSibling
  ) {
    if (isComment(prev)) continue;
    if (prev.type !== 'attribute_item') break;
    const attribute = prev.namedChildren.find((n) => n.type === 'attribute');
    names.unshift(attribute ? attributeName(attribute) : '');
  }
  return names.filter(Boolean);
}

function classModel(item: Node, root: Node): ClassModel {
  const name = item.childForFieldName('name')?.text ?? '';
  const methods = methodsOf(name, item, root);
  const instanceFields = fieldNames(item);
  return {
    name,
    decorators: decoratorsOf(item),
    ...lineRange(item),
    methods: methods.map((m) => m.childForFieldName('name')?.text ?? ''),
    instanceFields,
    methodFieldUsage: methods.map((m) => fieldsUsedBy(m, instanceFields)),
  };
}

/** Every struct, enum, union and trait declared in the file, with the methods declared beside it. */
export function extractClasses(root: Node): ClassModel[] {
  return root.namedChildren
    .filter((node) => TYPE_ITEMS.has(node.type))
    .map((item) => classModel(item, root));
}
