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
import { extractClasses } from './rust-classes';
import { countPublicExports } from './rust-exports';
import { extractImports } from './rust-imports';
import { extractUnits } from './rust-units';
import { countCodeLines } from './rust-code-lines';
import { extractFunctions } from './rust-functions';
import { extractHalstead } from './rust-halstead';
import {
  countCommentLines,
  countLoc,
  countLogicalLoc,
  countPhysicalLoc,
} from './rust-lines';

export const rustAdapter: LanguageAdapter = {
  id: 'rust.tree-sitter',
  version: '1',
  extensions: ['.rs'],
  load: loadRustSources,
};

async function loadRustSources({
  cwd,
  files,
}: SourceSetInput): Promise<ParsedSources> {
  const parser = await createParser('rust');
  return { parse: (filePath) => parseRustFile(parser, cwd, filePath, files) };
}

function parseRustFile(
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
      language: 'rust',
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
