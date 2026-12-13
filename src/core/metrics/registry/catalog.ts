import type { MetricRegistry } from './metric-registry';
import type { MetricDefinition, MetricRange } from './types';

const COLUMNS = [
  'id',
  'name',
  'classification',
  'reference',
  'formula version',
  'range',
  'on missing',
  'limitations',
];

export function renderMetricCatalog(registry: MetricRegistry): string {
  const rows = [...registry.all()]
    .sort((a, b) => a.id.localeCompare(b.id))
    .map((definition) => row(cells(definition)));
  const separator = row(COLUMNS.map(() => '---'));
  return [row(COLUMNS), separator, ...rows].join('\n') + '\n';
}

function cells(d: MetricDefinition): string[] {
  const reference = d.reference
    ? `${d.reference.author} (${d.reference.year}), ${d.reference.title}`
    : '-';
  return [
    `\`${d.id}\``,
    d.name,
    d.classification,
    reference,
    d.formulaVersion,
    formatRange(d.range),
    d.onMissing,
    d.limitations,
  ];
}

function formatRange({ min, max }: MetricRange): string {
  if (min !== undefined && max !== undefined) return `${min} to ${max}`;
  if (min !== undefined) return `>= ${min}`;
  if (max !== undefined) return `<= ${max}`;
  return 'unbounded';
}

function row(values: string[]): string {
  return `| ${values.map(escapeCell).join(' | ')} |`;
}

function escapeCell(value: string): string {
  return value.replace(/\|/g, '\\|').replace(/\r?\n/g, ' ');
}
