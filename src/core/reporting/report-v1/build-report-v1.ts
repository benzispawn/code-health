import { hashOf } from '../../../contracts/canonical';
import {
  REPORT_V1_SCHEMA_VERSION,
  type CodeHealthReportV1,
} from '../../../contracts/report-v1';
import type { ProjectHealthReport } from '../../../shared/types/project-health';
import pkg from '../../../../package.json';
import { typescriptAdapter } from '../../adapters/typescript/typescript-adapter';
import { buildFindings } from './findings';
import { buildCompleteness, buildMetrics, buildSummary } from './metrics';

export function buildReportV1(report: ProjectHealthReport): CodeHealthReportV1 {
  return {
    schemaVersion: REPORT_V1_SCHEMA_VERSION,
    engine: { name: 'code-health', version: pkg.version },
    subject: { project: report.project.name, commit: report.scan.commit },
    inputs: {
      configHash: hashOf(report.config),
      adapters: [
        { id: typescriptAdapter.id, version: typescriptAdapter.version },
      ],
      graphSource: 'internal',
    },
    completeness: buildCompleteness(report),
    summary: buildSummary(report),
    metrics: buildMetrics(report),
    findings: buildFindings(report),
    run: { generatedAt: report.generatedAt },
  };
}
