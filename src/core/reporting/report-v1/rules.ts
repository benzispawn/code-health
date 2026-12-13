import type { FindingLevel } from '../../../contracts/report-v1';

export interface RuleDefinition {
  id: string;
  version: string;
  name: string;
  description: string;
}

export const RULES = {
  circularDependency: rule(
    'CH-ARCH-001',
    'circular-dependency',
    'Files import each other in a cycle.',
  ),
  packageCycle: rule(
    'CH-ARCH-002',
    'package-cycle',
    'Packages depend on each other in a cycle.',
  ),
  layerViolation: rule(
    'CH-ARCH-003',
    'layer-violation',
    'A file imports a layer its configured rules disallow.',
  ),
  crossDomainInternal: rule(
    'CH-ARCH-004',
    'cross-domain-internal-import',
    'A domain imports internal code of another domain.',
  ),
  architectureOther: rule(
    'CH-ARCH-099',
    'architecture-violation',
    'An architecture rule reported a violation.',
  ),
  unusedExport: rule(
    'CH-DEAD-001',
    'unused-export-candidate',
    'A named export has no internal consumers; it may be removable.',
  ),
  extractMethod: rule(
    'CH-REC-001',
    'extract-method',
    'High complexity suggests extracting methods.',
  ),
  splitService: rule(
    'CH-REC-002',
    'split-service',
    'Low cohesion suggests splitting the class.',
  ),
  fixArchitecture: rule(
    'CH-REC-003',
    'fix-architecture',
    'Architecture risk suggests restructuring dependencies.',
  ),
  addTests: rule(
    'CH-REC-004',
    'add-tests',
    'Risky code is insufficiently covered by tests.',
  ),
  reduceCoupling: rule(
    'CH-REC-005',
    'reduce-coupling',
    'High coupling suggests reducing dependencies.',
  ),
} as const;

export const ALL_RULES: RuleDefinition[] = Object.values(RULES);

export function architectureRuleFor(ruleName: string): RuleDefinition {
  if (ruleName === 'circular-dependency') {
    return RULES.circularDependency;
  }
  if (ruleName === 'package-cycle') {
    return RULES.packageCycle;
  }
  if (ruleName === 'cross-domain-internal-import') {
    return RULES.crossDomainInternal;
  }
  if (ruleName.includes('-must-not-import-')) {
    return RULES.layerViolation;
  }
  return RULES.architectureOther;
}

export function recommendationRuleFor(type: string): RuleDefinition {
  switch (type) {
    case 'extract-method':
      return RULES.extractMethod;
    case 'split-service':
      return RULES.splitService;
    case 'fix-architecture':
      return RULES.fixArchitecture;
    case 'add-tests':
      return RULES.addTests;
    default:
      return RULES.reduceCoupling;
  }
}

export function levelForPriority(
  priority: 'Low' | 'Medium' | 'High' | 'Very High',
): FindingLevel {
  return priority === 'Very High' || priority === 'High' ? 'warning' : 'note';
}

function rule(id: string, name: string, description: string): RuleDefinition {
  return { id, version: '1', name, description };
}
