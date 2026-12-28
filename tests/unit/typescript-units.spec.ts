import { describe, expect, it } from 'vitest';
import { parseSource } from './helpers/parse-source';

function unitsOf(source: string) {
  return [...parseSource(source).units].sort(
    (a, b) => a.lineStart - b.lineStart,
  );
}

const names = (source: string) => unitsOf(source).map((unit) => unit.name);

describe('typescriptAdapter units', () => {
  it.each([
    ['function declaration', 'function run() {}', 'run'],
    ['constructor', 'class A {\n  constructor() {}\n}', 'constructor'],
    ['method', 'class A {\n  run() {}\n}', 'run'],
    ['getter', 'class A {\n  get value() { return 1; }\n}', 'value'],
    ['setter', 'class A {\n  set value(v: number) {}\n}', 'value'],
    ['class property arrow', 'class A {\n  run = () => 1;\n}', 'run'],
    ['object literal method', 'const o = {\n  run() {},\n};', 'run'],
    ['top-level arrow', 'const run = () => 1;', 'run'],
    ['top-level function expression', 'const run = function () {};', 'run'],
  ])('takes a %s as one unit', (_kind, source, name) => {
    const units = unitsOf(source);

    expect(units).toHaveLength(1);
    expect(units[0].name).toContain(name);
  });

  it.each([
    ['a callback', 'run((x) => x);', 1],
    ['an immediately invoked function', '(() => {})();', 1],
    ['arrows in an object literal', 'const o = { a: () => 1, b: () => 2 };', 2],
    ['arrows in an array literal', 'const list = [() => 1, () => 2];', 2],
    ['an abstract method', 'abstract class A { abstract m(): void; }', 0],
    ['a long concatenation', `function f() { ${'"a" + '.repeat(3000)}1; }`, 1],
  ])('counts the units of %s', (_case, source, count) => {
    expect(unitsOf(source)).toHaveLength(count);
  });

  it('names a callback anonymous', () => {
    expect(names('run(() => 1);')).toEqual(['anonymous']);
  });

  it('starts a unit at its decorators', () => {
    const units = unitsOf('class A {\n  @Get()\n  @Auth()\n  run() {}\n}');

    expect([units[0].lineStart, units[0].lineEnd]).toEqual([2, 4]);
  });

  it('keeps every unit of a class apart, with its lines', () => {
    const units = unitsOf(
      [
        'class A {',
        '  constructor() {}',
        '  get value() {',
        '    return 1;',
        '  }',
        '  set value(v: number) {}',
        '  run = () => 1;',
        '}',
        '',
      ].join('\n'),
    );

    expect(units.map(({ lineStart, lineEnd }) => [lineStart, lineEnd])).toEqual(
      [
        [2, 2],
        [3, 5],
        [6, 6],
        [7, 7],
      ],
    );
  });

  it('folds nested functions into the enclosing unit', () => {
    const source = [
      'function outer(list: number[]) {',
      '  function inner() {}',
      '  const arrow = () => 1;',
      '  const o = { method() {} };',
      '  class Local { run() {} }',
      '  return list.map(function (x) { return x; });',
      '}',
    ].join('\n');

    expect(names(source)).toEqual(['outer']);
  });

  it.each([
    ['a call expression', 'const made = factory(a, b);'],
    ['a plain value', 'const value = 3;'],
    ['code outside every function', 'if (a) {\n  b();\n}'],
    ['a signature without a body', 'declare function run(): void;'],
  ])('finds no unit in %s', (_kind, source) => {
    expect(unitsOf(source)).toEqual([]);
  });

  it('counts an overloaded function once', () => {
    const source = [
      'function f(a: string): void;',
      'function f(a: number): void;',
      'function f(a: unknown) {}',
    ].join('\n');

    expect(names(source)).toEqual(['f']);
  });
});

describe('typescriptAdapter codeLines', () => {
  it('counts lines that are neither blank nor only comment', () => {
    const source = [
      '// header', //                comment only
      '', //                         blank
      '/* block', //                 comment only
      ' * more', //                  comment only
      ' */', //                      comment only
      'const a = 1; // trailing', // code
      '/* lead */ const b = 2;', //  code
      'const c = `', //              code
      '// inside template text', //  code
      '`;', //                       code
      '',
    ].join('\n');

    expect(parseSource(source).codeLines).toBe(5);
  });

  it.each([
    ['a blank line in a comment', 'a();\n/*\n\n*/\n', 'ts', 1],
    ['a blank line in a template', 'const s = `x\n\ny`;', 'ts', 2],
    [
      'a JSX comment',
      'const a = (\n  <p>\n    {/* c */}\n  </p>\n);',
      'tsx',
      4,
    ],
  ] as const)('leaves out %s', (_case, source, extension, expected) => {
    expect(parseSource(source, extension).codeLines).toBe(expected);
  });

  it.each([
    ['an empty file', ''],
    ['a file of comments', '// a\n/* b\n c */\n'],
  ])('is 0 for %s', (_kind, source) => {
    expect(parseSource(source).codeLines).toBe(0);
  });
});
