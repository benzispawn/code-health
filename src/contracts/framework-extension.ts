/**
 * Framework-specific facts read from the file model. Extensions know a
 * framework; they never see a parser.
 */
import type { FileMetrics } from '../shared/types/project-health';
import type { FileModel } from './file-model';

export type FrameworkFacts = Pick<
  FileMetrics,
  'controllerCount' | 'endpointCount'
>;

export interface FrameworkExtension {
  id: string;
  /** `FileModel.language` values the extension applies to. */
  languages: readonly string[];
  analyze(model: FileModel): FrameworkFacts;
}
