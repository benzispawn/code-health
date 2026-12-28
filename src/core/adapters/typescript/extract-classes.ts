import type {
  ClassDeclaration,
  ConstructorDeclaration,
  MethodDeclaration,
  SourceFile,
} from 'ts-morph';
import { SyntaxKind } from 'ts-morph';
import type { ClassModel } from '../../../contracts/file-model';
import { lineAt } from './line-at';

export function extractClasses(sourceFile: SourceFile): ClassModel[] {
  return sourceFile.getClasses().map((classDeclaration) => {
    const declaredFields = classDeclaration
      .getProperties()
      .filter((property) => !property.isStatic())
      .map((property) => property.getName());
    const instanceFields = [
      ...new Set([
        ...declaredFields,
        ...getParameterPropertyNames(classDeclaration),
      ]),
    ];

    return {
      name: classDeclaration.getName() ?? 'AnonymousClass',
      decorators: classDeclaration
        .getDecorators()
        .map((decorator) => decorator.getName()),
      lineStart: lineAt(sourceFile, classDeclaration.getStart()),
      lineEnd: lineAt(sourceFile, classDeclaration.getEnd()),
      methods: classDeclaration.getMethods().map((method) => method.getName()),
      instanceFields,
      methodFieldUsage: collectMethodFieldUsage(
        classDeclaration,
        instanceFields,
      ),
    };
  });
}

function collectMethodFieldUsage(
  classDeclaration: ClassDeclaration,
  instanceFields: string[],
): string[][] {
  return [
    ...classDeclaration
      .getConstructors()
      .map((constructorDeclaration) =>
        collectConstructorFieldUsage(constructorDeclaration, instanceFields),
      ),
    ...classDeclaration
      .getMethods()
      .map((method) => collectFieldUsage(method, instanceFields)),
  ].map((usage) => [...usage]);
}

function getParameterPropertyNames(
  classDeclaration: ClassDeclaration,
): string[] {
  const constructorDeclaration = classDeclaration.getConstructors()[0];
  if (!constructorDeclaration) {
    return [];
  }

  return constructorDeclaration
    .getParameters()
    .filter((parameter) => parameter.getScope() !== undefined)
    .map((parameter) => parameter.getName());
}

function collectConstructorFieldUsage(
  constructorDeclaration: ConstructorDeclaration,
  instanceFields: string[],
): Set<string> {
  const usedFields = collectFieldUsage(constructorDeclaration, instanceFields);

  for (const parameter of constructorDeclaration.getParameters()) {
    if (
      parameter.getScope() !== undefined &&
      instanceFields.includes(parameter.getName())
    ) {
      usedFields.add(parameter.getName());
    }
  }

  return usedFields;
}

function collectFieldUsage(
  node: MethodDeclaration | ConstructorDeclaration,
  instanceFields: string[],
): Set<string> {
  const fields = new Set(instanceFields);
  const usedFields = new Set<string>();

  for (const expression of node.getDescendantsOfKind(
    SyntaxKind.PropertyAccessExpression,
  )) {
    if (expression.getExpression().getKind() !== SyntaxKind.ThisKeyword) {
      continue;
    }
    const fieldName = expression.getName();
    if (fields.has(fieldName)) {
      usedFields.add(fieldName);
    }
  }

  return usedFields;
}
