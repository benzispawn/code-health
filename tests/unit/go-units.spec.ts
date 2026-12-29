import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import type { UnitModel } from '../../src/contracts/control-flow';
import { goAdapter } from '../../src/core/adapters/go/go-adapter';
import {
  cognitiveOf,
  cyclomaticOf,
  npathOf,
} from '../../src/core/metrics/complexity/control-flow-complexity';

let cwd: string;

beforeEach(() => {
  cwd = fs.mkdtempSync(path.join(os.tmpdir(), 'code-health-gounits-'));
});

afterEach(() => {
  fs.rmSync(cwd, { recursive: true, force: true });
});

async function unitsOf(source: string): Promise<UnitModel[]> {
  const file = path.join(cwd, 'sample.go');
  fs.writeFileSync(file, source);
  const sources = await goAdapter.load({ cwd, files: [file] });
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

/** `func f(...)` around `body`, indented with tabs. */
const inFunction = (body: string): string =>
  `package p\n\nfunc f(a, b, c int, xs []int) {\n${body
    .split('\n')
    .map((line) => `\t${line}`)
    .join('\n')}\n}\n`;

async function valuesOfBody(body: string) {
  return valuesOf(await onlyUnit(inFunction(body)));
}

describe('go units: extraction', () => {
  it('takes functions, methods and package-level function literals', async () => {
    const units = await unitsOf(
      [
        'package p', // 1
        '', // 2
        'type T struct{ n int }', // 3
        '', // 4
        '// Top does a thing.', // 5
        'func Top(a int) int {', // 6
        '\treturn a', // 7
        '}', // 8
        '', // 9
        'func (t *T) Get() int {', // 10
        '\treturn t.n', // 11
        '}', // 12
        '', // 13
        'var handler = func(a int) int {', // 14
        '\treturn a', // 15
        '}', // 16
        '',
      ].join('\n'),
    );

    // The doc comment is not part of Top; the type declaration is no unit.
    expect(units.map((u) => [u.lineStart, u.lineEnd])).toEqual([
      [6, 8],
      [10, 12],
      [14, 16],
    ]);
    expect(units.slice(0, 2).map((u) => u.name)).toEqual(['Top', 'Get']);
  });

  it('folds nested function literals into their unit', async () => {
    const units = await unitsOf(
      [
        'package p',
        '',
        'func f() func() {',
        '\tg := func() {',
        '\t\th := func() {}',
        '\t\th()',
        '\t}',
        '\treturn g',
        '}',
        '',
      ].join('\n'),
    );

    expect(units.map((u) => u.name)).toEqual(['f']);
    expect([units[0].lineStart, units[0].lineEnd]).toEqual([3, 9]);
  });

  it('names a package-level literal by its variable (the blank one too), else anonymous', async () => {
    const units = await unitsOf(
      [
        'package p',
        'var named = func() {}',
        'var a, b = func() {}, func() {}',
        'var _ = func() {}',
        'var called = run(func() {})',
        '',
      ].join('\n'),
    );

    expect(units.map((u) => u.name)).toEqual([
      'named',
      'anonymous',
      'anonymous',
      '_',
      'anonymous',
    ]);
  });

  it('does not count package-level statements that are not functions', async () => {
    const units = await unitsOf(
      'package p\n\ntype T struct{ a, b int }\n\nvar x = 1 + 2\n\nconst y = 3\n',
    );

    expect(units).toEqual([]);
  });
});

describe('go units: values by construct', () => {
  // Hand counts. Cyclomatic = 1 + decisions; cognitive and NPath per the Go
  // section of docs/counting-rules.md. Statements in sequence multiply in NPath.
  it.each([
    // 1 + if = 2; if 1; then 1 + 0 + 1 = 2.
    ['if', 'if a > 0 {\n\tb = 1\n}', { cyclomatic: 2, cognitive: 1, npath: 2 }],
    // 1 + if = 2; if 1 + else 1 = 2; then 1 + else 1 + 0 = 2.
    [
      'if else',
      'if a > 0 {\n\tb = 1\n} else {\n\tb = 2\n}',
      { cyclomatic: 2, cognitive: 2, npath: 2 },
    ],
    // 1 + 2 ifs = 3; if 1 + else if 1 + else 1 = 3;
    // inner if/else = 1 + 1 = 2; outer = 1 + 2 + 0 = 3.
    [
      'if, else if, else',
      'if a > 0 {\n\tb = 1\n} else if b > 0 {\n\tb = 2\n} else {\n\tb = 3\n}',
      { cyclomatic: 3, cognitive: 3, npath: 3 },
    ],
    // 1 + if = 2; if 1; 1 + 0 + 1 = 2. `err != nil` adds nothing beyond its if.
    [
      'if err != nil',
      'err := g()\nif err != nil {\n\treturn\n}',
      { cyclomatic: 2, cognitive: 1, npath: 2 },
    ],
    // 1 + for = 2; for 1; body 1 + 0 + 1 = 2.
    [
      'three-clause for',
      'for i := 0; i < a; i++ {\n\tb++\n}',
      { cyclomatic: 2, cognitive: 1, npath: 2 },
    ],
    [
      'condition-only for',
      'for a > 0 {\n\ta--\n}',
      { cyclomatic: 2, cognitive: 1, npath: 2 },
    ],
    // A bare `break` costs nothing in cognitive.
    [
      'infinite for',
      'for {\n\tbreak\n}',
      { cyclomatic: 2, cognitive: 1, npath: 2 },
    ],
    [
      'range',
      'for _, v := range xs {\n\tb += v\n}',
      { cyclomatic: 2, cognitive: 1, npath: 2 },
    ],
    // 1 + 2 cases = 3 (default is free); switch 1; 1 + 1 + 1 = 3, no extra.
    [
      'expression switch with default',
      'switch a {\ncase 1:\n\tb = 1\ncase 2:\n\tb = 2\ndefault:\n\tb = 3\n}',
      { cyclomatic: 3, cognitive: 1, npath: 3 },
    ],
    // 1 + 3 cases = 4; switch 1; 1 + 1 + 1 + 1 for the missing default = 4.
    [
      'expression switch without default',
      'switch a {\ncase 1:\n\tb = 1\ncase 2:\n\tb = 2\ncase 3:\n\tb = 3\n}',
      { cyclomatic: 4, cognitive: 1, npath: 4 },
    ],
    // var 1 x switch (1 + 1 + default) = 3; cyclomatic 1 + 2; cognitive 1.
    [
      'type switch',
      'var v interface{} = a\nswitch v.(type) {\ncase int:\n\tb = 1\ncase string:\n\tb = 2\ndefault:\n\tb = 3\n}',
      { cyclomatic: 3, cognitive: 1, npath: 3 },
    ],
    // 1 + 2 cases = 3; select 1; 1 + 1 + default 1 = 3.
    [
      'select',
      'ch := make(chan int)\nselect {\ncase x := <-ch:\n\tb = x\ncase ch <- 1:\n\tb = 2\ndefault:\n\tb = 3\n}',
      { cyclomatic: 3, cognitive: 1, npath: 3 },
    ],
    // 1 + if + && = 3; if 1 + run 1 = 2; 1 + bool 1 + 1 = 3.
    [
      'and',
      'if a > 0 && b > 0 {\n\tc = 1\n}',
      { cyclomatic: 3, cognitive: 2, npath: 3 },
    ],
    // 1 + if + || = 3; if 1 + run 1 = 2; 3.
    [
      'or',
      'if a > 0 || b > 0 {\n\tc = 1\n}',
      { cyclomatic: 3, cognitive: 2, npath: 3 },
    ],
    // 1 + if + 2 && = 4; if 1 + one run 1 = 2; 1 + 2 + 1 = 4.
    [
      'a run of the same operator',
      'if a > 0 && b > 0 && c > 0 {\n\ta = 1\n}',
      { cyclomatic: 4, cognitive: 2, npath: 4 },
    ],
    // (a && b) || c: 1 + if + 2 = 4; if 1 + two runs 2 = 3; 1 + 2 + 1 = 4.
    [
      'mixed operators start a new run',
      'if a > 0 && b > 0 || c > 0 {\n\ta = 1\n}',
      { cyclomatic: 4, cognitive: 3, npath: 4 },
    ],
    // defer, go, return and a bare break add nothing; every statement is 1.
    [
      'defer, go and return',
      'defer println(a)\ngo println(b)\nreturn',
      { cyclomatic: 1, cognitive: 0, npath: 1 },
    ],
    // goto costs 1 in cognitive and nothing else.
    [
      'goto',
      'goto done\ndone:\n\tprintln(a)',
      { cyclomatic: 1, cognitive: 1, npath: 1 },
    ],
    // 1 + 2 fors = 3; outer 1 + inner (1 + nesting 1) + labeled break 1 = 4;
    // inner for 1 + 0 + 1 = 2, outer 2 + 0 + 1 = 3.
    [
      'labeled break',
      'outer:\nfor a > 0 {\n\tfor b > 0 {\n\t\tbreak outer\n\t}\n}',
      { cyclomatic: 3, cognitive: 4, npath: 3 },
    ],
    // continue with a label costs 1, like break with a label; a bare one costs 0.
    [
      'labeled continue',
      'outer:\nfor a > 0 {\n\tfor b > 0 {\n\t\tcontinue outer\n\t}\n}',
      { cyclomatic: 3, cognitive: 4, npath: 3 },
    ],
    [
      'bare continue',
      'for a > 0 {\n\tcontinue\n}',
      { cyclomatic: 2, cognitive: 1, npath: 2 },
    ],
    // 1 + && + || = 4; if 1 + run && 1 + run || 1 = 3; 1 + 2 + 1 = 4.
    [
      'a parenthesised operand with the other operator',
      'if a > 0 && (b > 0 || c > 0) {\n\ta = 1\n}',
      { cyclomatic: 4, cognitive: 3, npath: 4 },
    ],
    // The default clause is a path of its own: 1 case + default with an if (2).
    [
      'default clause with a decision',
      'switch a {\ncase 1:\n\tb = 1\ndefault:\n\tif b > 0 {\n\t\tb = 2\n\t}\n}',
      { cyclomatic: 3, cognitive: 3, npath: 3 },
    ],
    // The initializer runs before the test: its && counts, in the if and the switch.
    [
      'decisions in an if initializer',
      'if ok := a > 0 && b > 0; ok {\n\tc = 1\n}',
      { cyclomatic: 3, cognitive: 2, npath: 3 },
    ],
    [
      'decisions in a switch initializer',
      'switch ok := a > 0 && b > 0; ok {\ncase true:\n\tc = 1\n}',
      { cyclomatic: 3, cognitive: 2, npath: 3 },
    ],
    // 1 + 3 = 4; if 1 + for (1+1) + if (1+2) = 6; if 2, for 2 + 1 = 3, if 3 + 1 = 4.
    [
      'nesting raises the cost',
      'if a > 0 {\n\tfor b > 0 {\n\t\tif c > 0 {\n\t\t\ta = 1\n\t\t}\n\t}\n}',
      { cyclomatic: 4, cognitive: 6, npath: 4 },
    ],
    // 1 + 3 ifs = 4. Cognitive: outer if 1; inner if (nesting 1) 2; its else 1;
    // outer else 1, which raises nesting; the if in it 2 = 7.
    // NPath: inner if/else 1 + 1 = 2; else side is one if 1 + 1 = 2; 2 + 2 = 4.
    [
      'else raises nesting',
      'if a > 0 {\n\tif b > 0 {\n\t\tc = 1\n\t} else {\n\t\tc = 2\n\t}\n} else {\n\tif c > 0 {\n\t\ta = 3\n\t}\n}',
      { cyclomatic: 4, cognitive: 7, npath: 4 },
    ],
    // Two ifs in sequence: 1 + 2 = 3; 1 + 1 = 2; 2 * 2 = 4.
    [
      'statements in sequence multiply',
      'if a > 0 {\n\tb = 1\n}\nif b > 0 {\n\tc = 1\n}',
      { cyclomatic: 3, cognitive: 2, npath: 4 },
    ],
    // The literal adds 0 and raises nesting: 1 + if = 2; if at nesting 1 = 2;
    // the literal's body is 2 paths.
    [
      'a function literal',
      'g := func() {\n\tif a > 0 {\n\t\tb = 1\n\t}\n}\ng()',
      { cyclomatic: 2, cognitive: 2, npath: 2 },
    ],
  ])('%s', async (_name, body, expected) => {
    expect(await valuesOfBody(body)).toEqual(expected);
  });
});

describe('go units: recursion', () => {
  it('counts a call of the function by its own name once', async () => {
    const unit = await onlyUnit(
      [
        'package p',
        '',
        'func fact(n int) int {',
        '\tif n <= 1 {',
        '\t\treturn 1',
        '\t}',
        '\treturn n * fact(n-1)',
        '}',
        '',
      ].join('\n'),
    );

    // 1 + if = 2; if 1 + recursion 1 = 2; if 2 * return 1 = 2.
    expect(valuesOf(unit)).toEqual({ cyclomatic: 2, cognitive: 2, npath: 2 });
  });

  it('counts recv.name() in a method, once however many calls', async () => {
    const unit = (
      await unitsOf(
        [
          'package p',
          '',
          'type T struct{}',
          '',
          'func (r *T) walk(n int) {',
          '\tif n > 0 {',
          '\t\tr.walk(n - 1)',
          '\t\tr.walk(n - 2)',
          '\t}',
          '}',
          '',
        ].join('\n'),
      )
    )[0];

    // if 1 + recursion once 1 = 2.
    expect(valuesOf(unit)).toEqual({ cyclomatic: 2, cognitive: 2, npath: 2 });
  });

  it('does not count a call on another value or another function', async () => {
    const unit = (
      await unitsOf(
        [
          'package p',
          '',
          'type T struct{}',
          '',
          'func (r *T) walk(n int) {',
          '\tother := &T{}',
          '\tother.walk(n)',
          '\twalkAll(n)',
          '}',
          '',
        ].join('\n'),
      )
    )[0];

    expect(valuesOf(unit)).toEqual({ cyclomatic: 1, cognitive: 0, npath: 1 });
  });
});

describe('go units: stack safety', () => {
  it('handles 1000 nested ifs', async () => {
    const depth = 1000;
    const body = 'if a > 0 {\n'.repeat(depth) + 'b = 1\n' + '}\n'.repeat(depth);

    const unit = await onlyUnit(inFunction(body));

    // 1 + 1000; 1 + 2 + ... + 1000; innermost 2, each level adds 1.
    expect(valuesOf(unit)).toEqual({
      cyclomatic: 1001,
      cognitive: 500500,
      npath: 1001,
    });
  });

  it('handles a 1000-term && chain', async () => {
    const chain = Array.from({ length: 1000 }, () => 'a > 0').join(' && ');

    const unit = await onlyUnit(inFunction(`if ${chain} {\n\tb = 1\n}`));

    // 999 operators: 1 + if + 999; if 1 + one run 1; 1 + 999 + 1.
    expect(valuesOf(unit)).toEqual({
      cyclomatic: 1001,
      cognitive: 2,
      npath: 1001,
    });
  });
});
