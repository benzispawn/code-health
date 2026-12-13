import fs from 'node:fs';
import path from 'node:path';
import { canonicalJson } from '../../../contracts/canonical';
import type { CodeHealthReportV1, Finding } from '../../../contracts/report-v1';
import type { ProjectHealthReport } from '../../../shared/types/project-health';
import { buildReportV1 } from './build-report-v1';
import { ALL_RULES } from './rules';

export const SARIF_FILE_NAME = 'code-health.sarif';
const SARIF_SCHEMA = 'https://json.schemastore.org/sarif-2.1.0.json';
const FINGERPRINT_KEY = 'codeHealth/v1';

export function buildSarif(report: CodeHealthReportV1): unknown {
  return {
    $schema: SARIF_SCHEMA,
    version: '2.1.0',
    runs: [
      {
        tool: {
          driver: {
            name: report.engine.name,
            version: report.engine.version,
            informationUri: 'https://github.com/benzispawn/code-health',
            rules: ALL_RULES.map((rule) => ({
              id: rule.id,
              name: rule.name,
              shortDescription: { text: rule.description },
              properties: { ruleVersion: rule.version },
            })),
          },
        },
        results: report.findings.map(toResult),
      },
    ],
  };
}

function toResult(finding: Finding): unknown {
  const { startLine, endLine } = finding.location;
  return {
    ruleId: finding.ruleId,
    level: finding.level,
    message: { text: finding.message },
    locations: [
      {
        physicalLocation: {
          artifactLocation: { uri: finding.location.path },
          ...(startLine === undefined
            ? {}
            : { region: { startLine, endLine: endLine ?? startLine } }),
        },
      },
    ],
    partialFingerprints: { [FINGERPRINT_KEY]: finding.fingerprint },
  };
}

export function writeSarifReport(
  report: ProjectHealthReport,
  outputDir: string,
): string {
  fs.mkdirSync(outputDir, { recursive: true });
  const filePath = path.join(outputDir, SARIF_FILE_NAME);
  const sarif = buildSarif(buildReportV1(report));
  fs.writeFileSync(filePath, `${canonicalJson(sarif)}\n`);
  return filePath;
}
