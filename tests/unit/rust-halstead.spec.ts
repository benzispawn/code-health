import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import type { FileModel } from '../../src/contracts/file-model';
import { rustAdapter } from '../../src/core/adapters/rust/rust-adapter';

let cwd: string;

beforeEach(() => {
  cwd = fs.mkdtempSync(path.join(os.tmpdir(), 'code-health-rshalstead-'));
});

afterEach(() => {
  fs.rmSync(cwd, { recursive: true, force: true });
});

async function parseOne(source: string): Promise<FileModel> {
  const file = path.join(cwd, 'sample.rs');
  fs.writeFileSync(file, source);
  const sources = await rustAdapter.load({ cwd, files: [file] });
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

describe('rustAdapter Halstead counts', () => {
  it.each([
    // operators: fn () -> {} +   (the types are not counted)
    // operands: add a b a b
    [
      'a function',
      'fn add(a: i32, b: i32) -> i32 { a + b }',
      counts(6, 3, 6, 5),
    ],
    // operators: fn () {} let = let =   (the `;` is not counted)
    // operands: f x 1 y x
    ['let bindings', 'fn f() { let x = 1; let y = x; }', counts(5, 4, 7, 5)],
    // operators: fn () {} let mut = let = as   (u8 is a type)
    // operands: f x 1 y x
    [
      'mut and as',
      'fn f() { let mut x = 1; let y = x as u8; }',
      counts(7, 4, 9, 5),
    ],
    // operators: fn () {} let ref =   operands: f x 1
    ['ref', 'fn f() { let ref x = 1; }', counts(6, 3, 6, 3)],
    // operators: fn () -> {} if > {} return   (8 total, 7 distinct)
    // operands: f a a 1 a 0   (a is the parameter, the test and the return)
    [
      'if and return',
      'fn f(a: i32) -> i32 { if a > 1 { return a; } 0 }',
      counts(7, 4, 8, 6),
    ],
    // operators: fn () {} match {} => () , => ()   (10 total, 6 distinct)
    // operands: f a a 1 g 2 h
    [
      'match arms',
      'fn f(a: i32) { match a { 1 => g(), 2 => h() } }',
      counts(6, 6, 10, 7),
    ],
    // operators: fn () {} let = & () ?   (8 total, 7 distinct)
    // operands: f b a g
    ['a borrow and ?', 'fn f() { let b = &a; g()?; }', counts(7, 4, 8, 4)],
    // operators: async fn () {} () . await   (7 total, () is twice)
    // operands: f g
    ['async and await', 'async fn f() { g().await; }', counts(6, 2, 7, 2)],
    // operators: fn () {} unsafe {} ()   operands: f g
    ['unsafe', 'fn f() { unsafe { g(); } }', counts(4, 2, 6, 2)],
    // operators: fn () {} let = :: () . ()   (9 total, 7 distinct)
    // operands: f x Foo new x go   (Foo is a name in expression position)
    [
      'paths and a method call',
      'fn f() { let x = Foo::new(); x.go(); }',
      counts(7, 5, 9, 6),
    ],
    // operators: fn () {} let = let = let =   (9 total, 5 distinct)
    // operands: f a 'a' b true c false
    [
      'a char and booleans',
      "fn f() { let a = 'a'; let b = true; let c = false; }",
      counts(5, 7, 9, 7),
    ],
    // operators: fn () {} let = let =   operands: f a "x" b "x"
    // (a string and a raw string with the same value are one operand)
    [
      'strings by value',
      'fn f() { let a = "x"; let b = r"x"; }',
      counts(5, 4, 7, 5),
    ],
  ])('counts %s', async (_kind, source, expected) => {
    expect(await halsteadOf(source)).toEqual(expected);
  });

  it('counts a struct literal name and its fields as operands', async () => {
    // operands: f x Foo a 1 (the `:` is not asserted here)
    const h = await halsteadOf('fn f() { let x = Foo { a: 1 }; }');

    expect(h.distinctOperands).toBe(5);
    expect(h.totalOperands).toBe(5);
  });

  it.each([
    // operators: fn () {} let = :: {} :   operands: f b Shape Circle r 1
    [
      'a qualified name',
      'fn f() { let b = Shape::Circle { r: 1 }; }',
      counts(7, 6, 8, 6),
    ],
    // the turbofish `::` is type syntax: as `Foo { r: 1 }`
    [
      'a turbofish name',
      'fn f() { let d = Foo::<T> { r: 1 }; }',
      counts(6, 5, 7, 5),
    ],
  ])('counts a struct literal with %s', async (_kind, source, expected) => {
    expect(await halsteadOf(source)).toEqual(expected);
  });

  it('compares strings by value, whatever their quotes', async () => {
    // operands: f a "x" b "x" c "x" d "y"   (7 distinct)
    const h = await halsteadOf(
      'fn f() { let a = "x"; let b = r#"x"#; let c = b"x"; let d = "y"; }',
    );

    expect(h.distinctOperands).toBe(7);
    expect(h.totalOperands).toBe(9);
  });

  it('counts a macro name, its ! and every token inside', async () => {
    // operators: fn () {} ! () ,   (6 total, 5 distinct)
    // operands: f println "{}" a
    expect(await halsteadOf('fn f() { println!("{}", a); }')).toEqual(
      counts(5, 4, 6, 4),
    );
    // operators: fn () {} let = ! [] ,   operands: f v vec 1 2
    expect(await halsteadOf('fn f() { let v = vec![1, 2]; }')).toEqual(
      counts(8, 5, 8, 5),
    );
    // operators: fn () {} ! () ==   (6 total, 5 distinct)
    // operands: f assert a b
    expect(await halsteadOf('fn f() { assert!(a == b); }')).toEqual(
      counts(5, 4, 6, 4),
    );
  });

  it('does not count use, mod, attributes, type declarations or an impl header', async () => {
    const source = [
      '#![allow(dead_code)]',
      'use std::fmt;',
      'mod m;',
      '#[derive(Debug)]',
      "struct S<'a> { a: &'a i32 }",
      'enum E { A, B(i32) }',
      'trait T { fn g(&self); }',
      'type U = i32;',
      'union X { a: i32 }',
      "impl S<'_> {",
      '    fn f(self) -> i32 { self.a }',
      '}',
      '',
    ].join('\n');

    // operators: fn () -> {} .   operands: f self self a
    expect(await halsteadOf(source)).toEqual(counts(5, 3, 5, 4));
  });

  it('counts an impl through its functions only', async () => {
    // operators: fn () {}   operands: f self
    expect(await halsteadOf('impl Tr for S { fn f(self) {} }')).toEqual(
      counts(3, 2, 3, 2),
    );
  });

  it.each([
    [
      'generics and a where clause',
      "fn f<'a, T: Clone>(a: T) where T: Copy {}",
    ],
    ['a reference type', "fn f(a: &'a [T]) {}"],
  ])('does not count %s', async (_kind, source) => {
    const plain = await halsteadOf('fn f(a: T) {}');

    expect(await halsteadOf(source)).toEqual(plain);
  });

  it.each([
    ['a cast to a generic type', 'let x = y as Vec<u8>;', 'let x = y as u8;'],
    ['a turbofish', 'let x = g::<T>();', 'let x = g();'],
    ['a let type', 'let x: Vec<Foo<T>> = y;', 'let x = y;'],
  ])('does not count the type in %s', async (_kind, typed, plain) => {
    const a = await halsteadOf(`fn f() { ${typed} }`);
    const b = await halsteadOf(`fn f() { ${plain} }`);

    expect(a).toEqual(b);
  });

  it('does not count comments, doc comments included', async () => {
    const source = [
      '//! inner doc if a',
      '/// f does nothing. if a + b',
      '/** block doc */',
      '/* fn g() */',
      'fn f() {} // end',
      '',
    ].join('\n');

    // operators: fn () {}   operands: f
    expect(await halsteadOf(source)).toEqual(counts(3, 1, 3, 1));
  });

  it.each([
    ['an empty file', ''],
    ['only use, mod and comments', 'use std::fmt;\nmod m;\n// nothing\n'],
  ])('gives all zeros for %s', async (_kind, source) => {
    expect(await halsteadOf(source)).toEqual(counts(0, 0, 0, 0));
  });
});

describe('rustAdapter code lines', () => {
  it('does not count blank lines or comment lines', async () => {
    const source = [
      '//! Crate docs.',
      'use std::fmt; // trailing',
      '',
      '/* multi',
      '   /* nested */',
      '   line */',
      '/// f prints.',
      'fn f() {',
      '    /* inline */',
      '    g(); /* c */',
      '}',
      '',
    ].join('\n');

    // use, fn, g(), }
    expect(await codeLinesOf(source)).toBe(4);
  });

  it('counts every line of a multi-line string as code', async () => {
    const source = [
      "fn f() -> &'static str {",
      '    "a',
      '// not a comment',
      '',
      'b"',
      '}',
      '',
    ].join('\n');

    // fn, "a, // not a comment, blank (inside), b", }
    expect(await codeLinesOf(source)).toBe(6);
  });

  it('is 0 for an empty file', async () => {
    expect(await codeLinesOf('')).toBe(0);
  });
});
