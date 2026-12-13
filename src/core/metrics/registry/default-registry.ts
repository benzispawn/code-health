import { complexityDefinitions } from './definitions/complexity';
import { couplingDefinitions } from './definitions/coupling';
import { qualityDefinitions } from './definitions/quality';
import { sizeDefinitions } from './definitions/size';
import { MetricRegistry } from './metric-registry';

/** Registration order is the order metrics appear in report output. */
export function defaultMetricRegistry(): MetricRegistry {
  const registry = new MetricRegistry();
  const definitions = [
    ...complexityDefinitions(),
    ...sizeDefinitions(),
    ...couplingDefinitions(),
    ...qualityDefinitions(),
  ];
  for (const definition of definitions) registry.register(definition);
  return registry;
}
