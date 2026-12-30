import type { Node } from 'web-tree-sitter';
import type { HalsteadCounts } from '../../../contracts/control-flow';
import { tokensOf } from './rust-tokens';

const OPERAND_TYPES = new Set([
  'identifier',
  'field_identifier',
  'integer_literal',
  'float_literal',
  'char_literal',
  'boolean_literal',
  'self',
  'crate',
  'super',
  'type_identifier',
  'metavariable',
]);

const STRINGS = new Set(['string_literal', 'raw_string_literal']);
const SKIPPED = new Set([';', ')', ']', '}']);
const PAIRS = new Map([
  ['(', '()'],
  ['[', '[]'],
  ['{', '{}'],
]);

/** Strings compare by value, whatever their quotes. */
function stringValue(node: Node): string {
  const value = node.text.replace(/^b?r?#*"/, '').replace(/"#*$/, '');
  return `string ${value}`;
}

export function extractHalstead(root: Node): HalsteadCounts {
  const operators: string[] = [];
  const operands: string[] = [];
  for (const token of tokensOf(root)) {
    if (STRINGS.has(token.type)) {
      operands.push(stringValue(token));
    } else if (OPERAND_TYPES.has(token.type)) {
      operands.push(token.text);
    } else if (token.type === 'mutable_specifier') {
      operators.push('mut');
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
