import type { MetricDefinition } from './types';
import { validateDefinition } from './validate-definition';

export class MetricRegistry {
  private readonly definitions = new Map<string, MetricDefinition>();

  register(definition: MetricDefinition): void {
    validateDefinition(definition);
    this.assertRegistrable(definition);
    this.definitions.set(definition.id, definition);
  }

  get(id: string): MetricDefinition | undefined {
    return this.definitions.get(id);
  }

  all(): MetricDefinition[] {
    return [...this.definitions.values()];
  }

  /** Dependencies first; ties broken by id so order is deterministic. */
  resolveOrder(): MetricDefinition[] {
    const ordered: MetricDefinition[] = [];
    const done = new Set<string>();
    const pending = [...this.all()].sort((a, b) => a.id.localeCompare(b.id));
    while (pending.length > 0) {
      const index = pending.findIndex((d) =>
        d.requires.every((r) => done.has(r)),
      );
      const [next] = pending.splice(index, 1);
      if (!next) break;
      done.add(next.id);
      ordered.push(next);
    }
    return ordered;
  }

  private assertRegistrable(definition: MetricDefinition): void {
    const { id, requires } = definition;
    if (this.definitions.has(id)) {
      throw new Error(`Duplicate metric id "${id}"`);
    }
    if (requires.includes(id)) {
      throw new Error(`Metric "${id}" requires itself (cycle)`);
    }
    const ghost = requires.find((required) => !this.definitions.has(required));
    if (ghost !== undefined) {
      throw new Error(`Metric "${id}" requires unregistered metric "${ghost}"`);
    }
  }
}
