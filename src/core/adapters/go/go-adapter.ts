import fs from 'node:fs';
import type { Parser } from 'web-tree-sitter';
import type {
  FileModel,
  LanguageAdapter,
  ParsedSources,
  SourceSetInput,
} from '../../../contracts/file-model';
import { relativePosix } from '../../../shared/fs/path-utils';
import { createParser } from '../tree-sitter/grammar-loader';
import { extractClasses } from './go-classes';
import { countCodeLines } from './go-code-lines';
import { countPublicExports } from './go-exports';
import { extractFunctions } from './go-functions';
import { extractHalstead } from './go-halstead';
import { extractImports } from './go-imports';
import { extractUnits } from './go-units';
import {
  countCommentLines,
  countLoc,
  countLogicalLoc,
  countPhysicalLoc,
} from './go-lines';

export const goAdapter: LanguageAdapter = {
  id: 'go.tree-sitter',
  version: '1',
  extensions: ['.go'],
  load: loadGoSources,
};

async function loadGoSources({
  cwd,
  files,
}: SourceSetInput): Promise<ParsedSources> {
  const parser = await createParser('go');
  return { parse: (filePath) => parseGoFile(parser, cwd, filePath, files) };
}

function parseGoFile(
  parser: Parser,
  cwd: string,
  filePath: string,
  allFiles: string[],
): FileModel {
  const source = fs.readFileSync(filePath, 'utf8');
  const tree = parser.parse(source);
  if (!tree) {
    throw new Error(`Could not parse ${filePath}`);
  }
  const root = tree.rootNode;
  try {
    return {
      path: relativePosix(cwd, filePath),
      language: 'go',
      imports: extractImports(cwd, filePath, root, allFiles),
      classes: extractClasses(root),
      functions: extractFunctions(root),
      loc: countLoc(source),
      physicalLoc: countPhysicalLoc(source),
      logicalLoc: countLogicalLoc(root),
      commentLines: countCommentLines(root),
      publicExportCount: countPublicExports(root),
      units: extractUnits(root),
      halstead: extractHalstead(root),
      codeLines: countCodeLines(root),
      ...(root.hasError && { parseError: true as const }),
    };
  } finally {
    tree.delete();
  }
}
