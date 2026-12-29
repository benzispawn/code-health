import { describe, expect, it } from 'vitest';
import type { IfNode } from '../../src/contracts/control-flow';
import {
  cognitiveOf,
  cyclomaticOf,
  npathOf,
} from '../../src/core/metrics/complexity/control-flow-complexity';
import { parseSource } from './helpers/parse-source';

function onlyUnit(source: string) {
  const { units } = parseSource(source);
  expect(units).toHaveLength(1);
  return units[0];
}

/** A single unit whose body is `body`. */
const unitWith = (body: string) =>
  onlyUnit(`function f(a, b, c, d, list) {\n${body}\n}\n`);

const WORKED_EXAMPLE = `function ship(order?: Order, rush = false) {
  if (!order?.items.length) return 0;
  let total = 0;
  for (const item of order.items) {
    if (item.taxed && !item.exempt) total += item.price * 1.2;
    else total += item.price ?? 0;
  }
  return rush ? total + 10 : total;
}
`;

describe('worked example', () => {
  it('gives cyclomatic 7, cognitive 7 and NPath 16', () => {
    const unit = onlyUnit(WORKED_EXAMPLE);

    expect({
      cyclomatic: cyclomaticOf(unit),
      cognitive: cognitiveOf(unit),
      npath: npathOf(unit),
    }).toEqual({ cyclomatic: 7, cognitive: 7, npath: 16 });
  });
});

describe('cyclomaticOf', () => {
  it.each([
    ['straight code', 'a();', 1],
    ['if', 'if (a) b();', 2],
    ['if with else', 'if (a) b(); else c();', 2],
    ['else if', 'if (a) x(); else if (b) y(); else z();', 3],
    ['conditional expression', 'return a ? b : c;', 2],
    ['for', 'for (let i = 0; i < 3; i++) a();', 2],
    ['for...in', 'for (const k in a) b();', 2],
    ['for...of', 'for (const k of list) b();', 2],
    ['while', 'while (a) b();', 2],
    ['do...while', 'do b(); while (a);', 2],
    [
      'two cases and a default',
      'switch (a) { case 1: break; case 2: break; default: break; }',
      3,
    ],
    ['catch', 'try { a(); } catch { b(); }', 2],
    ['finally', 'try { a(); } finally { b(); }', 1],
    ['&&', 'return a && b;', 2],
    ['||', 'return a || b;', 2],
    ['??', 'return a ?? b;', 2],
    ['&&=', 'a &&= b;', 2],
    ['||=', 'a ||= b;', 2],
    ['??=', 'a ??= b;', 2],
    ['optional chaining', 'return a?.b?.[c]?.(d);', 1],
    ['optional members', 'const x: { y?: number } = {};', 1],
    ['a conditional type', 'type T = U extends V ? 1 : 2;', 1],
    ['strings and comments', "// if (a && b) ?\nreturn 'if || ?';", 1],
  ])('counts %s', (_construct, body, expected) => {
    expect(cyclomaticOf(unitWith(body))).toBe(expected);
  });

  it('adds the decisions of nested functions to the unit', () => {
    // 1 + if inside the arrow + outer if
    const unit = unitWith('const g = (x) => { if (x) h(); };\nif (a) g(a);');

    expect(cyclomaticOf(unit)).toBe(3);
  });

  it('counts an expression-bodied arrow', () => {
    expect(cyclomaticOf(onlyUnit('const f = (a) => (a ? 1 : 2);'))).toBe(2);
  });
});

describe('cognitiveOf', () => {
  it.each([
    ['straight code', 'a();', 0],
    ['if', 'if (a) b();', 1],
    ['else', 'if (a) b(); else c();', 2],
    ['else if', 'if (a) x(); else if (b) y();', 2],
    ['else if and else', 'if (a) x(); else if (b) y(); else z();', 3],
    ['conditional expression', 'return a ? b : c;', 1],
    [
      'a switch once',
      'switch (a) { case 1: break; case 2: break; default: break; }',
      1,
    ],
    ['for', 'for (;;) a();', 1],
    ['for...in', 'for (const k in a) b();', 1],
    ['for...of', 'for (const k of list) b();', 1],
    ['while', 'while (a) b();', 1],
    ['do...while', 'do b(); while (a);', 1],
    ['catch', 'try { a(); } catch { b(); }', 1],
    ['try and finally', 'try { a(); } finally { b(); }', 0],
    ['one run of &&', 'return a && b && c;', 1],
    ['one run of ||', 'return a || b || c;', 1],
    ['two runs', 'return a && b || c;', 2],
    // runs: &&, ||, &&
    ['three runs', 'return a && b || c && d;', 3],
    ['??', 'return a ?? b;', 0],
    ['optional chaining', 'return a?.b?.c;', 0],
    ['unlabeled break and continue', 'for (;;) { break; continue; }', 1],
    // for 1 + nested for 2 + labeled break 1
    ['labeled break', 'x: for (;;) { for (;;) { break x; } }', 4],
    ['labeled continue', 'x: for (;;) { for (;;) { continue x; } }', 4],
    // 1 + 2 + 3
    ['three nesting levels', 'if (a) { for (;;) { while (b) c(); } }', 6],
    // if 1 + switch 2
    ['a nested switch', 'if (a) { switch (b) { case 1: break; } }', 3],
    // if 1 + catch 2
    ['a nested catch', 'if (a) { try { b(); } catch { c(); } }', 3],
    // switch 1 + if 2
    ['nesting inside a switch', 'switch (a) { case 1: if (b) c(); }', 3],
    // catch 1 + if 2
    ['nesting inside a catch', 'try { a(); } catch { if (b) c(); }', 3],
    ['no nesting from try', 'try { if (a) b(); } finally { c(); }', 1],
    // if 1 + else 1 + nested if 2
    ['nesting inside else', 'if (a) x(); else { if (b) y(); }', 4],
    // if 1 + else if 1 + nested if 2
    ['nesting inside else if', 'if (a) x(); else if (b) { if (c) y(); }', 4],
    // outer 1 + inner 2
    ['a nested conditional', 'return a ? (b ? 1 : 2) : 3;', 3],
    // lambda adds 0 and raises nesting: if 2
    ['a lambda', 'list.forEach((y) => { if (y) b(); });', 2],
    ['a nested function', 'function g() { if (a) b(); }', 2],
  ])('counts %s', (_construct, body, expected) => {
    expect(cognitiveOf(unitWith(body))).toBe(expected);
  });

  it('adds direct recursion once per unit', () => {
    const unit = onlyUnit('function walk(n) { walk(n - 1); walk(n - 2); }');

    expect(cognitiveOf(unit)).toBe(1);
  });
});

describe('npathOf', () => {
  it.each([
    ['simple statements', 'a(); b(); c();', 1],
    ['an empty body', '', 1],
    ['if without else', 'if (a) b();', 2],
    ['if with else', 'if (a) b(); else c();', 2],
    // 1 + bool(a && b || c) 2 + 1
    ['bool of a condition', 'if (a && b || c) d();', 4],
    // 1 + 1 + bool(a ?? b) 1
    ['bool with ?? and else', 'if (a ?? b) x(); else y();', 3],
    // then 1 + bool(a ? b : c) 1 + 1
    ['a conditional in a condition', 'if (a ? b : c) d();', 3],
    // 1 + (1 + 1 + 0)
    ['else if chain', 'if (a) x(); else if (b) y(); else z();', 3],
    // then: if = 2, + 0 + 1
    ['nested if', 'if (a) { if (b) x(); }', 3],
    ['statements in sequence', 'if (a) x(); if (b) y(); if (c) z();', 8],
    ['while', 'while (a) b();', 2],
    ['while with a compound condition', 'while (a && b) c();', 3],
    ['do...while', 'do b(); while (a || c);', 3],
    ['for...of', 'for (const k of list) b();', 2],
    ['for...in', 'for (const k in a) b();', 2],
    ['for', 'for (let i = 0; i < 3; i++) a();', 2],
    // body 1 + bool of the three parts 2 + 1
    ['for with compound parts', 'for (a ?? b; c && d; ) x();', 4],
    [
      'switch without default',
      'switch (a) { case 1: x(); case 2: y(); }',
      3, // two cases + 1
    ],
    [
      'switch with default',
      'switch (a) { case 1: x(); case 2: y(); default: z(); }',
      3,
    ],
    // bool(a && b) 1 + case 1 + 1
    ['switch on a compound value', 'switch (a && b) { case 1: x(); }', 3],
    // (2 + 1) x 2
    [
      'try, catch and finally',
      'try { if (a) x(); } catch { y(); } finally { if (b) z(); }',
      6,
    ],
    // (2 + 1) x 1
    ['try and catch', 'try { if (a) x(); } catch { y(); }', 3],
    ['return without a value', 'return;', 1],
    ['return of a name', 'return a;', 1],
    ['return of a compound value', 'return a && b || c;', 2],
    ['return of a conditional', 'return a ? b : c;', 2],
    // bool of the three parts 1 + 2
    ['return of a compound conditional', 'return a && b ? c : d;', 3],
    // arrow body if = 2, outer if = 2
    ['a nested function', 'const g = (x) => { if (x) h(); };\nif (a) g(a);', 4],
    ['11 ifs, past the old cap', 'if (a) x();\n'.repeat(11), 2048],
    [
      '60 ifs, at the new cap',
      'if (a) x();\n'.repeat(60),
      Number.MAX_SAFE_INTEGER,
    ],
  ])('counts %s', (_construct, body, expected) => {
    expect(npathOf(unitWith(body))).toBe(expected);
  });
});

describe('edge cases', () => {
  it.each([
    ['a logical assignment', 'a &&= b; a ||= c; a ??= d;', 0],
    ['parentheses inside a run', 'return a && (b && c);', 1],
    ['a negated group', 'return a && !(b && c);', 2],
  ])('cognitive: %s', (_case, body, expected) => {
    expect(cognitiveOf(unitWith(body))).toBe(expected);
  });

  it.each([
    [
      'a method calling itself through this',
      'class A { m(n) { return this.m(n - 1); } }',
      1,
    ],
    ['an arrow calling its constant', 'const walk = (n) => walk(n - 1);', 1],
    [
      'a named function expression calling itself',
      'list.map(function walk(n) { return walk(n); });',
      1,
    ],
    [
      'the same method name on another object',
      'class A { m() { return other.m(); } }',
      0,
    ],
  ])('cognitive: %s', (_case, source, expected) => {
    expect(cognitiveOf(onlyUnit(source))).toBe(expected);
  });

  it.each([
    ['throw with a compound value', 'function f(a) { throw a ? b : c; }', 1],
    ['an expression-bodied arrow', 'const f = (a) => a && b;', 1],
    ['an arrow returning a conditional', 'const f = (a) => (a ? 1 : 2);', 2],
    ['try without catch', 'function f() { try { a(); } finally {} }', 1],
    [
      'empty case clauses',
      'function f(a) { switch (a) { case 1: case 2: default: } }',
      3,
    ],
    [
      'a compound assignment in a condition',
      'function f(a) { if ((a ||= b)) c(); }',
      2,
    ],
    [
      'a branching callback argument',
      'function f(a) { a.map((x) => { if (x) y(); }); if (a) b(); }',
      4,
    ],
    [
      'a type assertion around a returned conditional',
      'function f(a) { return <T>(a ? b : c); }',
      2,
    ],
  ])('NPath: %s', (_case, source, expected) => {
    expect(npathOf(onlyUnit(source))).toBe(expected);
  });

  it.each([
    ['a parameter default', 'function f(a, b = a || 1) {}'],
    ['a method decorator', 'class A { @Dec(x || y) m() {} }'],
    ['a parameter decorator', 'class A { m(@Dec(x || y) a) {} }'],
  ])('counts %s in the unit', (_case, source) => {
    expect(cyclomaticOf(onlyUnit(source))).toBe(2);
  });

  it('counts the decisions of a chain deeper than the call stack', () => {
    let chain: IfNode = { kind: 'if', condition: [], then: [] };
    for (let length = 1; length < 20_000; length++) {
      chain = { kind: 'if', condition: [], then: [], elseIf: chain };
    }
    const unit = { name: 'f', lineStart: 1, lineEnd: 1, body: [chain] };

    expect(cyclomaticOf(unit)).toBe(20_001);
  });
});

describe('operands that are not part of a run', () => {
  it.each([
    // && 1 only: `??` is free
    ['a coalesce operand', 'return (a ?? b) && c;', 1],
    ['a coalesce next to a run', 'return a && (b ?? c) && d;', 1],
    // conditional 1 + &&  1
    ['a conditional operand', 'return (a ? b : c) && d;', 2],
    // if 1 + else if 1 + && 1
    ['a compound else-if condition', 'if (a) x(); else if (b && c) y();', 3],
    // or, then and
    ['a parenthesised other operator', 'return (a || b) && c;', 2],
  ])('cognitive: %s', (_case, body, expected) => {
    expect(cognitiveOf(unitWith(body))).toBe(expected);
  });
});

describe('decisions nested in other statements', () => {
  it.each([
    [
      'a switch value and a case test',
      'switch (a && b) { case c || d: x(); }',
      4,
    ],
    ['a switch case body', 'switch (a) { case 1: x ? y : z; }', 3],
    [
      'every part of a try',
      'try { a && b; } catch { c || d; } finally { e ?? f; }',
      5,
    ],
    ['a logical assignment operand', 'a ||= b && c;', 3],
    ['a for...in subject', 'for (const k in a ? b : c) x();', 3],
  ])('cyclomatic: %s', (_case, body, expected) => {
    expect(cyclomaticOf(unitWith(body))).toBe(expected);
  });
});

describe('NPath of nested functions', () => {
  it.each([
    // callback is not a boolean: 1 + 0 + 1, times the callback's 2
    ['a callback in a condition', 'if (a.some((x) => x && y)) b();', 2],
    [
      'a callback in a returned value',
      'return a.map((x) => { if (x) y(); });',
      2,
    ],
    // then 1 + else (if = 2) + 0
    ['an else block with a branch', 'if (a) x(); else { if (b) y(); }', 3],
    // (value 0 + case 1 + no default 1) x callback 2
    [
      'a callback in a case test',
      'switch (a) { case f(() => { if (x) y(); }): z(); }',
      4,
    ],
  ])('%s', (_case, body, expected) => {
    expect(npathOf(unitWith(body))).toBe(expected);
  });
});

describe('several handlers on one try', () => {
  // TypeScript allows one `catch`; other languages allow more.
  const unit = {
    name: 'f',
    lineStart: 1,
    lineEnd: 1,
    body: [{ kind: 'try' as const, block: [], handlers: [[], []] }],
  };

  it('counts each handler', () => {
    expect([cyclomaticOf(unit), cognitiveOf(unit), npathOf(unit)]).toEqual([
      3, 2, 3,
    ]);
  });
});

describe('complexity properties', () => {
  const BASES = ['', 'a();', 'if (a) b();', 'return a?.b;'];
  const BRANCHES = [
    'if (a) b();',
    'x(a ? b : c);',
    'for (const k of list) b();',
    'while (a) b();',
    'switch (a) { case 1: break; }',
    'try { a(); } catch { b(); }',
    'x(a && b);',
    'x(a || b);',
    'x(a ?? b);',
  ];

  it.each(
    BASES.flatMap((base) =>
      BRANCHES.map((branch) => [base, branch] as [string, string]),
    ),
  )('adding a branch to "%s" never lowers it: %s', (base, branch) => {
    const before = cyclomaticOf(unitWith(base));
    // The branch goes first so that a base ending in `return` stays valid.
    const after = cyclomaticOf(unitWith(`${branch}\n${base}`));

    expect(before).toBeGreaterThanOrEqual(1);
    expect(after).toBeGreaterThanOrEqual(before);
  });

  it.each([
    ['return a.b.c;', 'return a?.b?.c;'],
    ['return a.f();', 'return a?.f?.();'],
    ['return a[b];', 'return a?.[b];'],
    ['if (a.b) c();', 'if (a?.b) c();'],
  ])('`?.` adds nothing: %s', (plain, optional) => {
    expect(cyclomaticOf(unitWith(optional))).toBe(
      cyclomaticOf(unitWith(plain)),
    );
  });
});

describe('loop extraDecisions', () => {
  // A comprehension with two extra clauses: loop(1) + 2 extra for cyclomatic,
  // loop only for cognitive, and body 1 + bool 2 + 1 = 4 paths for NPath.
  const unit = {
    name: 'f',
    lineStart: 1,
    lineEnd: 1,
    body: [{ kind: 'loop', header: [], body: [], extraDecisions: 2 }],
  } as unknown as Parameters<typeof cyclomaticOf>[0];

  it('counts in cyclomatic, not in cognitive, and as booleans in NPath', () => {
    expect({
      cyclomatic: cyclomaticOf(unit),
      cognitive: cognitiveOf(unit),
      npath: npathOf(unit),
    }).toEqual({ cyclomatic: 4, cognitive: 1, npath: 4 });
  });
});

describe('loop inside a return value', () => {
  // Loop paths: body 1 + bool 1 (extraDecisions) + 1 = 3; the return
  // multiplies it in (1 * 3).
  it('multiplies into NPath', () => {
    const unit = {
      name: 'f',
      lineStart: 1,
      lineEnd: 1,
      body: [
        {
          kind: 'return',
          value: [{ kind: 'loop', header: [], body: [], extraDecisions: 1 }],
        },
      ],
    } as unknown as Parameters<typeof npathOf>[0];

    expect(npathOf(unit)).toBe(3);
  });
});
