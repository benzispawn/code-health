import { hashOf } from '../../../contracts/canonical';
import type { Finding } from '../../../contracts/report-v1';
import type { ProjectHealthReport } from '../../../shared/types/project-health';
import {
  architectureRuleFor,
  levelForPriority,
  recommendationRuleFor,
  RULES,
  type RuleDefinition,
} from './rules';

export function buildFindings(report: ProjectHealthReport): Finding[] {
  const findings: Finding[] = [];

  for (const violation of report.architecture.violations) {
    const rule = architectureRuleFor(violation.rule);
    findings.push(
      create(rule, {
        level: violation.severity === 'error' ? 'error' : 'warning',
        path: violation.file,
        key: [violation.rule, violation.importedFile ?? '', violation.message],
        message: violation.message,
        related: violation.importedFile ? [violation.importedFile] : undefined,
      }),
    );
  }

  for (const unused of report.unusedExports) {
    findings.push(
      create(RULES.unusedExport, {
        level: 'note',
        path: unused.file,
        key: [unused.exportName, unused.kind],
        message: `Export ${unused.exportName} (${unused.kind}): ${unused.reason}`,
      }),
    );
  }

  for (const recommendation of report.recommendations) {
    const rule = recommendationRuleFor(recommendation.type);
    findings.push(
      create(rule, {
        level: levelForPriority(recommendation.priority),
        path: recommendation.file,
        key: [recommendation.type, recommendation.reason],
        message: recommendation.reason,
      }),
    );
  }

  return dedupe(findings).sort(compareFindings);
}

interface FindingInput {
  level: Finding['level'];
  path: string;
  key: string[];
  message: string;
  related?: string[];
}

function create(rule: RuleDefinition, input: FindingInput): Finding {
  return {
    ruleId: rule.id,
    ruleVersion: rule.version,
    level: input.level,
    location: { path: input.path },
    fingerprint: hashOf([rule.id, rule.version, input.path, ...input.key]),
    message: input.message,
    evidence: input.related ? { related: input.related } : {},
  };
}

function dedupe(findings: Finding[]): Finding[] {
  const seen = new Set<string>();
  return findings.filter((finding) => {
    if (seen.has(finding.fingerprint)) {
      return false;
    }
    seen.add(finding.fingerprint);
    return true;
  });
}

function compareFindings(left: Finding, right: Finding): number {
  return (
    left.ruleId.localeCompare(right.ruleId) ||
    left.location.path.localeCompare(right.location.path) ||
    left.fingerprint.localeCompare(right.fingerprint)
  );
}
