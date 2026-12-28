/**
 * Cyclomatic, cognitive and NPath values of one unit, by
 * `docs/counting-rules.md`. Reports do not use them yet.
 */
import type {
  ControlFlowNode,
  UnitModel,
} from '../../../contracts/control-flow';
import { cognitiveScore } from './cognitive-score';
import { allNodes } from './control-flow-children';
import { pathsThrough } from './npath-count';

export function cyclomaticOf(unit: UnitModel): number {
  return allNodes(unit.body).reduce(
    (total, node) => total + decisionsAt(node),
    1,
  );
}

export function cognitiveOf(unit: UnitModel): number {
  const callsItself = allNodes(unit.body).some(
    (node) => node.kind === 'recursion',
  );
  const recursion = callsItself ? 1 : 0;
  return cognitiveScore(unit.body, 0) + recursion;
}

export function npathOf(unit: UnitModel): number {
  return pathsThrough(unit.body);
}

function decisionsAt(node: ControlFlowNode): number {
  switch (node.kind) {
    case 'if':
    case 'loop':
    case 'conditional':
    case 'logical':
    case 'logical-assignment':
      return 1;
    case 'switch':
      return node.cases.filter((item) => !item.isDefault).length;
    case 'try':
      return node.handlers.length;
    default:
      return 0;
  }
}
