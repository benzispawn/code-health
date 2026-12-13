import path from 'node:path';
import type { ImportDeclaration, SourceFile } from 'ts-morph';
import { Node, SyntaxKind } from 'ts-morph';
import type { ImportModel } from '../../../contracts/file-model';
import { relativePosix } from '../../../shared/fs/path-utils';

export function extractImports(
  cwd: string,
  sourceFile: SourceFile,
  allFiles: string[],
): ImportModel[] {
  const imports: ImportModel[] = [];

  for (const declaration of sourceFile.getImportDeclarations()) {
    const source = declaration.getModuleSpecifierValue();
    const resolvedPaths = resolveImportDeclarationPaths(declaration, allFiles);

    if (resolvedPaths.length === 0) {
      imports.push({
        source,
        resolvedPath: undefined,
        isRelative: source.startsWith('.'),
      });
      continue;
    }

    for (const resolvedPath of resolvedPaths) {
      imports.push({
        source,
        resolvedPath: resolveImport(cwd, resolvedPath, allFiles),
        isRelative: source.startsWith('.'),
      });
    }
  }

  for (const callExpression of sourceFile.getDescendantsOfKind(
    SyntaxKind.CallExpression,
  )) {
    const expressionText = callExpression.getExpression().getText();
    if (expressionText !== 'require') {
      continue;
    }

    const firstArgument = callExpression.getArguments()[0];
    if (!firstArgument || !Node.isStringLiteral(firstArgument)) {
      continue;
    }

    const source = firstArgument.getLiteralText();
    imports.push({
      source,
      resolvedPath: resolveImport(
        cwd,
        resolveRelativeImport(sourceFile, source, allFiles),
        allFiles,
      ),
      isRelative: source.startsWith('.'),
    });
  }

  return imports;
}

function resolveImportDeclarationPaths(
  declaration: ImportDeclaration,
  allFiles: string[],
): string[] {
  const namedImportPaths = declaration
    .getNamedImports()
    .flatMap((namedImport) => {
      const symbol = namedImport.getNameNode().getSymbol();
      const declarations =
        symbol?.getAliasedSymbol()?.getDeclarations() ??
        symbol?.getDeclarations() ??
        [];
      return declarations.map((item) =>
        String(item.getSourceFile().getFilePath()),
      );
    })
    .filter((filePath) => allFiles.includes(filePath));

  const moduleSpecifierSourceFile = declaration.getModuleSpecifierSourceFile();
  const resolvedPaths: string[] =
    namedImportPaths.length > 0
      ? namedImportPaths
      : moduleSpecifierSourceFile
        ? [String(moduleSpecifierSourceFile.getFilePath())]
        : [];

  return [...new Set(resolvedPaths)];
}

function resolveImport(
  cwd: string,
  resolvedPath: string | undefined,
  allFiles: string[],
): string | undefined {
  if (!resolvedPath || !allFiles.includes(resolvedPath)) {
    return undefined;
  }
  return relativePosix(cwd, resolvedPath);
}

function resolveRelativeImport(
  sourceFile: SourceFile,
  source: string,
  allFiles: string[],
): string | undefined {
  if (!source.startsWith('.')) {
    return undefined;
  }

  const absoluteBase = path.resolve(
    path.dirname(sourceFile.getFilePath()),
    source,
  );
  const candidates = [
    `${absoluteBase}.ts`,
    `${absoluteBase}.tsx`,
    path.join(absoluteBase, 'index.ts'),
    path.join(absoluteBase, 'index.tsx'),
  ];

  return candidates.find((candidate) => allFiles.includes(candidate));
}
