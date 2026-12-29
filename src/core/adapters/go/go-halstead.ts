import type { Node } from 'web-tree-sitter';
import type { HalsteadCounts } from '../../../contracts/control-flow';
import { tokensOf } from './go-tokens';

const OPERAND_TYPES = new Set([
  'identifier',
  'field_identifier',
  'blank_identifier',
  'label_name',
  'int_literal',
  'float_literal',
  'imaginary_literal',
  'rune_literal',
  'nil',
  'true',
  'false',
  'iota',
]);

const STRINGS = new Set(['interpreted_string_literal', 'raw_string_literal']);
const SKIPPED = new Set([';', ')', ']', '}']);
const PAIRS = new Map([
  ['(', '()'],
  ['[', '[]'],
  ['{', '{}'],
]);

/** Strings compare by value, whatever their quotes. */
function stringValue(node: Node): string {
  return `string ${node.text.slice(1, -1)}`;
}

export function extractHalstead(root: Node): HalsteadCounts {
  const operators: string[] = [];
  const operands: string[] = [];
  for (const token of tokensOf(root)) {
    if (STRINGS.has(token.type)) {
      operands.push(stringValue(token));
    } else if (OPERAND_TYPES.has(token.type)) {
      operands.push(token.text);
    } else if (!token.isNamed && !SKIPPED.has(token.type)) {
      operators.push(PAIRS.get(token.type) ?? token.type);
    }
  }
  return {
    distinctOperators: new Set(operators).size,
    distinctOperands: new Set(operands).size,
    totalOperators: operators.length,
    totalOperands: operands.length,
  };
}
