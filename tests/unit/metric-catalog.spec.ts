import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { renderMetricCatalog } from '../../src/core/metrics/registry/catalog';
import { MetricRegistry } from '../../src/core/metrics/registry/metric-registry';
import { defaultMetricRegistry } from '../../src/core/metrics/registry/default-registry';
import { makeDefinition } from './helpers/metric-definition';

const START = '<!-- metric-catalog:start -->';
const END = '<!-- metric-catalog:end -->';

describe('renderMetricCatalog', () => {
  const registry = new MetricRegistry();
  registry.register(
    makeDefinition({
      id: 'a.metric',
      name: 'Alpha',
      classification: 'published-metric',
      reference: { author: 'Doe', title: 'On Alpha', year: 1999 },
      range: { min: 0, max: 100 },
      onMissing: 'not-applicable',
      limitations: 'Alpha is approximate.',
    }),
  );
  registry.register(makeDefinition({ id: 'b.metric', name: 'Beta' }));

  it('renders a markdown table with every catalog column', () => {
    const lines = renderMetricCatalog(registry).trim().split('\n');
    expect(lines.length).toBe(4);
    const header = lines[0] ?? '';
    for (const column of [
      'id',
      'name',
      'classification',
      'reference',
      'formula version',
      'range',
      'on missing',
      'limitations',
    ]) {
      expect(header.toLowerCase()).toContain(column);
    }
    expect(lines[1]).toMatch(/^\|[\s|:-]+\|$/);
    expect(lines[2]).toContain('a.metric');
    expect(lines[2]).toContain('Alpha is approximate.');
    expect(lines[2]).toContain('Doe');
    expect(lines[2]).toContain('1999');
    expect(lines[2]).toContain('published-metric');
    expect(lines[2]).toContain('not-applicable');
    expect(lines[3]).toContain('b.metric');
  });

  it('is deterministic and ordered by id', () => {
    const reversed = new MetricRegistry();
    reversed.register(makeDefinition({ id: 'b.metric', name: 'Beta' }));
    reversed.register(
      makeDefinition({
        id: 'a.metric',
        name: 'Alpha',
        classification: 'published-metric',
        reference: { author: 'Doe', title: 'On Alpha', year: 1999 },
        range: { min: 0, max: 100 },
        onMissing: 'not-applicable',
        limitations: 'Alpha is approximate.',
      }),
    );
    expect(renderMetricCatalog(reversed)).toBe(renderMetricCatalog(registry));
    expect(renderMetricCatalog(registry)).toBe(renderMetricCatalog(registry));
  });

  it('escapes pipes so cells cannot break the table', () => {
    const piped = new MetricRegistry();
    piped.register(makeDefinition({ id: 'p', limitations: 'a | b' }));
    const row = renderMetricCatalog(piped).trim().split('\n')[2] ?? '';
    expect(row).toContain('a \\| b');
  });
});

describe('renderMetricCatalog formatting details', () => {
  const rowFor = (patch: Parameters<typeof makeDefinition>[0]): string => {
    const single = new MetricRegistry();
    single.register(makeDefinition({ id: 'r', ...patch }));
    return renderMetricCatalog(single).trim().split('\n')[2] ?? '';
  };

  it.each([
    [{ max: 5 }, '<= 5'],
    [{}, 'unbounded'],
    [{ min: 2 }, '>= 2'],
    [{ min: 0, max: 100 }, '0 to 100'],
  ])('formats range %j as "%s"', (range, text) => {
    expect(rowFor({ range })).toContain(`| ${text} |`);
  });

  it('ends with exactly one trailing newline', () => {
    const output = renderMetricCatalog(defaultMetricRegistry());
    expect(output.endsWith('\n')).toBe(true);
    expect(output.endsWith('\n\n')).toBe(false);
  });

  it.each([
    ['LF', 'first\nsecond'],
    ['CRLF', 'first\r\nsecond'],
  ])(
    'renders a %s limitation as a single-space cell',
    (_label, limitations) => {
      const output = renderMetricCatalog(
        (() => {
          const single = new MetricRegistry();
          single.register(makeDefinition({ id: 'r', limitations }));
          return single;
        })(),
      );
      expect(output.trim().split('\n')).toHaveLength(3);
      expect(output).not.toContain('\r');
      expect(output).toContain('| first second |');
    },
  );
});

describe('docs/metrics.md catalog sync', () => {
  it('contains exactly the rendered default catalog between the markers', () => {
    const doc = fs.readFileSync(
      path.resolve(process.cwd(), 'docs/metrics.md'),
      'utf8',
    );
    const start = doc.indexOf(START);
    const end = doc.indexOf(END);
    expect(
      start >= 0 && end > start,
      `docs/metrics.md must contain ${START} ... ${END}. Run: npm run docs:metrics`,
    ).toBe(true);
    const between = doc.slice(start + START.length, end).trim();
    expect(
      between,
      'docs/metrics.md metric catalog is out of date. Run: npm run docs:metrics',
    ).toBe(renderMetricCatalog(defaultMetricRegistry()).trim());
  });
});
