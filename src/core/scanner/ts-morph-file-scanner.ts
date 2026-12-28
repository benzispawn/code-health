import type { Project } from 'ts-morph';
import type { CodeHealthConfig } from '../../shared/types/config';
import type { FileAnalysis } from '../../shared/types/project-health';
import { parseTypeScriptFile } from '../adapters/typescript/typescript-adapter';
import { analyzeFileModel } from '../analysis/analyze-file-model';

export function scanFileWithTsMorph(
  cwd: string,
  filePath: string,
  allFiles: string[],
  config: CodeHealthConfig,
  project: Project,
): FileAnalysis {
  return analyzeFileModel(
    parseTypeScriptFile(project, cwd, filePath, allFiles),
    config,
  );
}
