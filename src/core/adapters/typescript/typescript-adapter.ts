import type { Project } from 'ts-morph';
import type {
  FileModel,
  LanguageAdapter,
  ParsedSources,
  SourceSetInput,
} from '../../../contracts/file-model';
import { relativePosix } from '../../../shared/fs/path-utils';
import { countCodeLines } from './count-code-lines';
import { countCommentLines, countLoc, countPhysicalLoc } from './count-lines';
import { countLogicalLoc } from './count-logical-loc';
import { extractClasses } from './extract-classes';
import { extractFunctions } from './extract-functions';
import { extractHalstead } from './extract-halstead';
import { extractImports } from './extract-imports';
import { extractUnits } from './extract-units';
import {
  createTsMorphProject,
  getRequiredSourceFile,
  hasSyntaxError,
} from './ts-morph-project';

export interface TypeScriptSources extends ParsedSources {
  /** For TypeScript-only analyses, so the files are parsed once. */
  project: Project;
}

/** Loads synchronously, which the scanner relies on. */
export interface SyncLanguageAdapter<
  Sources extends ParsedSources,
> extends LanguageAdapter<Sources> {
  load(input: SourceSetInput): Sources;
}

export const typescriptAdapter: SyncLanguageAdapter<TypeScriptSources> = {
  id: 'typescript.ts-morph',
  version: 'legacy-1',
  extensions: ['.ts', '.tsx'],
  load: loadTypeScriptSources,
};

function loadTypeScriptSources({
  cwd,
  files,
}: SourceSetInput): TypeScriptSources {
  const project = createTsMorphProject(cwd, files);
  return {
    project,
    parse: (filePath) => parseTypeScriptFile(project, cwd, filePath, files),
  };
}

export function parseTypeScriptFile(
  project: Project,
  cwd: string,
  filePath: string,
  allFiles: string[],
): FileModel {
  const sourceFile = getRequiredSourceFile(project, filePath);
  const source = sourceFile.getFullText();

  return {
    path: relativePosix(cwd, filePath),
    language: 'typescript',
    imports: extractImports(cwd, sourceFile, allFiles),
    classes: extractClasses(sourceFile),
    functions: extractFunctions(sourceFile),
    loc: countLoc(source),
    physicalLoc: countPhysicalLoc(source),
    logicalLoc: countLogicalLoc(sourceFile),
    commentLines: countCommentLines(source),
    publicExportCount: sourceFile.getExportedDeclarations().size,
    units: extractUnits(sourceFile),
    halstead: extractHalstead(sourceFile),
    codeLines: countCodeLines(sourceFile),
    ...(hasSyntaxError(project, sourceFile) && { parseError: true }),
  };
}
