import type { Measured } from '../../../contracts/measured';
import type { FileAnalysis } from '../../../shared/types/project-health';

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
  compute: (input: MetricComputeInput) => Measured<number>;
}
