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
import { countPublicExports } from './python-exports';
import { extractClasses } from './python-classes';
import { extractFunctions } from './python-functions';
import { extractUnits } from './python-units';
import { countCodeLines } from './python-code-lines';
import { extractHalstead } from './python-halstead';
import { extractImports } from './python-imports';
import {
  countCommentLines,
  countLoc,
  countLogicalLoc,
  countPhysicalLoc,
} from './python-lines';

export const pythonAdapter: LanguageAdapter = {
  id: 'python.tree-sitter',
  version: '1',
  extensions: ['.py'],
  load: loadPythonSources,
};

async function loadPythonSources({
  cwd,
  files,
}: SourceSetInput): Promise<ParsedSources> {
  const parser = await createParser('python');
  return { parse: (filePath) => parsePythonFile(parser, cwd, filePath, files) };
}

function parsePythonFile(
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
      language: 'python',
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
