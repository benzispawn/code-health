import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import type { FileModel } from '../../src/contracts/file-model';
import { pythonAdapter } from '../../src/core/adapters/python/python-adapter';

let cwd: string;

beforeEach(() => {
  cwd = fs.mkdtempSync(path.join(os.tmpdir(), 'code-health-pyhalstead-'));
});

afterEach(() => {
  fs.rmSync(cwd, { recursive: true, force: true });
});

async function parseOne(source: string): Promise<FileModel> {
  const file = path.join(cwd, 'sample.py');
  fs.writeFileSync(file, source);
  const sources = await pythonAdapter.load({ cwd, files: [file] });
  return sources.parse(file);
}

const halsteadOf = async (source: string) => (await parseOne(source)).halstead;
const codeLinesOf = async (source: string) =>
  (await parseOne(source)).codeLines;

/** n1, n2 are distinct operators and operands; N1, N2 are totals. */
const counts = (n1: number, n2: number, N1: number, N2: number) => ({
  distinctOperators: n1,
  distinctOperands: n2,
  totalOperators: N1,
  totalOperands: N2,
});

const ADD = 'def add(a, b):\n    return a + b\n';
// operators: def () , return +
// operands: add a b a b
const ADD_COUNTS = counts(5, 3, 5, 5);

describe('pythonAdapter Halstead counts', () => {
  it.each([
    // operators: =   operands: x 1
    ['an assignment', 'x = 1\n', counts(1, 2, 1, 2)],
    // The block-opening ':' is not an operator.
    ['a function', ADD, ADD_COUNTS],
    // operators: = [] and 9 commas
    // operands: a self cls 1 2.5 's' True False None ...
    // (the two strings are one value, so 10 distinct, 11 total)
    [
      'every kind of operand',
      'a = [self, cls, 1, 2.5, \'s\', "s", True, False, None, ...]\n',
      counts(3, 10, 11, 11),
    ],
    // operators: def () , if not and or is return elif in else
    //   (return three times) = 12 distinct, 14 total
    // operands: f x y | x y x None | 1 | x y | 2 | 3
    [
      'keywords',
      [
        'def f(x, y):',
        '    if not x and y or x is None:',
        '        return 1',
        '    elif x in y:',
        '        return 2',
        '    else:',
        '        return 3',
        '',
      ].join('\n'),
      counts(12, 7, 14, 12),
    ],
    // operators: for in while -=   operands: i xs i i 1
    [
      'loops',
      'for i in xs:\n    while i:\n        i -= 1\n',
      counts(4, 3, 4, 5),
    ],
    // operators: class =   operands: A x 1
    ['a class', 'class A:\n    x = 1\n', counts(2, 3, 2, 3)],
    // operators: = lambda : *   (the lambda ':' counts)  operands: f x x 2
    ['a lambda', 'f = lambda x: x * 2\n', counts(4, 3, 4, 4)],
    // operators: = {} :   operands: d k 1
    ['a dict colon', 'd = {"k": 1}\n', counts(3, 3, 3, 3)],
    // operators: = [] :   operands: x y 1 2
    ['a slice colon', 'x = y[1:2]\n', counts(3, 4, 3, 4)],
    // operators: . () [] = {} :   operands: a b c d e f
    ['member access and brackets', 'a.b(c)[d] = {e: f}\n', counts(6, 6, 6, 6)],
    // operators: = twice   operands: a x b x ('x' is one value)
    ['strings by value', 'a = \'x\'\nb = "x"\n', counts(1, 3, 2, 4)],
    // operators: @ . () def () return   operands: app route /x f 1
    [
      'a decorator',
      '@app.route("/x")\ndef f():\n    return 1\n',
      counts(5, 5, 6, 5),
    ],
    // operators: = {}   operands: s "hi " name
    ['an f-string', 's = f"hi {name}"\n', counts(2, 3, 2, 3)],
    // operators: = {} {}   operands: s a b
    ['adjacent f-string fields', 's = f"{a}{b}"\n', counts(2, 3, 3, 3)],
  ])('counts %s', async (_kind, source, expected) => {
    expect(await halsteadOf(source)).toEqual(expected);
  });

  it.each([
    ['newlines instead of semicolons', 'a = 1\nb = 2\n'],
    ['semicolons', 'a = 1; b = 2\n'],
    ['a trailing semicolon', 'a = 1; b = 2;\n'],
  ])('does not count statement breaks: %s', async (_kind, source) => {
    // operators: = =   operands: a 1 b 2
    expect(await halsteadOf(source)).toEqual(counts(1, 4, 2, 4));
  });

  it.each([
    // operators: = [] , ,   operands: x 1 2
    ['a list', 'x = [1, 2,]\n', counts(3, 3, 3, 3)],
    // operators: = ()   operands: t 1
    ['a one-item tuple', 't = (1,)\n', counts(2, 2, 2, 2)],
    // operators: () ,   operands: f a b
    ['a call', 'f(\n    a,\n    b,\n)\n', counts(2, 3, 2, 3)],
  ])('does not count a trailing comma in %s', async (_kind, source, want) => {
    expect(await halsteadOf(source)).toEqual(want);
  });

  it('does not count docstrings of a module, class or function', async () => {
    const source = [
      '"""Module."""',
      'class A:',
      '    """Class."""',
      '    def f(self):',
      '        """Function."""',
      '        return 1',
      '',
    ].join('\n');

    // operators: class def () return   operands: A f self 1
    expect(await halsteadOf(source)).toEqual(counts(4, 4, 4, 4));
  });

  it('does not count # comments', async () => {
    // operators: =   operands: x 1
    expect(await halsteadOf('# if a + b\nx = 1  # c\n')).toEqual(
      counts(1, 2, 1, 2),
    );
  });

  it.each([
    // The annotations, the return arrow and the type go; the rest stays.
    // operators: def () , = return   operands: f a b None a
    [
      'parameters and returns',
      'def f(a: int, b: list[str] = None) -> bool:\n    return a\n',
      counts(5, 4, 5, 5),
    ],
    // operators: =   operands: x 1
    ['an annotated variable', 'x: int = 1\n', counts(1, 2, 1, 2)],
    ['a bare annotation', 'x: int\n', counts(0, 0, 0, 0)],
  ])('does not count type annotations on %s', async (_kind, source, want) => {
    expect(await halsteadOf(source)).toEqual(want);
  });

  it('does not count imports or type aliases', async () => {
    const source = [
      'import os',
      'from a.b import c as d',
      'type X = int | str',
      'x = 1',
      '',
    ].join('\n');

    // operators: =   operands: x 1
    expect(await halsteadOf(source)).toEqual(counts(1, 2, 1, 2));
  });

  it.each([
    ['an empty file', ''],
    ['only comments and a docstring', '"""Doc."""\n# nothing\n'],
  ])('gives all zeros for %s', async (_kind, source) => {
    expect(await halsteadOf(source)).toEqual(counts(0, 0, 0, 0));
  });
});

describe('pythonAdapter Halstead counts: edge cases', () => {
  it.each([
    // operators: = [] ,  operands: x 1 2
    [
      'a trailing comma before a comment and ]',
      'x = [1, 2,  # note\n]\n',
      counts(3, 3, 3, 3),
    ],
    // operators: = {} :  operands: x 1 2
    ['a trailing comma before }', 'x = {1: 2,}\n', counts(3, 3, 3, 3)],
    // operators: = () ,  operands: x 1
    ['a one-element tuple', 'x = (1,)\n', counts(2, 2, 2, 2)],
    // operators: = + ; operands: x 1 2; the continuation is not code
    ['a line continuation', 'x = 1 + \\\n    2\n', counts(2, 3, 2, 3)],
    // operators: = () [] + {} :  operands: y f x 0 1 2
    ['each kind of bracket', 'y = f(x)[0] + {1: 2}\n', counts(6, 6, 6, 6)],
    // operators: = ; operands: match 1
    ['a soft keyword used as a name', 'match = 1\n', counts(1, 2, 1, 2)],
    [
      'a future import',
      'from __future__ import annotations\n',
      counts(0, 0, 0, 0),
    ],
    // operators: = ; operands: x and the empty string
    ['an empty string', 'x = ""\n', counts(1, 2, 1, 2)],
    // "ab" and "a\tb" are different values; operators: = =
    ['strings with an escape', 'x = "ab"\ny = "a\\tb"\n', counts(1, 4, 2, 4)],
    // f-string text is one operand however the holes split it: ab, with x
    [
      'an f-string split around a hole',
      'x = f"a{x}b"\ny = f"ab{x}"\n',
      counts(2, 3, 4, 6),
    ],
    // f"ab{x}" and "ab" share the text operand: x y ab x
    [
      'an f-string and a string with the same text',
      'y = f"ab{x}"\nz = "ab"\n',
      counts(2, 4, 3, 5),
    ],
    // `{}` of a hole and `{}` of a dict are the same operator
    ['a hole and a dict', 'a = {}\nb = f"{a}"\n', counts(2, 2, 4, 3)],
  ])('counts %s', async (_label, source, expected) => {
    expect(await halsteadOf(source)).toEqual(expected);
  });
});

describe('pythonAdapter codeLines', () => {
  it.each([
    ['nothing', '', 0],
    ['blank lines and comment lines', 'x = 1\n\n# c\n   # d\ny = 2\n', 2],
    ['a single-line module docstring', '"""Doc."""\nx = 1\n', 1],
    ['a multi-line module docstring', '"""Doc\nmore\n"""\nx = 1\n', 1],
    [
      'class and function docstrings',
      'class A:\n    """C."""\n    def f(self):\n        """One\n        two."""\n        return 1\n',
      3,
    ],
    ['a trailing comment', 'x = 1  # note\n', 1],
    ['a "#" inside a string', 'x = "# not a comment"\n', 1],
    ['a line holding only a closing bracket', 'x = [\n    1,\n]\n', 3],
    ['a multi-line string value', 'x = """a\nb"""\n', 2],
  ])('does not count %s as code', async (_kind, source, expected) => {
    expect(await codeLinesOf(source)).toBe(expected);
  });
});
