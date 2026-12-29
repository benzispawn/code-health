import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import type { UnitModel } from '../../src/contracts/control-flow';
import { pythonAdapter } from '../../src/core/adapters/python/python-adapter';
import {
  cognitiveOf,
  cyclomaticOf,
  npathOf,
} from '../../src/core/metrics/complexity/control-flow-complexity';

let cwd: string;

beforeEach(() => {
  cwd = fs.mkdtempSync(path.join(os.tmpdir(), 'code-health-pyunits-'));
});

afterEach(() => {
  fs.rmSync(cwd, { recursive: true, force: true });
});

async function unitsOf(source: string): Promise<UnitModel[]> {
  const file = path.join(cwd, 'sample.py');
  fs.writeFileSync(file, source);
  const sources = await pythonAdapter.load({ cwd, files: [file] });
  return [...sources.parse(file).units].sort(
    (a, b) => a.lineStart - b.lineStart,
  );
}

async function onlyUnit(source: string): Promise<UnitModel> {
  const units = await unitsOf(source);
  expect(units).toHaveLength(1);
  return units[0];
}

const valuesOf = (unit: UnitModel) => ({
  cyclomatic: cyclomaticOf(unit),
  cognitive: cognitiveOf(unit),
  npath: npathOf(unit),
});

/** `def f(a, b, c, xs):` around `body`, indented. */
const inFunction = (body: string): string =>
  `def f(a, b, c, xs):\n${body
    .split('\n')
    .map((line) => `    ${line}`)
    .join('\n')}\n`;

async function valuesOfBody(body: string) {
  return valuesOf(await onlyUnit(inFunction(body)));
}

describe('python units: extraction', () => {
  it('takes defs, methods, async defs and lambdas, with decorator lines', async () => {
    const units = await unitsOf(
      [
        '@deco', // 1
        'def top(a):', // 2
        '    return a', // 3
        '', // 4
        'class A:', // 5
        '    x = 1', // 6
        '    def m(self):', // 7
        '        return 1', // 8
        '', // 9
        '    async def am(self):', // 10
        '        return 2', // 11
        '', // 12
        'double = lambda v: v', // 13
        '',
      ].join('\n'),
    );

    expect(units.map((u) => [u.name, u.lineStart, u.lineEnd])).toEqual([
      ['top', 1, 3],
      ['m', 7, 8],
      ['am', 10, 11],
      ['double', 13, 13],
    ]);
  });

  it('names a lambda that is not assigned anonymous', async () => {
    const units = await unitsOf('items = sorted(xs, key=lambda v: v)\n');

    expect(units.map((u) => u.name)).toEqual(['anonymous']);
  });

  it('folds nested defs and lambdas into their unit', async () => {
    const units = await unitsOf(
      'def f():\n    def g():\n        return 1\n    h = lambda: 2\n    return g\n',
    );

    expect(units.map((u) => u.name)).toEqual(['f']);
  });

  it('does not count class-body statements outside methods', async () => {
    const units = await unitsOf(
      'class A:\n    if X:\n        y = 1 if X else 2\n    def m(self):\n        return 1\n',
    );

    expect(units.map((u) => u.name)).toEqual(['m']);
    expect(cyclomaticOf(units[0])).toBe(1);
  });

  it('counts decorator expressions and parameter defaults in the unit', async () => {
    // Each holds one conditional expression: cyclomatic 2, cognitive 1.
    const decorated = await onlyUnit(
      '@deco(1 if x else 2)\ndef f():\n    return 1\n',
    );
    const defaulted = await onlyUnit(
      'def f(a, b=1 if x else 2):\n    return a\n',
    );

    expect([decorated.lineStart, decorated.lineEnd]).toEqual([1, 3]);
    for (const unit of [decorated, defaulted]) {
      expect([cyclomaticOf(unit), cognitiveOf(unit)]).toEqual([2, 1]);
    }
  });
});

describe('python units: values by construct', () => {
  // Hand counts: cyclomatic = 1 + decisions, cognitive per the Python rules,
  // NPath per the Python rules.
  it.each([
    // 1 + if = 2; if 1; then 1 + else 1 = 2.
    ['if', 'if a:\n    x = 1', { cyclomatic: 2, cognitive: 1, npath: 2 }],
    // 1 + if + elif = 3; if 1 + elif 1 + else 1 = 3; 1 + (1 + 1) = 3.
    [
      'if/elif/else',
      'if a:\n    x = 1\nelif b:\n    x = 2\nelse:\n    x = 3',
      { cyclomatic: 3, cognitive: 3, npath: 3 },
    ],
    // 1 + conditional = 2; 1; return of a conditional = 0 + 2 = 2.
    [
      'conditional expression',
      'return 1 if a else 2',
      { cyclomatic: 2, cognitive: 1, npath: 2 },
    ],
    // 1 + for = 2 (else adds nothing); 1; body 1 + 0 + 1 = 2.
    [
      'for with else',
      'for x in xs:\n    y = x\nelse:\n    y = 0',
      { cyclomatic: 2, cognitive: 1, npath: 2 },
    ],
    [
      'while with else',
      'while a:\n    x = 1\nelse:\n    x = 0',
      { cyclomatic: 2, cognitive: 1, npath: 2 },
    ],
    // with, assert and walrus add nothing; try/finally: (1 + 0) * 1 = 1.
    [
      'with, assert, walrus, finally',
      'with a as fh:\n    assert b, "x"\n    n = (m := 3)\ntry:\n    x = 1\nfinally:\n    x = 2',
      { cyclomatic: 1, cognitive: 0, npath: 1 },
    ],
    // 1 + 2 excepts = 3; 2; try else ignored: (1 + 1 + 1) * 1 = 3.
    [
      'try with two excepts, else and finally',
      'try:\n    x = 1\nexcept A:\n    x = 2\nexcept B:\n    x = 3\nelse:\n    x = 4\nfinally:\n    x = 5',
      { cyclomatic: 3, cognitive: 2, npath: 3 },
    ],
    // 1 + case 1 + case 2 (guard and `case _` add nothing) = 3; match 1;
    // 3 case bodies + 0 for the wildcard = 3.
    [
      'match with case _ and a guard',
      'match a:\n    case 1:\n        x = 1\n    case 2 if b:\n        x = 2\n    case _:\n        x = 3',
      { cyclomatic: 3, cognitive: 1, npath: 3 },
    ],
    // 1 + 3 cases = 4; 1; 3 bodies + 1 without a wildcard = 4.
    [
      'match without case _',
      'match a:\n    case 1:\n        x = 1\n    case 2:\n        x = 2\n    case 3:\n        x = 3',
      { cyclomatic: 4, cognitive: 1, npath: 4 },
    ],
    // 1 + and + or = 3; runs and, or = 2; return with 2 bools = 2.
    [
      'and then or',
      'return a and b or c',
      { cyclomatic: 3, cognitive: 2, npath: 2 },
    ],
    // 1 + 2 = 3; one run = 1; 2.
    [
      'a run of and',
      'return a and b and c',
      { cyclomatic: 3, cognitive: 1, npath: 2 },
    ],
    // 1 + 3 = 4; for 1 + if 2 + while 3 = 6; while 2, if 3, for 4.
    [
      'for, if, while nested',
      'for x in xs:\n    if a:\n        while b:\n            y = 1',
      { cyclomatic: 4, cognitive: 6, npath: 4 },
    ],
  ])('%s', async (_name, body, expected) => {
    expect(await valuesOfBody(body)).toEqual(expected);
  });

  it('counts async for like for', async () => {
    const unit = await onlyUnit(
      'async def f(xs):\n    async for x in xs:\n        y = x\n',
    );

    // 1 + 1; 1; 1 + 0 + 1.
    expect(valuesOf(unit)).toEqual({ cyclomatic: 2, cognitive: 1, npath: 2 });
  });
});

describe('python units: comprehensions', () => {
  it.each([
    // 1 + for + 2 if clauses = 4; one loop = 1; 1 + bool 2 + 1 = 4.
    [
      'two if filters',
      'ys = [x for x in xs if x if a]',
      { cyclomatic: 4, cognitive: 1, npath: 4 },
    ],
    // 1 + for + extra for + if = 4; one loop = 1; 1 + 2 + 1 = 4.
    [
      'two for clauses and a filter',
      'ys = [x for r in xs for x in r if x]',
      { cyclomatic: 4, cognitive: 1, npath: 4 },
    ],
    // 1 + for + if + and = 4; loop 1 + one run 1 = 2; 1 + (and 1 + if 1) + 1 = 4.
    [
      'a filter with and',
      'ys = [x for x in xs if x and a]',
      { cyclomatic: 4, cognitive: 2, npath: 4 },
    ],
    // 1 + for = 2; 1; 1 + 0 + 1 = 2.
    [
      'a plain comprehension',
      'ys = {x: 1 for x in xs}',
      { cyclomatic: 2, cognitive: 1, npath: 2 },
    ],
  ])('%s', async (_name, body, expected) => {
    expect(await valuesOfBody(body)).toEqual(expected);
  });

  it('raises nesting for a comprehension inside an if', async () => {
    // 1 + if + for = 3; if 1, loop 1 + nesting 1 = 2 => 3.
    const values = await valuesOfBody('if a:\n    ys = [x for x in xs]');

    expect([values.cyclomatic, values.cognitive]).toEqual([3, 3]);
  });
});

describe('python units: recursion and nesting', () => {
  it('counts a call to the unit itself once', async () => {
    const unit = await onlyUnit(
      'def fact(n):\n    if n:\n        return n * fact(n - 1)\n    return 1\n',
    );

    // 1 + if = 2; if 1 + recursion 1 = 2; (return 1 + 0 + 1) * 1 = 2.
    expect(valuesOf(unit)).toEqual({ cyclomatic: 2, cognitive: 2, npath: 2 });
  });

  it.each(['self', 'cls'])('counts %s.name() as recursion', async (owner) => {
    const unit = await onlyUnit(
      `class A:\n    def go(${owner}, n):\n        if n:\n            ${owner}.go(n - 1)\n`,
    );

    // Cognitive: if 1 + recursion 1.
    expect(cognitiveOf(unit)).toBe(2);
  });

  it('does not count another name or object as recursion', async () => {
    const unit = await onlyUnit(
      'class A:\n    def go(self, n):\n        if n:\n            other.go(n - 1)\n            self.stop()\n',
    );

    expect(cognitiveOf(unit)).toBe(1);
  });

  it('adds 0 for a nested def and raises nesting inside it', async () => {
    const unit = await onlyUnit(
      'def f(a):\n    def inner(b):\n        if b:\n            return 1\n    return inner(a)\n',
    );

    // 1 + if = 2; if at nesting 1 = 2; inner body 2 * return 1 = 2.
    expect(valuesOf(unit)).toEqual({ cyclomatic: 2, cognitive: 2, npath: 2 });
  });

  it('raises nesting inside a nested lambda', async () => {
    const unit = await onlyUnit(
      'def f(a):\n    g = lambda v: 1 if v else 2\n    return g\n',
    );

    // 1 + conditional = 2; conditional at nesting 1 = 1 + 1 = 2.
    expect([cyclomaticOf(unit), cognitiveOf(unit)]).toEqual([2, 2]);
  });
});

describe('python units: realistic function', () => {
  const SHIP = [
    'def ship(order, rush=False):',
    '    if not order or not order.items:',
    '        return 0',
    '    total = 0',
    '    for item in order.items:',
    '        if item.taxed and not item.exempt:',
    '            total += item.price * 1.2',
    '        elif item.price:',
    '            total += item.price',
    '        else:',
    '            total += 0',
    '    try:',
    '        total = round(total)',
    '    except ValueError:',
    '        total = 0',
    '    return total + 10 if rush else total',
    '',
  ].join('\n');

  it('gives cyclomatic 9, cognitive 10 and NPath 60', async () => {
    // Cyclomatic: 1 + if + or + for + if + and + elif + except + conditional = 9.
    // Cognitive: if 1 + or 1 = 2; for 1; inner if (nesting 1) 2 + and 1;
    //   elif 1; else 1 = 6; except 1; conditional 1 => 2 + 6 + 1 + 1 = 10.
    // NPath: first if 1 + bool 1 + else 1 = 3; total = 0 is 1;
    //   for: inner if (1 + bool 1 + (1 + 0 + 1)) = 4, so 4 + 0 + 1 = 5;
    //   try (1 + 1) * 1 = 2; return conditional 0 + 2 = 2 => 3*1*5*2*2 = 60.
    expect(valuesOf(await onlyUnit(SHIP))).toEqual({
      cyclomatic: 9,
      cognitive: 10,
      npath: 60,
    });
  });
});

describe('python units: comprehension NPath wherever it appears', () => {
  // A comprehension is body 1 + bool 0 + 1 = 2 paths and multiplies in.
  it.each([
    // return 1 * 2 = 2; cyclomatic 1 + for = 2; cognitive 1.
    ['a return value', 'return [x for x in xs]', [2, 1, 2]],
    // statement 1 * 2 = 2; cyclomatic 2; cognitive 1.
    ['a call argument', 'total = sum(x for x in xs)', [2, 1, 2]],
    // if (1 + 0 + 1) = 2, times 2 = 4; cyclomatic 1 + if + for = 3;
    // cognitive if 1 + loop 1 = 2.
    ['an if condition', 'if any(x for x in xs):\n    y = 1', [3, 2, 4]],
  ])('multiplies a comprehension in %s', async (_name, body, expected) => {
    const values = await valuesOfBody(body);

    expect([values.cyclomatic, values.cognitive, values.npath]).toEqual(
      expected,
    );
  });
});

describe('python units: else clause of for, while and try', () => {
  // The else body's own decisions count for cyclomatic and cognitive; NPath
  // ignores the clause (no paths added, no multiplication).
  it.each([
    // 1 + for + if = 3; for 1 + if 1 (the else adds no nesting) = 2;
    // NPath: for (1 + 0 + 1) = 2, else ignored.
    [
      'for/else',
      'for x in xs:\n    y = x\nelse:\n    if a:\n        y = 0',
      { cyclomatic: 3, cognitive: 2, npath: 2 },
    ],
    // Same counts with while: 1 + while + if = 3; 2; (1 + 0 + 1) = 2.
    [
      'while/else',
      'while b:\n    y = 1\nelse:\n    if a:\n        y = 0',
      { cyclomatic: 3, cognitive: 2, npath: 2 },
    ],
    // 1 + except + if = 3; except 1 + if 1 = 2; NPath: (1 + 1) * 1 = 2,
    // the else is ignored so it does not multiply by its own 2 paths.
    [
      'try/except/else',
      'try:\n    x = 1\nexcept A:\n    x = 2\nelse:\n    if a:\n        x = 3',
      { cyclomatic: 3, cognitive: 2, npath: 2 },
    ],
  ])('%s', async (_name, body, expected) => {
    expect(await valuesOfBody(body)).toEqual(expected);
  });
});

describe('python units: a decision in every clause counts', () => {
  const IF_B = 'if b:\n    x = 1';
  const indent = (code: string, by = '    ') =>
    code
      .split('\n')
      .map((line) => `${by}${line}`)
      .join('\n');

  // Each source holds exactly one decision beyond the one named in the label.
  it.each([
    ['try body', `try:\n${indent(IF_B)}\nexcept E:\n    pass`, 3],
    ['finally', `try:\n    x = 1\nfinally:\n${indent(IF_B)}`, 2],
    ['else after if', `if a:\n    x = 1\nelse:\n${indent(IF_B)}`, 3],
    ['else after for', `for x in xs:\n    pass\nelse:\n${indent(IF_B)}`, 3],
    ['else after while', `while a:\n    pass\nelse:\n${indent(IF_B)}`, 3],
    [
      'else after try',
      `try:\n    x = 1\nexcept E:\n    pass\nelse:\n${indent(IF_B)}`,
      3,
    ],
    ['match subject', 'match (1 if a else 2):\n    case 1:\n        pass', 3],
    ['case body', `match a:\n    case 1:\n${indent(IF_B, '        ')}`, 3],
    ['case guard', 'match a:\n    case 1 if b:\n        pass', 2],
    ['for iterable', 'for x in (xs if a else b):\n    pass', 3],
    ['for target', 'for xs[0 if a else 1] in b:\n    pass', 3],
    ['while condition', 'while a and b:\n    pass', 3],
    ['except handler', 'try:\n    x = 1\nexcept E:\n' + indent(IF_B), 3],
    ['except*', 'try:\n    x = 1\nexcept* E:\n    pass', 2],
    ['comment before elif', 'if a:\n    x = 1\n# note\nelif b:\n    x = 2', 3],
    ['comment before else', 'if a:\n    x = 1\n# note\nelse:\n    x = 2', 2],
    [
      'comment inside match',
      'match a:\n    # note\n    case 1:\n        pass',
      2,
    ],
  ])('%s', async (_label, body, cyclomatic) => {
    expect((await valuesOfBody(body)).cyclomatic).toBe(cyclomatic);
  });

  it('keeps a decision in finally in the NPath of the try', async () => {
    const values = await valuesOfBody(
      `try:\n    x = 1\nfinally:\n${indent(IF_B)}`,
    );

    expect(values.npath).toBe(2);
  });

  it('does not treat a guarded wildcard case as the default', async () => {
    const values = await valuesOfBody(
      'match a:\n    case _ if b:\n        x = 1',
    );

    // 1 + case; NPath: the case 1 + no default 1.
    expect(values).toMatchObject({ cyclomatic: 2, npath: 2 });
  });
});

describe('python units: names and recursion by kind of unit', () => {
  it.each([
    ['a lambda assigned to a name', 'fact = lambda n: n', 'fact'],
    ['a lambda in an attribute assignment', 'a.b = lambda: 1', 'anonymous'],
    ['a parenthesised lambda', 'c = (lambda: 1)', 'anonymous'],
    ['a lambda in a list', 'xs = [lambda: 1]', 'anonymous'],
    ['a def', 'def go():\n    pass', 'go'],
  ])('names %s', async (_label, source, name) => {
    expect((await onlyUnit(`${source}\n`)).name).toBe(name);
  });

  it.each([
    ['a lambda calling its own name', 'fact = lambda n: fact(n)', 1],
    ['an unnamed lambda calling "anonymous"', 'run(lambda: anonymous())', 0],
    [
      'a lambda in a class calling self.name',
      'class A:\n    f = lambda self: self.f()',
      0,
    ],
    [
      'a decorated method calling self.name',
      'class A:\n    @d\n    def go(self):\n        self.go()',
      1,
    ],
    [
      'a method calling the bare name',
      'class A:\n    def go(self):\n        go()',
      0,
    ],
    ['a function calling self.name', 'def go(self):\n    self.go()', 0],
    ['a call through a subscript', 'def go(fns):\n    fns[0]()', 0],
    ['a call on a call result', 'def go(a):\n    a().go()', 0],
  ])('counts recursion for %s', async (_label, source, cognitive) => {
    expect(cognitiveOf(await onlyUnit(`${source}\n`))).toBe(cognitive);
  });
});

describe('python units: boolean operators and parentheses', () => {
  it.each([
    // A run of one operator counts once; NPath of a return is its booleans.
    ['and then or', 'return a and b or c', 3, 2, 2],
    ['or then and', 'return a or b and c', 3, 2, 2],
    ['the right operand of and', 'return a and (1 if b else 2)', 3, 2, 2],
    ['nested parentheses', 'return ((a or b))', 2, 1, 1],
    ['a parenthesised conditional', 'x = (1 if a else 2) + 1', 2, 1, 1],
    ['a returned conditional', 'return (1 if a else 2)', 2, 1, 2],
    ['a set comprehension', 'ys = {x for x in xs}', 2, 1, 2],
    ['a generator expression', 'ys = sum(x for x in xs)', 2, 1, 2],
    ['a comprehension source', 'ys = [x for x in (xs if a else b)]', 3, 2, 3],
    ['a comprehension element', 'ys = [1 if a else 2 for x in xs]', 3, 3, 2],
  ])('%s', async (_label, body, cyclomatic, cognitive, npath) => {
    expect(await valuesOfBody(body)).toEqual({ cyclomatic, cognitive, npath });
  });

  it('counts a lambda body and its parameter defaults', async () => {
    const unit = await onlyUnit('f = lambda x=(1 if a else 2): x or 3\n');

    // 1 + conditional + or = 3.
    expect(cyclomaticOf(unit)).toBe(3);
  });

  it.each([
    ['conditional', 'f = lambda x: 1 if x else 2', 2],
    ['boolean operators', 'f = lambda x: x and y or z', 2],
  ])(
    'gives a lambda returning a %s its own paths',
    async (_l, source, npath) => {
      expect(npathOf(await onlyUnit(`${source}\n`))).toBe(npath);
    },
  );

  it('does not count a decorated function twice', async () => {
    const unit = await onlyUnit('@d\ndef f(a):\n    if a:\n        x = 1\n');

    expect(valuesOf(unit)).toEqual({ cyclomatic: 2, cognitive: 1, npath: 2 });
  });
});
