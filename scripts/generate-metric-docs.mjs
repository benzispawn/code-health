#!/usr/bin/env node
// Rewrites the metric catalog in docs/metrics.md from the registry in dist/.
// Run after `npm run build` (see `npm run docs:metrics`).
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const START = '<!-- metric-catalog:start -->';
const END = '<!-- metric-catalog:end -->';

const dist = (file) => pathToFileURL(path.join(root, 'dist', 'src', file)).href;
const { renderMetricCatalog } = await import(
  dist('core/metrics/registry/catalog.js')
);
const { defaultMetricRegistry } = await import(
  dist('core/metrics/registry/default-registry.js')
);

const docPath = path.join(root, 'docs', 'metrics.md');
const doc = fs.readFileSync(docPath, 'utf8');
const start = doc.indexOf(START);
const end = doc.indexOf(END);
if (start < 0 || end < start) {
  console.error(`docs/metrics.md must contain ${START} and ${END}`);
  process.exit(1);
}

const catalog = renderMetricCatalog(defaultMetricRegistry()).trim();
const next = `${doc.slice(0, start + START.length)}\n\n${catalog}\n\n${doc.slice(end)}`;
if (next !== doc) fs.writeFileSync(docPath, next);
