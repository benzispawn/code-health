import type { Measured } from './measured';

export const REPORT_V1_SCHEMA_VERSION = '1.0.0';

export type FindingLevel = 'note' | 'warning' | 'error';

export interface FindingLocation {
  path: string;
  /** Present only when the analyzer recorded a line range. */
  startLine?: number;
  endLine?: number;
}

export interface FindingEvidence {
  metricId?: string;
  value?: number | string;
  threshold?: number | string;
  related?: string[];
}

export interface Finding {
  ruleId: string;
  ruleVersion: string;
  level: FindingLevel;
  location: FindingLocation;
  /** Stable across unrelated edits; maps to SARIF partialFingerprints. */
  fingerprint: string;
  message: string;
  evidence: FindingEvidence;
}

export type MetricScope = 'file' | 'project';

export interface MetricResult {
  metricId: string;
  formulaVersion: string;
  scope: MetricScope;
  /** Repository-relative path; absent for project-scope metrics. */
  path?: string;
  result: Measured<number>;
}

export interface AdapterInfo {
  id: string;
  version: string;
}

export interface CodeHealthReportV1 {
  schemaVersion: typeof REPORT_V1_SCHEMA_VERSION;
  engine: { name: 'code-health'; version: string };
  subject: { project: string; commit?: string };
  inputs: {
    configHash: string;
    adapters: AdapterInfo[];
    graphSource: 'internal' | 'repo-graph';
  };
  /** Share of eligible facts that were resolved, 0..1, per fact type. */
  completeness: Record<string, Measured<number>>;
  summary: Record<string, Measured<number>>;
  metrics: MetricResult[];
  findings: Finding[];
  /** Wall-clock data; excluded from determinism guarantees. */
  run: { generatedAt: string };
}
