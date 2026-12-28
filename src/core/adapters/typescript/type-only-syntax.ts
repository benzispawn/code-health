/** TypeScript syntax that Halstead counting leaves out: types and imports. */
import { Node, SyntaxKind, ts } from 'ts-morph';

export function isTypeOnlySyntax(node: Node): boolean {
  return (
    isType(node) ||
    isTypeOnlyDeclaration(node) ||
    isTypeList(node) ||
    isThisParameter(node) ||
    isTypeToken(node)
  );
}

/** A type, except the superclass of a class, which is a value. */
function isType(node: Node): boolean {
  if (Node.isExpressionWithTypeArguments(node)) {
    return false;
  }
  if (Node.isHeritageClause(node)) {
    return node.getToken() === SyntaxKind.ImplementsKeyword;
  }
  // `void 0` is an expression, although `void` is also a type.
  const isVoidOperator = Node.isVoidExpression(node.getParent());
  return (
    Node.isTypeParameterDeclaration(node) || isTypeKind(node, isVoidOperator)
  );
}

function isTypeKind(node: Node, isVoidOperator: boolean): boolean {
  // The compiler's test, unlike `Node.isTypeNode`, includes keyword types.
  return ts.isTypeNode(node.compilerNode) && !isVoidOperator;
}

/** Declarations and imports that produce no code of their own. */
function isTypeOnlyDeclaration(node: Node): boolean {
  if (
    Node.isInterfaceDeclaration(node) ||
    Node.isTypeAliasDeclaration(node) ||
    Node.isIndexSignatureDeclaration(node) ||
    Node.isImportDeclaration(node) ||
    Node.isImportEqualsDeclaration(node) ||
    node.getKind() === SyntaxKind.NamespaceExportDeclaration
  ) {
    return true;
  }
  if (Node.isExportDeclaration(node)) {
    return node.isTypeOnly() || node.getModuleSpecifier() !== undefined;
  }
  return isDeclared(node) || isAbstractMember(node) || isSignature(node);
}

function isDeclared(node: Node): boolean {
  return Node.isModifierable(node) && node.hasModifier('declare');
}

/** An abstract method, property or accessor; not an abstract class. */
function isAbstractMember(node: Node): boolean {
  return (
    Node.isModifierable(node) &&
    node.hasModifier('abstract') &&
    !Node.isClassDeclaration(node) &&
    !Node.isClassExpression(node)
  );
}

/** Overloads have no body. */
function isSignature(node: Node): boolean {
  return (
    (Node.isFunctionDeclaration(node) ||
      Node.isMethodDeclaration(node) ||
      Node.isConstructorDeclaration(node)) &&
    node.getBody() === undefined
  );
}

/** `this: Type` only types `this`; the comma after it goes with it. */
function isThisParameter(node: Node): boolean {
  const target =
    node.getKind() === SyntaxKind.CommaToken ? node.getPreviousSibling() : node;
  return (
    target !== undefined &&
    Node.isParameterDeclaration(target) &&
    target.getName() === 'this'
  );
}

/** A list of type parameters or arguments, with its commas. */
function isTypeList(node: Node): boolean {
  if (node.getKind() !== SyntaxKind.SyntaxList) {
    return false;
  }
  const first = node.getFirstChild();
  return first !== undefined && isType(first);
}

/** Punctuation and keywords that only belong to type syntax. */
function isTypeToken(node: Node): boolean {
  const parent = node.getParent();
  switch (node.getKind()) {
    case SyntaxKind.AsKeyword:
      return Node.isAsExpression(parent);
    case SyntaxKind.SatisfiesKeyword:
      return true;
    case SyntaxKind.ExclamationToken:
      return !Node.isPrefixUnaryExpression(parent);
    case SyntaxKind.QuestionToken:
      return !Node.isConditionalExpression(parent);
    case SyntaxKind.LessThanToken:
    case SyntaxKind.GreaterThanToken:
      return !isValueAngle(parent);
    case SyntaxKind.ColonToken:
      return isAnnotationColon(node);
    default:
      return false;
  }
}

/** `<` and `>` of a comparison or of JSX. */
function isValueAngle(parent: Node | undefined): boolean {
  return (
    Node.isBinaryExpression(parent) ||
    (parent?.getKindName().startsWith('Jsx') ?? false)
  );
}

function isAnnotationColon(colon: Node): boolean {
  const next = colon.getNextSibling();
  return next !== undefined && isType(next);
}
