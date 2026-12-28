import type { Node } from 'web-tree-sitter';
import type { FunctionModel } from '../../../contracts/file-model';
import {
  bodyOf,
  decoratorNames,
  definitionOf,
  lineRange,
  parameterCount,
} from './python-nodes';

function functionModel(statement: Node): FunctionModel {
  const fn = definitionOf(statement);
  return {
    name: fn.childForFieldName('name')?.text ?? '',
    ...lineRange(statement),
    decorators: decoratorNames(statement),
    parameterCount: parameterCount(fn),
    source: statement.text,
  };
}

/** `name = lambda ...` as a statement; the lambda is named by its target. */
function lambdaModel(statement: Node): FunctionModel | undefined {
  const assignment = statement.namedChildren[0];
  const left = assignment?.childForFieldName('left');
  const right = assignment?.childForFieldName('right');
  if (assignment?.type !== 'assignment' || right?.type !== 'lambda') {
    return undefined;
  }
  return {
    name: left?.text ?? '',
    ...lineRange(right),
    decorators: [],
    parameterCount: parameterCount(right),
    source: right.text,
  };
}

function collect(statements: Node[], found: FunctionModel[]): void {
  for (const statement of statements) {
    const definition = definitionOf(statement);
    if (definition.type === 'function_definition') {
      found.push(functionModel(statement));
    } else if (definition.type === 'class_definition') {
      collect(bodyOf(definition), found);
    } else if (statement.type === 'expression_statement') {
      const lambda = lambdaModel(statement);
      if (lambda) {
        found.push(lambda);
      }
    }
  }
}

/** Top-level functions, methods and module-level lambdas, not nested ones. */
export function extractFunctions(root: Node): FunctionModel[] {
  const found: FunctionModel[] = [];
  collect(root.namedChildren, found);
  return found;
}
