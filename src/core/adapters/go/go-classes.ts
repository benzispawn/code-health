import type { Node } from 'web-tree-sitter';
import type { ClassModel } from '../../../contracts/file-model';
import { lineRange, nodesOf, receiverOf, typeNameOf } from './go-nodes';

const TYPE_SPECS = new Set(['type_spec', 'type_alias']);

function typeSpecs(root: Node): Node[] {
  return root.namedChildren
    .filter((node) => node.type === 'type_declaration')
    .flatMap((decl) => decl.namedChildren)
    .filter((spec) => TYPE_SPECS.has(spec.type));
}

function fieldNames(spec: Node): string[] {
  const struct = spec.childForFieldName('type');
  if (struct?.type !== 'struct_type') return [];
  const declarations = (struct.namedChildren[0]?.namedChildren ?? []).filter(
    (node) => node.type === 'field_declaration',
  );
  return declarations.flatMap((field) => {
    const names = field.childrenForFieldName('name').map((n) => n.text);
    const embedded = typeNameOf(field.childForFieldName('type'));
    return names.length > 0 ? names : embedded ? [embedded] : [];
  });
}

function fieldsUsedBy(method: Node, fields: string[]): string[] {
  const receiver = receiverOf(method).name;
  const used = [...nodesOf(method)]
    .filter(
      (node) =>
        node.type === 'selector_expression' &&
        node.childForFieldName('operand')?.text === receiver,
    )
    .map((node) => node.childForFieldName('field')?.text ?? '')
    .filter((name) => fields.includes(name));
  return [...new Set(used)];
}

function classModel(spec: Node, methods: Node[]): ClassModel {
  const name = spec.childForFieldName('name')?.text ?? '';
  const own = methods.filter((m) => receiverOf(m).type === name);
  const instanceFields = fieldNames(spec);
  return {
    name,
    decorators: [],
    ...lineRange(spec),
    methods: own.map((m) => m.childForFieldName('name')?.text ?? ''),
    instanceFields,
    methodFieldUsage: own.map((m) => fieldsUsedBy(m, instanceFields)),
  };
}

/** Every named type declared in the file, with the methods declared beside it. */
export function extractClasses(root: Node): ClassModel[] {
  const methods = root.namedChildren.filter(
    (node) => node.type === 'method_declaration',
  );
  return typeSpecs(root).map((spec) => classModel(spec, methods));
}
