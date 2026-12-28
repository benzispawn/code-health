import type { SourceFile } from 'ts-morph';
import { Node, SyntaxKind } from 'ts-morph';
import type { HalsteadCounts } from '../../../contracts/control-flow';
import { tokensOf } from './tokens';
import { isTypeOnlySyntax } from './type-only-syntax';

interface Tally {
  operators: string[];
  operands: string[];
}

const UNCOUNTED = new Set<SyntaxKind>([
  SyntaxKind.SemicolonToken,
  SyntaxKind.CloseParenToken,
  SyntaxKind.CloseBracketToken,
  SyntaxKind.CloseBraceToken,
  SyntaxKind.EndOfFileToken,
]);

/** Whitespace and comments, then the bracket that closes a list. */
const CLOSES_LIST = /^(?:\s|\/\/[^\n]*|\/\*[\s\S]*?\*\/)*[)\]}>]/;

const BRACKETS = new Map<SyntaxKind, string>([
  [SyntaxKind.OpenParenToken, '()'],
  [SyntaxKind.OpenBracketToken, '[]'],
  [SyntaxKind.OpenBraceToken, '{}'],
]);

const NAMED_OPERANDS = new Set<SyntaxKind>([
  SyntaxKind.Identifier,
  SyntaxKind.PrivateIdentifier,
  SyntaxKind.NumericLiteral,
  SyntaxKind.BigIntLiteral,
  SyntaxKind.RegularExpressionLiteral,
  SyntaxKind.TrueKeyword,
  SyntaxKind.FalseKeyword,
  SyntaxKind.NullKeyword,
  SyntaxKind.UndefinedKeyword,
  SyntaxKind.ThisKeyword,
  SyntaxKind.SuperKeyword,
]);

/** Pieces of a template that is interrupted by `${}`. */
const TEMPLATE_PARTS = new Set<SyntaxKind>([
  SyntaxKind.TemplateHead,
  SyntaxKind.TemplateMiddle,
  SyntaxKind.TemplateTail,
]);

export function extractHalstead(sourceFile: SourceFile): HalsteadCounts {
  const tally: Tally = { operators: [], operands: [] };
  for (const token of tokensOf(sourceFile, isTypeOnlySyntax)) {
    countToken(token, tally);
  }
  return {
    distinctOperators: new Set(tally.operators).size,
    distinctOperands: new Set(tally.operands).size,
    totalOperators: tally.operators.length,
    totalOperands: tally.operands.length,
  };
}

function countToken(token: Node, tally: Tally): void {
  const kind = token.getKind();
  if (TEMPLATE_PARTS.has(kind)) {
    countTemplatePart(token, tally);
  } else if (isString(token)) {
    tally.operands.push(`string ${token.getLiteralText()}`);
  } else if (NAMED_OPERANDS.has(kind) || kind === SyntaxKind.JsxText) {
    countOperand(token, tally);
  } else if (
    !UNCOUNTED.has(kind) &&
    !isSecondOfConditional(token) &&
    !isTrailingComma(token)
  ) {
    tally.operators.push(BRACKETS.get(kind) ?? token.getText());
  }
}

/** Strings compare by value, so the quote style does not matter. */
function isString(token: Node) {
  return (
    Node.isStringLiteral(token) || Node.isNoSubstitutionTemplateLiteral(token)
  );
}

function countOperand(token: Node, tally: Tally): void {
  const text = token.getText().trim();
  if (text) {
    tally.operands.push(text);
  }
}

/** The text is an operand when there is any; a following `${}` an operator. */
function countTemplatePart(token: Node, tally: Tally): void {
  const opensHole = token.getKind() !== SyntaxKind.TemplateTail;
  const text = token.getText().slice(1, opensHole ? -2 : -1);
  if (text) {
    tally.operands.push(`string ${text}`);
  }
  if (opensHole) {
    tally.operators.push('${}');
  }
}

/** A comma right before the closing bracket of its list separates nothing. */
function isTrailingComma(token: Node): boolean {
  if (token.getKind() !== SyntaxKind.CommaToken) {
    return false;
  }
  const rest = token.getSourceFile().getFullText().slice(token.getEnd());
  return CLOSES_LIST.test(rest);
}

/** `?` and `:` of a conditional are one operator, counted at the `?`. */
function isSecondOfConditional(token: Node): boolean {
  return (
    token.getKind() === SyntaxKind.ColonToken &&
    Node.isConditionalExpression(token.getParent())
  );
}
