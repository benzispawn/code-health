import { describe, expect, it } from 'vitest';
import { parseSource } from './helpers/parse-source';

const halsteadOf = (source: string) => parseSource(source).halstead;

/** n1, n2 are distinct operators and operands; N1, N2 are totals. */
const counts = (n1: number, n2: number, N1: number, N2: number) => ({
  distinctOperators: n1,
  distinctOperands: n2,
  totalOperators: N1,
  totalOperands: N2,
});

const ADD = 'function add(a, b) { return a + b; }';
// operators: function () , {} return +
// operands: add a b a b
const ADD_COUNTS = counts(6, 3, 6, 5);

describe('typescriptAdapter Halstead counts', () => {
  it.each([
    // operators: const =    operands: a 1
    ['a declaration', 'const a = 1;', counts(2, 2, 2, 2)],
    ['a function', ADD, ADD_COUNTS],
    // operators: += ++      operands: x 1 x
    ['compound operators', 'x += 1; x++;', counts(2, 2, 2, 3)],
    // operators: ?. . () ,  operands: a b c d e
    ['member access and calls', 'a?.b.c(d, e);', counts(4, 5, 4, 5)],
    // operators: [] [] = +  operands: a 0 a 0 1
    ['index brackets', 'a[0] = a[0] + 1;', counts(3, 3, 4, 5)],
    // operators: const = [] and 8 commas
    // operands: v and the 9 elements
    [
      'every kind of literal',
      "const v = [1, 'two', /re/, `text`, true, false, null, undefined, this];",
      counts(4, 10, 11, 10),
    ],
    // operators: const = {} () {} return . ()
    // operands: o m super toString
    [
      'super',
      'const o = { m() { return super.toString(); } };',
      counts(6, 4, 8, 4),
    ],
    // operators: @ () class {}   operands: Injectable A
    ['a decorator', '@Injectable()\nclass A {}', counts(4, 2, 4, 2)],
  ])('counts %s', (_kind, source, expected) => {
    expect(halsteadOf(source)).toEqual(expected);
  });

  it.each([
    ['no semicolons', 'function add(a, b) { return a + b }'],
    ['extra semicolons', ';function add(a, b) { return a + b;; };'],
    ['line comments', `// if (x) y\n${ADD} // z`],
    ['block comments', `/** doc a + b */\n${ADD}\n/* c */`],
    [
      'type annotations',
      'function add(a: number, b: Array<string | null>): number { return a + b; }',
    ],
    [
      'type parameters',
      'function add<T extends object>(a, b) { return a + b; }',
    ],
    ['an interface', `interface P { x: number; f(): void }\n${ADD}`],
    ['a type alias', `type P<T> = { x?: T } | null;\n${ADD}`],
    [
      'import statements',
      `import fs from 'node:fs';\nimport * as p from 'p';\nimport { q } from 'q';\nimport type { R } from 'r';\nimport 's';\n${ADD}`,
    ],
  ])('is unchanged by %s', (_kind, source) => {
    expect(halsteadOf(source)).toEqual(ADD_COUNTS);
  });

  it.each([
    ['type assertions', '<const>a; a as b; a satisfies B; a!;', 'a; a; a; a;'],
    ['optional parameters', 'function f(a?) {}', 'function f(a) {}'],
    ['a this parameter', 'function f(this: W, a) {}', 'function f(a) {}'],
    ['an implements clause', 'class A implements B, C {}', 'class A {}'],
    ['declarations', `declare const x: number;\n${ADD}`, ADD],
    ['re-exports', `export * from 'a';\nexport { b } from 'c';\n${ADD}`, ADD],
    ['import-equals', `import x = require('a');\n${ADD}`, ADD],
    ['a type-only export', `export type { T } from 'a';\n${ADD}`, ADD],
    ['an index signature', 'class A { [key: string]: number }', 'class A {}'],
    ['a global namespace export', `export as namespace Lib;\n${ADD}`, ADD],
    [
      'abstract members',
      'abstract class A { abstract p?: string; abstract get g(): string; abstract m(): void }',
      'abstract class A {}',
    ],
    [
      'overload signatures',
      'function f(a);\nfunction f(a) {}',
      'function f(a) {}',
    ],
    ['quote style', `a('x', "x", \`x\`);`, `a('x', 'x', 'x');`],
  ])('ignores %s', (_kind, source, plain) => {
    expect(halsteadOf(source)).toEqual(halsteadOf(plain));
  });

  it.each([
    // operators: ? =     operands: x a b c
    ['a conditional as one operator', 'x = a ? b : c;', counts(2, 4, 2, 4)],
    // operators: ${}     operands: a b
    ['a template hole as one operator', '`a${b}`;', counts(1, 2, 1, 2)],
    // operators: enum {} operands: E A
    ['an enum', 'enum E { A }', counts(2, 2, 2, 2)],
    // operators: class extends {}  operands: A B
    ['a superclass', 'class A extends B {}', counts(3, 2, 3, 2)],
    // operators: class {} private =  operands: A x 1
    ['access modifiers', 'class A { private x = 1 }', counts(4, 3, 4, 3)],
  ])('counts %s', (_kind, source, expected) => {
    expect(halsteadOf(source)).toEqual(expected);
  });

  it.each([
    // operators: const = < > {} < /  >  operands: a p x p
    ['JSX with an expression', 'const a = <p>{x}</p>;', counts(6, 3, 8, 4)],
    // operators: const = < > < / >  operands: a p hi p
    ['JSX with text', 'const a = <p>hi</p>;', counts(5, 3, 7, 4)],
  ])('counts %s', (_kind, source, expected) => {
    expect(parseSource(source, 'tsx').halstead).toEqual(expected);
  });

  it.each([
    // operators: export {} as  operands: a b
    ['an export alias', 'export { a as b };', counts(3, 2, 3, 2)],
    // operators: export {}  operands: a
    ['a local export', 'export { a };', counts(2, 1, 2, 1)],
    // operators: abstract class {}  operands: A
    ['an abstract class', 'abstract class A {}', counts(3, 1, 3, 1)],
  ])('counts %s', (_kind, source, expected) => {
    expect(halsteadOf(source)).toEqual(expected);
  });

  it.each([
    ['a call', 'f(a, b)', 'f(a, b,)'],
    ['an array literal', 'x = [a, b];', 'x = [a, b,];'],
    ['an object literal', 'x = { a: 1, b: 2 };', 'x = { a: 1, b: 2, };'],
    ['a parameter list', 'function f(a, b) {}', 'function f(a, b,) {}'],
    ['enum members', 'enum E { A, B }', 'enum E { A, B, }'],
  ])('is unchanged by a trailing comma in %s', (_kind, plain, trailing) => {
    expect(halsteadOf(trailing)).toEqual(halsteadOf(plain));
  });

  it('still counts a separator comma as an operator', () => {
    // operators: () ,  operands: f a b
    expect(halsteadOf('f(a, b)')).toEqual(counts(2, 3, 2, 3));
  });

  it('counts no comma operator in a single-item list with a trailing comma', () => {
    // operators: = []  operands: x a
    expect(halsteadOf('x = [a,];')).toEqual(counts(2, 2, 2, 2));
  });

  it('counts a JSX comment as nothing', () => {
    const tsx = (source: string) => parseSource(source, 'tsx').halstead;

    expect(tsx('<p>{/* c */}</p>;')).toEqual(tsx('<p></p>;'));
  });

  it.each([
    ['an empty file', ''],
    ['only comments, imports and types', "// a\nimport 'b';\ntype C = D;\n"],
  ])('is all zeros for %s', (_kind, source) => {
    expect(halsteadOf(source)).toEqual(counts(0, 0, 0, 0));
  });
});
