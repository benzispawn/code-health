import type { FileAnalysis } from '../../../../shared/types/project-health';
import type {
  MetricCollectContext,
  MetricDefinition,
  MetricPatches,
} from '../types';
import { patchEach, plainMetric } from './define';

function collectDuplication(
  files: FileAnalysis[],
  { duplication }: MetricCollectContext,
): MetricPatches {
  return patchEach(files, (file) => ({
    duplicationPercent: duplication.fileDuplicationPercent.get(file.path) ?? 0,
  }));
}

export function sizeDefinitions(): MetricDefinition[] {
  return [
    plainMetric('physicalLoc', {
      id: 'size.loc.physical',
      needsWholeProject: false,
      name: 'Physical lines of code',
      description: 'Total number of lines in the file.',
      classification: 'tool-convention',
      range: { min: 0 },
      limitations: 'Counts every line, including blanks and comments.',
    }),
    plainMetric('logicalLoc', {
      id: 'size.loc.logical',
      needsWholeProject: false,
      name: 'Logical lines of code',
      description: 'Number of statement nodes in the syntax tree of the file.',
      classification: 'tool-convention',
      range: { min: 0 },
      limitations:
        'Counts only variable, expression, return, if, loops, switch, try, throw, break and continue statements; declarations, imports and exports are not counted.',
    }),
    plainMetric('commentLines', {
      id: 'size.comment-lines',
      needsWholeProject: false,
      name: 'Comment lines',
      description:
        'Number of lines that start a line comment or are part of a block comment.',
      classification: 'tool-convention',
      range: { min: 0 },
      limitations:
        'Text-based detection; trailing // comments after code are not counted and comment markers inside strings may be miscounted.',
    }),
    plainMetric('duplicationPercent', {
      id: 'duplication.percent',
      needsWholeProject: true,
      collect: collectDuplication,
      name: 'Duplication percent',
      description:
        'Percentage of meaningful lines that also appear in another file.',
      classification: 'heuristic',
      range: { min: 0, max: 100 },
      limitations:
        'Compares whitespace-normalized lines of at least 20 characters (imports, comments and lone braces ignored) across scanned files (files left out by exclude patterns are not seen), rounded to a whole percent; repetition inside one file is not counted and renamed clones are missed. Unknown for --domain runs.',
    }),
  ];
}
