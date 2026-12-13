import path from 'node:path';
import { writeHtmlReport } from '../../core/reporting/html-reporter';
import { writeJsonReport } from '../../core/reporting/json-reporter';
import { writeMarkdownReport } from '../../core/reporting/markdown-reporter';
import { writeJsonV1Report } from '../../core/reporting/report-v1/json-v1-reporter';
import { writeSarifReport } from '../../core/reporting/report-v1/sarif-reporter';
import { scanFromFlags } from './command-utils';

const V1_FORMATS = new Set(['json-v1', 'sarif']);

export async function reportCommand(
  flags: Record<string, string | boolean>,
): Promise<void> {
  const requestedFormat =
    typeof flags.format === 'string' ? flags.format : undefined;
  const report = await scanFromFlags(flags, {
    anchorToCommit: (config) =>
      (requestedFormat ? [requestedFormat] : config.reports.formats).some(
        (format) => V1_FORMATS.has(format),
      ),
  });
  const outputDir = path.resolve(
    report.project.root,
    report.config.reports.outputDir,
  );
  const formats = requestedFormat
    ? [requestedFormat]
    : report.config.reports.formats;
  const written: string[] = [];

  for (const format of formats) {
    if (format === 'json') {
      written.push(writeJsonReport(report, outputDir));
    } else if (format === 'json-v1') {
      written.push(writeJsonV1Report(report, outputDir));
    } else if (format === 'sarif') {
      written.push(writeSarifReport(report, outputDir));
    } else if (format === 'markdown') {
      written.push(writeMarkdownReport(report, outputDir));
    } else if (format === 'html') {
      written.push(writeHtmlReport(report, outputDir));
    } else {
      throw new Error(`Unsupported report format: ${format}`);
    }
  }

  for (const file of written) {
    console.log(`created ${path.relative(report.project.root, file)}`);
  }
}
