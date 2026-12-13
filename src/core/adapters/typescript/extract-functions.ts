import type {
  ArrowFunction,
  CallExpression,
  ConstructorDeclaration,
  FunctionDeclaration,
  FunctionExpression,
  MethodDeclaration,
  SourceFile,
  VariableDeclaration,
} from 'ts-morph';
import { Node, SyntaxKind } from 'ts-morph';
import type { FunctionModel } from '../../../contracts/file-model';
import { lineAt } from './line-at';

type FunctionLikeNode =
  | FunctionDeclaration
  | MethodDeclaration
  | ConstructorDeclaration
  | ArrowFunction
  | FunctionExpression
  | CallExpression;

export function extractFunctions(sourceFile: SourceFile): FunctionModel[] {
  return [
    ...sourceFile
      .getFunctions()
      .map((declaration) =>
        createFunctionModel(
          sourceFile,
          declaration,
          declaration.getName() ?? 'anonymous',
        ),
      ),
    ...sourceFile.getClasses().flatMap((classDeclaration) => [
      ...classDeclaration
        .getConstructors()
        .map((constructorDeclaration) =>
          createFunctionModel(
            sourceFile,
            constructorDeclaration,
            'constructor',
          ),
        ),
      ...classDeclaration.getMethods().map((method) =>
        createFunctionModel(
          sourceFile,
          method,
          method.getName(),
          method.getDecorators().map((decorator) => decorator.getName()),
        ),
      ),
    ]),
    ...extractTopLevelConstFunctions(sourceFile),
  ];
}

function extractTopLevelConstFunctions(
  sourceFile: SourceFile,
): FunctionModel[] {
  const functions: FunctionModel[] = [];

  for (const declaration of sourceFile.getVariableDeclarations()) {
    if (!isTopLevelVariableDeclaration(declaration)) {
      continue;
    }

    const initializer = declaration.getInitializer();
    if (!initializer) {
      continue;
    }

    if (
      Node.isArrowFunction(initializer) ||
      Node.isFunctionExpression(initializer) ||
      Node.isCallExpression(initializer)
    ) {
      functions.push(
        createFunctionModel(sourceFile, initializer, declaration.getName()),
      );
    }
  }

  return functions;
}

function isTopLevelVariableDeclaration(
  declaration: VariableDeclaration,
): boolean {
  const statement = declaration.getFirstAncestorByKind(
    SyntaxKind.VariableStatement,
  );
  return statement?.getParentIfKind(SyntaxKind.SourceFile) !== undefined;
}

function createFunctionModel(
  sourceFile: SourceFile,
  node: FunctionLikeNode,
  name: string,
  decorators: string[] = [],
): FunctionModel {
  return {
    name,
    lineStart: lineAt(sourceFile, node.getStart()),
    lineEnd: lineAt(sourceFile, node.getEnd()),
    decorators,
    parameterCount: getParameterCount(node),
    source: node.getText(),
  };
}

function getParameterCount(node: FunctionLikeNode): number {
  if (Node.isCallExpression(node)) {
    return node.getArguments().length;
  }
  return node.getParameters().length;
}
