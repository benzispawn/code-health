import type { FileAnalysis } from '../../../shared/types/project-health';
import type { MetricRegistry } from './metric-registry';
import type { MetricCollectContext, MetricPatches } from './types';

/**
 * Runs the collect step of every registered metric, dependencies first, so
 * each one sees the values of the metrics it requires. Returns new files.
 */
export function collectMetrics(
  registry: MetricRegistry,
  files: FileAnalysis[],
  context: MetricCollectContext,
): FileAnalysis[] {
  return registry
    .resolveOrder()
    .reduce(
      (current, definition) =>
        definition.collect
          ? applyPatches(current, definition.collect(current, context))
          : current,
      files,
    );
}

function applyPatches(
  files: FileAnalysis[],
  patches: MetricPatches,
): FileAnalysis[] {
  return files.map((file) => ({
    ...file,
    metrics: { ...file.metrics, ...patches.get(file.path) },
  }));
}
