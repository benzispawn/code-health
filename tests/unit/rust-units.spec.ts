import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import type { UnitModel } from '../../src/contracts/control-flow';
import { rustAdapter } from '../../src/core/adapters/rust/rust-adapter';
import {
  cognitiveOf,
  cyclomaticOf,
  npathOf,
} from '../../src/core/metrics/complexity/control-flow-complexity';

let cwd: string;

beforeEach(() => {
  cwd = fs.mkdtempSync(path.join(os.tmpdir(), 'code-health-rsunits-'));
});

afterEach(() => {
  fs.rmSync(cwd, { recursive: true, force: true });
});

async function unitsOf(source: string): Promise<UnitModel[]> {
  const file = path.join(cwd, 'sample.rs');
  fs.writeFileSync(file, source);
  const sources = await rustAdapter.load({ cwd, files: [file] });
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

const inFunction = (body: string): string =>
  `fn f(a: i32, b: i32, c: i32, xs: Vec<i32>) {\n${body}\n}\n`;

const valuesOfBody = async (body: string) =>
  valuesOf(await onlyUnit(inFunction(body)));

describe('rust units: extraction', () => {
  it('takes fns with a body, in impls and traits, from the first qualifier', async () => {
    const units = await unitsOf(
      [
        'trait T {', // 1
        '    fn req(&self);', // 2
        '    fn def(&self) -> i32 {', // 3
        '        1', // 4
        '    }', // 5
        '}', // 6
        '', // 7
        'struct S;', // 8
        '', // 9
        'impl S {', // 10
        '    #[inline]', // 11
        '    pub async fn a(&self) {}', // 12
        '', // 13
        '    pub(crate) const unsafe fn b() {}', // 14
        '}', // 15
        '', // 16
        '/// Doc.', // 17
        'fn free() {', // 18
        '    fn inner() {}', // 19
        '    inner();', // 20
        '}', // 21
        '',
      ].join('\n'),
    );

    // `req` has no body; the attribute and doc comment are outside the unit;
    // `inner` folds into `free`.
    expect(units.map((u) => [u.name, u.lineStart, u.lineEnd])).toEqual([
      ['def', 3, 5],
      ['a', 12, 12],
      ['b', 14, 14],
      ['free', 18, 21],
    ]);
  });

  it('takes outermost closures, static/const initialisers, and folds the rest', async () => {
    const units = await unitsOf(
      [
        'static H: fn(i32) -> i32 = |x| x + 1;', // 1
        'const K: fn() = || {};', // 2
        'fn f() {', // 3
        '    let g = |x: i32| x + 1;', // 4
        '    let h = || { let i = || 1; i() };', // 5
        '    g(1);', // 6
        '}', // 7
        '',
      ].join('\n'),
    );

    expect(units.map((u) => [u.lineStart, u.lineEnd])).toEqual([
      [1, 1],
      [2, 2],
      [3, 7],
    ]);
  });

  it('names a closure by the static or const it initialises', async () => {
    const units = await unitsOf(
      'static H: fn() = || {};\nconst K: fn() = || {};\nconst V: i32 = g(|| 1);\n',
    );

    expect(units.map((u) => u.name)).toEqual(['H', 'K', 'anonymous']);
  });

  it('does not count items that are not functions', async () => {
    expect(
      await unitsOf('struct S { a: i32 }\n\nconst X: i32 = 1 + 2;\n'),
    ).toEqual([]);
  });
});

describe('rust units: values by construct', () => {
  // Hand counts: cyclomatic = 1 + decisions; cognitive and NPath per the Rust
  // section of docs/counting-rules.md. Statements in sequence multiply in NPath.
  it.each([
    // 1 + if = 2; if 1; then 1 + 0 + 1 = 2.
    ['if', 'if a > 0 { b = 1; }', { cyclomatic: 2, cognitive: 1, npath: 2 }],
    // if 1 + else 1 = 2; then 1 + else 1 = 2.
    [
      'if else',
      'if a > 0 { b = 1; } else { b = 2; }',
      { cyclomatic: 2, cognitive: 2, npath: 2 },
    ],
    // 1 + 2 ifs = 3; if 1 + else if 1 + else 1 = 3; inner 2, outer 1 + 2 = 3.
    [
      'if, else if, else',
      'if a > 0 { b = 1; } else if b > 0 { b = 2; } else { b = 3; }',
      { cyclomatic: 3, cognitive: 3, npath: 3 },
    ],
    // if let is an if: 2, 1, 2.
    [
      'if let',
      'if let Some(x) = xs.first() { b = *x; }',
      { cyclomatic: 2, cognitive: 1, npath: 2 },
    ],
    // let-else is an if with an else: empty then 1 + else 1 = 2.
    [
      'let else',
      'let Some(x) = xs.first() else { return; };',
      { cyclomatic: 2, cognitive: 1, npath: 2 },
    ],
    [
      'while',
      'while a > 0 { a -= 1; }',
      { cyclomatic: 2, cognitive: 1, npath: 2 },
    ],
    [
      'while let',
      'while let Some(x) = xs.first() { b = *x; }',
      { cyclomatic: 2, cognitive: 1, npath: 2 },
    ],
    [
      'for',
      'for x in xs.iter() { b += x; }',
      { cyclomatic: 2, cognitive: 1, npath: 2 },
    ],
    // A bare break costs nothing; body 1 + bool 0 + 1 = 2.
    ['loop', 'loop { break; }', { cyclomatic: 2, cognitive: 1, npath: 2 }],
    // 1 + 2 arms (wildcard free) = 3; match 1; NPath 1 + 1 + 1 = 3, no extra.
    [
      'match with a wildcard',
      'match a { 1 => b = 1, 2 => b = 2, _ => b = 3, }',
      { cyclomatic: 3, cognitive: 1, npath: 3 },
    ],
    // 1 + 3 arms = 4; match 1; NPath 3.
    [
      'match without a wildcard',
      'match a { 0 => b = 0, 1 => b = 1, x => b = x, }',
      { cyclomatic: 4, cognitive: 1, npath: 3 },
    ],
    // A guard adds nothing: 1 + 1 arm = 2; match 1; NPath 2.
    [
      'a guard',
      'match a { x if x > 0 => b = 1, _ => b = 2, }',
      { cyclomatic: 2, cognitive: 1, npath: 2 },
    ],
    // 1 + 2 arms + && = 4; match 1 + run 1 = 2; NPath arm sum 2 + bool 1 = 3.
    [
      'a scrutinee with &&',
      'match a > 0 && b > 0 { true => c = 1, false => c = 2, }',
      { cyclomatic: 4, cognitive: 2, npath: 3 },
    ],
    // 1 + if + && = 3; if 1 + run 1 = 2; 1 + bool 1 + 1 = 3.
    [
      'and',
      'if a > 0 && b > 0 { c = 1; }',
      { cyclomatic: 3, cognitive: 2, npath: 3 },
    ],
    [
      'or',
      'if a > 0 || b > 0 { c = 1; }',
      { cyclomatic: 3, cognitive: 2, npath: 3 },
    ],
    // 1 + if + 2 = 4; one run; 1 + 2 + 1 = 4.
    [
      'a run of the same operator',
      'if a > 0 && b > 0 && c > 0 { a = 1; }',
      { cyclomatic: 4, cognitive: 2, npath: 4 },
    ],
    // Two runs: cognitive 1 + 2 = 3.
    [
      'mixed operators start a new run',
      'if a > 0 && b > 0 || c > 0 { a = 1; }',
      { cyclomatic: 4, cognitive: 3, npath: 4 },
    ],
    // `?`, .await, unsafe, async blocks and return add nothing.
    [
      'constructs that add nothing',
      'let x = g()?;\ng().await;\nunsafe { g(); }\nlet y = async { 1 };\nreturn;',
      { cyclomatic: 1, cognitive: 0, npath: 1 },
    ],
    // 1 + 2 whiles = 3; outer 1 + inner (1 + 1) + labeled break 1 = 4; NPath 3.
    [
      'labeled break',
      "'outer: while a > 0 { while b > 0 { break 'outer; } }",
      { cyclomatic: 3, cognitive: 4, npath: 3 },
    ],
    [
      'labeled continue',
      "'outer: while a > 0 { while b > 0 { continue 'outer; } }",
      { cyclomatic: 3, cognitive: 4, npath: 3 },
    ],
    [
      'bare continue',
      'while a > 0 { continue; }',
      { cyclomatic: 2, cognitive: 1, npath: 2 },
    ],
    // 1 + 3 = 4; if 1 + for (1+1) + if (1+2) = 6; NPath 4.
    [
      'nesting raises the cost',
      'if a > 0 { for x in xs.iter() { if c > 0 { a = 1; } } }',
      { cyclomatic: 4, cognitive: 6, npath: 4 },
    ],
    // Two ifs in sequence: 3; 2; 2 * 2 = 4.
    [
      'statements in sequence multiply',
      'if a > 0 { b = 1; }\nif b > 0 { c = 1; }',
      { cyclomatic: 3, cognitive: 2, npath: 4 },
    ],
    // A closure adds 0 and raises nesting: if at nesting 1 = 2; NPath 2.
    [
      'a closure',
      'let g = || { if a > 0 { b = 1; } };\ng();',
      { cyclomatic: 2, cognitive: 2, npath: 2 },
    ],
    // if 1 + && 1 = 2; the let chain is `&&` of its parts: 1 + 2 = 3.
    [
      'a let chain',
      'if let Some(x) = xs.first() && *x > 0 { c = 1; }',
      { cyclomatic: 3, cognitive: 2, npath: 3 },
    ],
    // Mixed, parenthesised: if 1 + && 1 + || 1 = 3; 1 + 3 = 4.
    [
      'mixed operators in parentheses',
      'if (a > 0 && b > 0) || c > 0 { b = 1; }',
      { cyclomatic: 4, cognitive: 3, npath: 4 },
    ],
    // if 1 + && 1 = 2 (the operator is in a returned value).
    [
      'a return of a logical expression',
      'return (a > 0 && b > 0) || c > 0;',
      { cyclomatic: 3, cognitive: 2, npath: 2 },
    ],
    // A nested fn folds in and raises nesting: if at nesting 1 = 2.
    [
      'a nested fn',
      'fn g() { if a > 0 { b = 1; } }\ng();',
      { cyclomatic: 2, cognitive: 2, npath: 2 },
    ],
    // if 1 + else 1 + if at nesting 1 (else raises it) 2 = 4; NPath 1 + 2.
    [
      'a branch inside else',
      'if a > 0 { b = 1; } else { if b > 0 { c = 1; } }',
      { cyclomatic: 3, cognitive: 4, npath: 3 },
    ],
    // while 1 + && 1 = 2; NPath body 1 + bool 1 + 1 = 3.
    [
      'a condition of && in while',
      'while a > 0 && b > 0 { c = 1; }',
      { cyclomatic: 3, cognitive: 2, npath: 3 },
    ],
    // 1 + arm 1 + && in the guard 1 = 3; match 1 + && 1 = 2.
    [
      'a guard of &&',
      'match a { x if x > 0 && b > 0 => 1, _ => 2 };',
      { cyclomatic: 3, cognitive: 2, npath: 2 },
    ],
    // 1 + 2 arms + && 1 = 4; NPath: 2 arms + bool(scrutinee) 1 = 3.
    [
      'a scrutinee of &&',
      'match a > 0 && b > 0 { true => 1, false => 2 };',
      { cyclomatic: 4, cognitive: 2, npath: 3 },
    ],
    [
      'a comment between arms',
      'match a {\n 1 => 1,\n // note\n _ => 2,\n };',
      { cyclomatic: 2, cognitive: 1, npath: 2 },
    ],
    // `break` with a value but no label costs nothing; with a label, +1.
    [
      'break with a value',
      'loop { break 1; }',
      { cyclomatic: 2, cognitive: 1, npath: 2 },
    ],
    // Macro bodies are token trees: no branches counted.
    [
      'an if inside println!',
      'println!("{}", if a > 0 { 1 } else { 2 });',
      { cyclomatic: 1, cognitive: 0, npath: 1 },
    ],
    [
      'operators inside assert!',
      'assert!(a > 0 && b > 0);',
      { cyclomatic: 1, cognitive: 0, npath: 1 },
    ],
  ])('%s', async (_name, body, expected) => {
    expect(await valuesOfBody(body)).toEqual(expected);
  });
});

describe('rust units: recursion', () => {
  it('counts a call of the fn by its own name once', async () => {
    const unit = await onlyUnit(
      'fn fact(n: u32) -> u32 {\n    if n <= 1 {\n        return 1;\n    }\n    n * fact(n - 1)\n}\n',
    );

    // 1 + if = 2; if 1 + recursion 1 = 2; NPath 2.
    expect(valuesOf(unit)).toEqual({ cyclomatic: 2, cognitive: 2, npath: 2 });
  });

  it.each([['self.walk(n - 1)'], ['Self::walk(self, n - 1)']])(
    'counts %s in a method once, however many calls',
    async (call) => {
      const units = await unitsOf(
        `struct T;\n\nimpl T {\n    fn walk(&self, n: i32) {\n        if n > 0 {\n            ${call};\n            ${call};\n        }\n    }\n}\n`,
      );

      // if 1 + recursion once 1 = 2.
      expect(valuesOf(units[0])).toEqual({
        cyclomatic: 2,
        cognitive: 2,
        npath: 2,
      });
    },
  );

  it('does not count a call on another value or another fn', async () => {
    const units = await unitsOf(
      'struct T;\n\nimpl T {\n    fn walk(&self, n: i32) {\n        other.walk(n);\n        walk_all(n);\n    }\n}\n',
    );

    expect(valuesOf(units[0])).toEqual({
      cyclomatic: 1,
      cognitive: 0,
      npath: 1,
    });
  });
});

describe('rust units: stack safety', () => {
  it('handles 1000 nested ifs', async () => {
    const depth = 1000;
    const body =
      'if a > 0 {\n'.repeat(depth) + 'b = 1;\n' + '}\n'.repeat(depth);

    // 1 + 1000; 1 + 2 + ... + 1000; innermost 2, each level adds 1.
    expect(valuesOf(await onlyUnit(inFunction(body)))).toEqual({
      cyclomatic: 1001,
      cognitive: 500500,
      npath: 1001,
    });
  });

  it('handles a 1000-term && chain', async () => {
    const chain = Array.from({ length: 1000 }, () => 'a > 0').join(' && ');

    // 999 operators: 1 + if + 999; if 1 + one run 1; 1 + 999 + 1.
    expect(
      valuesOf(await onlyUnit(inFunction(`if ${chain} { b = 1; }`))),
    ).toEqual({ cyclomatic: 1001, cognitive: 2, npath: 1001 });
  });

  it('handles a 2000-deep else-if chain', async () => {
    const body = Array.from({ length: 2000 }, () => 'if a > 0 { b = 1; }').join(
      ' else ',
    );

    // 1 + 2000; if 1 + 1999 else ifs = 2000; innermost 2, each level adds 1.
    expect(valuesOf(await onlyUnit(inFunction(body)))).toEqual({
      cyclomatic: 2001,
      cognitive: 2000,
      npath: 2001,
    });
  });
});
