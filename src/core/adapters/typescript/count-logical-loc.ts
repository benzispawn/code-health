import type { SourceFile } from 'ts-morph';
import { SyntaxKind } from 'ts-morph';

export function countLogicalLoc(sourceFile: SourceFile): number {
  return sourceFile
    .getDescendants()
    .filter((node) => isLogicalStatement(node.getKind())).length;
}

function isLogicalStatement(kind: SyntaxKind): boolean {
  switch (kind) {
    case SyntaxKind.VariableStatement:
    case SyntaxKind.ExpressionStatement:
    case SyntaxKind.ReturnStatement:
    case SyntaxKind.IfStatement:
    case SyntaxKind.ForStatement:
    case SyntaxKind.ForInStatement:
    case SyntaxKind.ForOfStatement:
    case SyntaxKind.WhileStatement:
    case SyntaxKind.DoStatement:
    case SyntaxKind.SwitchStatement:
    case SyntaxKind.TryStatement:
    case SyntaxKind.ThrowStatement:
    case SyntaxKind.BreakStatement:
    case SyntaxKind.ContinueStatement:
      return true;
    default:
      return false;
  }
}
