import type { Node } from 'web-tree-sitter';
import type { HalsteadCounts } from '../../../contracts/control-flow';
import { tokensOf } from './python-tokens';

interface Tally {
  operators: string[];
  operands: string[];
}

const NOT_COUNTED = new Set([
  'import_statement',
  'import_from_statement',
  'future_import_statement',
  'type_alias_statement',
  'type',
]);

const OPERAND_TYPES = new Set([
  'identifier',
  'keyword_identifier',
  'integer',
  'float',
  'true',
  'false',
  'none',
  'ellipsis',
]);

const SKIPPED_TOKENS = new Set([';', '->', ')', ']', '}']);
const COLON_PARENTS = new Set(['pair', 'slice', 'lambda']);
const CLOSERS = new Set([')', ']', '}']);

/** A bare annotation, `x: int`, has no value and counts for nothing. */
function isSkipped(node: Node): boolean {
  return (
    NOT_COUNTED.has(node.type) ||
    (node.type === 'assignment' && !node.childForFieldName('right'))
  );
}

export function extractHalstead(root: Node): HalsteadCounts {
  const tally: Tally = { operators: [], operands: [] };
  countTokens(root, tally);
  return {
    distinctOperators: new Set(tally.operators).size,
    distinctOperands: new Set(tally.operands).size,
    totalOperators: tally.operators.length,
    totalOperands: tally.operands.length,
  };
}

function countTokens(root: Node, tally: Tally): void {
  for (const token of tokensOf(root, isSkipped)) {
    if (token.type === 'string') {
      countString(token, tally);
    } else if (OPERAND_TYPES.has(token.type)) {
      tally.operands.push(token.text);
    } else if (token.isNamed) {
      // Named leaves such as line continuations are not code.
    } else if (isOperator(token)) {
      tally.operators.push(BRACKET_PAIRS.get(token.type) ?? token.type);
    }
  }
}

const BRACKET_PAIRS = new Map([
  ['(', '()'],
  ['[', '[]'],
  ['{', '{}'],
]);

function isOperator(token: Node): boolean {
  if (SKIPPED_TOKENS.has(token.type)) {
    return false;
  }
  if (token.type === ':') {
    return COLON_PARENTS.has(token.parent?.type ?? '');
  }
  return token.type !== ',' || !isTrailingComma(token);
}

/** A comma right before the closing bracket, or the end, separates nothing. */
function isTrailingComma(comma: Node): boolean {
  let next = comma.nextSibling;
  while (next?.type === 'comment') {
    next = next.nextSibling;
  }
  return !next || CLOSERS.has(next.type);
}

/** Strings compare by value; f-string text is one operand, each `{}` an operator. */
function countString(node: Node, tally: Tally): void {
  const holes = node.namedChildren.filter(
    (child) => child.type === 'interpolation',
  );
  if (holes.length === 0) {
    tally.operands.push(`string ${stringValue(node)}`);
    return;
  }
  const text = node.namedChildren
    .filter((child) => child.type === 'string_content')
    .map((child) => child.text)
    .join('');
  if (text) {
    tally.operands.push(`string ${text}`);
  }
  for (const hole of holes) {
    tally.operators.push('{}');
    const expression = hole.childForFieldName('expression');
    if (expression) {
      countTokens(expression, tally);
    }
  }
}

function stringValue(node: Node): string {
  const open = node.firstChild?.text.length ?? 0;
  const close = node.lastChild?.text.length ?? 0;
  return node.text.slice(open, node.text.length - close);
}
