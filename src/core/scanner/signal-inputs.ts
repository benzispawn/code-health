import fs from 'node:fs';
import { relativePosix } from '../../shared/fs/path-utils';
import type { FileAnalysis } from '../../shared/types/project-health';
import { readGitChangeSets } from '../git/change-coupling';
import { readGitChurn } from '../git/churn-reader';
import { readHeadCommit, type HeadCommit } from '../git/head-commit';
import {
  calculateDuplicationMetrics,
  type DuplicationMetrics,
} from '../metrics/maintainability/duplication.metric';

export interface GitHistory {
  headCommit?: HeadCommit;
  churn: Map<string, number>;
  changeSets: string[][];
}

export function readGitHistory(
  cwd: string,
  includeGit: boolean,
  anchorToCommit: boolean,
): GitHistory {
  if (!includeGit) {
    return { churn: new Map(), changeSets: [] };
  }
  const headCommit = readHeadCommit(cwd);
  const anchor = anchorToCommit ? headCommit?.epochSeconds : undefined;
  return {
    headCommit,
    churn: readGitChurn(cwd, undefined, anchor),
    changeSets: readGitChangeSets(cwd, undefined, anchor),
  };
}

export function readDuplication(
  cwd: string,
  sourceFiles: string[],
  files: FileAnalysis[],
): DuplicationMetrics {
  const absolutePaths = new Map(
    sourceFiles.map((filePath) => [relativePosix(cwd, filePath), filePath]),
  );
  return calculateDuplicationMetrics(
    files.map((file) => ({
      path: file.path,
      source: fs.readFileSync(absolutePaths.get(file.path) as string, 'utf8'),
    })),
  );
}
