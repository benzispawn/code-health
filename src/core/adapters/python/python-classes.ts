import type { Node } from 'web-tree-sitter';
import type { ClassModel } from '../../../contracts/file-model';
import {
  bodyOf,
  decoratorNames,
  definitionOf,
  lineRange,
  nodesOf,
} from './python-nodes';

function descendants(node: Node): Node[] {
  return [...nodesOf(node)];
}

function isSelfAttribute(node: Node | null): node is Node {
  return (
    node?.type === 'attribute' &&
    node.childForFieldName('object')?.text === 'self'
  );
}

function attributeName(node: Node): string {
  return node.childForFieldName('attribute')?.text ?? '';
}

/** Names assigned as `self.name = ...` in the methods, in order of appearance. */
function assignedFields(methods: Node[]): string[] {
  const names = methods
    .flatMap(descendants)
    .filter((node) =>
      ['assignment', 'augmented_assignment'].includes(node.type),
    )
    .map((node) => node.childForFieldName('left'))
    .filter(isSelfAttribute)
    .map(attributeName);
  return [...new Set(names)];
}

function fieldsUsedBy(method: Node, fields: string[]): string[] {
  const used = descendants(method)
    .filter(isSelfAttribute)
    .map(attributeName)
    .filter((name) => fields.includes(name));
  return [...new Set(used)];
}

function classModel(statement: Node): ClassModel {
  const definition = definitionOf(statement);
  const methods = bodyOf(definition)
    .map(definitionOf)
    .filter((node) => node.type === 'function_definition');
  const instanceFields = assignedFields(methods);
  return {
    name: definition.childForFieldName('name')?.text ?? '',
    decorators: decoratorNames(statement),
    ...lineRange(statement),
    methods: methods.map(
      (method) => method.childForFieldName('name')?.text ?? '',
    ),
    instanceFields,
    methodFieldUsage: methods.map((method) =>
      fieldsUsedBy(method, instanceFields),
    ),
  };
}

/** Top-level classes. */
export function extractClasses(root: Node): ClassModel[] {
  return root.namedChildren
    .filter((node) => definitionOf(node).type === 'class_definition')
    .map(classModel);
}
