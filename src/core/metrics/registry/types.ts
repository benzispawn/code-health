import type { Measured } from '../../../contracts/measured';
import type { CodeHealthConfig } from '../../../shared/types/config';
import type {
  FileAnalysis,
  FileMetrics,
} from '../../../shared/types/project-health';
import type { CoverageEntry } from '../coverage/lcov-reader';
import type { DuplicationMetrics } from '../maintainability/duplication.metric';

export type MetricClassification =
  | 'established'
  | 'published-metric'
  | 'estimator'
  | 'predictive'
  | 'heuristic'
  | 'tool-convention';

export type MetricScope = 'file';

export type MetricOnMissing = 'unknown' | 'not-applicable';

export interface MetricReference {
  author: string;
  title: string;
  year: number;
}

export interface MetricRange {
  min?: number;
  max?: number;
}

export interface MetricComputeInput {
  file: FileAnalysis;
  env: { gitAvailable: boolean; domainScoped: boolean };
}

/** Inputs gathered before collecting, so collectors stay free of I/O. */
export interface MetricCollectContext {
  config: CodeHealthConfig;
  /** Commits per file; empty when git is not read. */
  churn: Map<string, number>;
  coverage: Map<string, CoverageEntry>;
  duplication: DuplicationMetrics;
}

/** Metric values to merge into each file, keyed by file path. */
export type MetricPatches = Map<string, Partial<FileMetrics>>;

export interface MetricDefinition {
  id: string;
  name: string;
  description: string;
  formulaVersion: string;
  scope: MetricScope;
  classification: MetricClassification;
  reference?: MetricReference;
  requires: string[];
  range: MetricRange;
  onMissing: MetricOnMissing;
  limitations: string;
  /** Set when the value comes from parsing the file's source. */
  needsSource: boolean;
  /** Set when the value is only correct if the whole project was scanned. */
  needsWholeProject: boolean;
  /** Derives values that need more than the scan of a single file. */
  collect?: (
    files: FileAnalysis[],
    context: MetricCollectContext,
  ) => MetricPatches;
  compute: (input: MetricComputeInput) => Measured<number>;
}
