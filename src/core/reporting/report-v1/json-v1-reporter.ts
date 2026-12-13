import fs from 'node:fs';
import path from 'node:path';
import { canonicalJson } from '../../../contracts/canonical';
import type { ProjectHealthReport } from '../../../shared/types/project-health';
import { buildReportV1 } from './build-report-v1';

export const JSON_V1_FILE_NAME = 'code-health-report.v1.json';

export function writeJsonV1Report(
  report: ProjectHealthReport,
  outputDir: string,
): string {
  fs.mkdirSync(outputDir, { recursive: true });
  const filePath = path.join(outputDir, JSON_V1_FILE_NAME);
  fs.writeFileSync(filePath, `${canonicalJson(buildReportV1(report))}\n`);
  return filePath;
}
