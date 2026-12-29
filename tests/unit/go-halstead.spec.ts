import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import type { FileModel } from '../../src/contracts/file-model';
import { goAdapter } from '../../src/core/adapters/go/go-adapter';

let cwd: string;

beforeEach(() => {
  cwd = fs.mkdtempSync(path.join(os.tmpdir(), 'code-health-gohalstead-'));
});

afterEach(() => {
  fs.rmSync(cwd, { recursive: true, force: true });
});

async function parseOne(source: string): Promise<FileModel> {
  const file = path.join(cwd, 'sample.go');
  fs.writeFileSync(file, source);
  const sources = await goAdapter.load({ cwd, files: [file] });
  return sources.parse(file);
}

/** Every source gets a package clause, which is not counted. */
const program = (...body: string[]) => ['package p', ...body, ''].join('\n');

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

describe('goAdapter Halstead counts', () => {
  it.each([
    // operators: func () , {} return +   (the type `int` is not counted)
    // operands: add a b a b
    [
      'a function',
      program('func add(a, b int) int {', '\treturn a + b', '}'),
      counts(6, 3, 6, 5),
    ],
    // operators: func () {} := :=   operands: f x 1 y x
    [
      'short declarations',
      program('func f() {', '\tx := 1', '\ty := x', '}'),
      counts(4, 4, 5, 5),
    ],
    // operators: func () {} , := , , := , := := :=
    //   (a, _ := ...  b, c := ...  d := ...  e, h := ...  g := ...)
    // operators per line: , := ,   , := ,   :=   , := ,   :=
    //   = 3 + 3 + 1 + 3 + 1 = 11, plus func () {} = 14 total; distinct 5
    // operands: f | a _ 'x' "s" | b c nil true | d iota | e h 0x1F 2.5 | g false
    //   = 1 + 4 + 4 + 2 + 4 + 2 = 17 total, all different
    [
      'every kind of operand',
      program(
        'func f() {',
        '\ta, _ := \'x\', "s"',
        '\tb, c := nil, true',
        '\td := iota',
        '\te, h := 0x1F, 2.5',
        '\tg := false',
        '}',
      ),
      counts(5, 17, 14, 17),
    ],
    // operators: func () {} := :=   operands: f a "x" b "x"
    // (the quoted and the raw string have the same value)
    [
      'strings by value',
      program('func f() {', '\ta := "x"', '\tb := `x`', '}'),
      counts(4, 4, 5, 5),
    ],
    // operators: func () {} for := range {} if > {} return go () defer ()
    //   return = 16 total, 11 distinct (the blocks and returns repeat)
    // operands: f xs i xs i 1 i g h 0   (10 total; f xs i 1 g h 0 distinct)
    [
      'keywords',
      program(
        'func f(xs []int) int {',
        '\tfor i := range xs {',
        '\t\tif i > 1 {',
        '\t\t\treturn i',
        '\t\t}',
        '\t}',
        '\tgo g()',
        '\tdefer h()',
        '\treturn 0',
        '}',
      ),
      counts(11, 7, 16, 10),
    ],
    // operators: func () , ... {} <- := <- () ...
    //   (`...` in the parameter list and in the call)
    // operands: f ch xs ch 1 x ch g xs
    [
      'channel and variadic operators',
      program(
        'func f(ch chan int, xs ...int) {',
        '\tch <- 1',
        '\tx := <-ch',
        '\tg(xs...)',
        '}',
      ),
      counts(7, 6, 10, 9),
    ],
    // operators: func () {} . = () . []
    // operands: f o o n float64 o m 0
    // (`*T` is a type; float64(...) is a call)
    [
      'selectors, an index and a conversion',
      program('func f(o *T) {', '\to.n = float64(o.m[0])', '}'),
      counts(6, 6, 8, 8),
    ],
    // operators: func () {} := ()   operands: f b s
    // (the conversion []byte(s) is a call; the type is not counted)
    [
      'a conversion to a slice type',
      program('func f() {', '\tb := []byte(s)', '}'),
      counts(4, 3, 5, 3),
    ],
    // operators: func () , {} ++ += return ! () > && <
    //   = 12 total, 11 distinct (the pair () is twice)
    // operands: f a b a a b a 1 b 2
    [
      'operator symbols',
      program(
        'func f(a, b int) bool {',
        '\ta++',
        '\ta += b',
        '\treturn !(a > 1 && b < 2)',
        '}',
      ),
      counts(11, 5, 12, 10),
    ],
    // operators: func () () {}   operands: M o
    // (the receiver list is a pair of brackets; `*T` is a type)
    ['a method receiver', program('func (o *T) M() {}'), counts(3, 2, 4, 2)],
  ])('counts %s', async (_kind, source, expected) => {
    expect(await halsteadOf(source)).toEqual(expected);
  });

  it.each([
    ['newlines', 'func f() {\n\ta := 1\n\tb := 2\n}'],
    ['semicolons', 'func f() {\n\ta := 1; b := 2\n}'],
    ['a one-line body', 'func f() { a := 1; b := 2 }'],
  ])('does not count automatic or written semicolons: %s', async (_k, body) => {
    // operators: func () {} := :=   operands: f a 1 b 2
    expect(await halsteadOf(program(body))).toEqual(counts(4, 5, 5, 5));
  });

  it('does not count the package clause, imports, type declarations or type expressions', async () => {
    const source = [
      'package p // c',
      '',
      'import (',
      '\t"fmt"',
      ')',
      '',
      '// T doc',
      'type T struct {',
      '\ta int',
      '}',
      '',
      '/* x */',
      'func f() {',
      '\tvar n int = 1',
      '\tvar s []string',
      '\tm := []int{1, 2}',
      '\tfmt.Println(n, s, m)',
      '}',
      '',
    ].join('\n');

    // operators: func () {} var = := , . with () {} , , repeated
    //   func () {} var = var := {} , . () , ,  = 13 total; 8 distinct
    // operands: f n 1 s m 1 2 fmt Println n s m   (12 total; 8 distinct)
    expect(await halsteadOf(source)).toEqual(counts(8, 8, 13, 12));
  });

  it.each([
    ['a pointer', '*T'],
    ['a slice', '[]T'],
    ['an array', '[3]T'],
    ['a map', 'map[T]T'],
    ['a struct', 'struct{ x T }'],
    ['an interface', 'interface{ M() }'],
    ['a function type', 'func(T) T'],
    ['a channel', 'chan T'],
    ['a generic type', 'G[T]'],
    ['a qualified type', 'pkg.T'],
    ['a parenthesised type', '(T)'],
  ])(
    'does not count %s used as the type of a variable',
    async (_name, type) => {
      const withType = await halsteadOf(program(`var v ${type}`));
      const plain = await halsteadOf(program('var v T'));

      expect(withType).toEqual(plain);
    },
  );

  it('does not count the length written as ... in an array literal', async () => {
    const withLength = await halsteadOf(program('var v = [...]int{1}'));
    const plain = await halsteadOf(program('var v = T{1}'));

    expect(withLength).toEqual(plain);
  });

  it('counts the blank identifier, a label, an imaginary number and a string by value', async () => {
    const source = program(
      'func f() {',
      'L:',
      '\t_ = 2i',
      '\t_ = "a"',
      '\t_ = `a`',
      '\tgoto L',
      '}',
    );

    // operands: f L _ 2i _ "a" _ `a` L -> distinct f L _ 2i a = 5, total 9.
    expect((await halsteadOf(source)).distinctOperands).toBe(5);
    expect((await halsteadOf(source)).totalOperands).toBe(9);
  });

  it('does not count comments, doc comments included', async () => {
    const source = program(
      '// f does nothing. if a + b',
      '/* func g() */',
      'func f() {} // end',
    );

    // operators: func () {}   operands: f
    expect(await halsteadOf(source)).toEqual(counts(3, 1, 3, 1));
  });

  it('counts a multi-line raw string as one operand', async () => {
    const source = program('func f() string {', '\treturn `a', 'b`', '}');

    // operators: func () {} return   operands: f "a\nb"
    expect(await halsteadOf(source)).toEqual(counts(4, 2, 4, 2));
  });

  it.each([
    ['an empty file', ''],
    ['only a package clause and comments', 'package p\n// nothing\n'],
  ])('gives all zeros for %s', async (_kind, source) => {
    expect(await halsteadOf(source)).toEqual(counts(0, 0, 0, 0));
  });
});

describe('goAdapter code lines', () => {
  it('does not count blank lines or comment lines', async () => {
    const source = [
      '// Package p.',
      'package p',
      '',
      '/* multi',
      '   line */',
      'import "fmt" // trailing',
      '',
      '// f prints.',
      'func f() {',
      '\t/* inline */',
      '\tfmt.Println(1) /* c */',
      '}',
      '',
    ].join('\n');

    // package, import, func, Println, }
    expect(await codeLinesOf(source)).toBe(5);
  });

  it('counts every line of a multi-line raw string as code', async () => {
    const source = program(
      'func f() string {',
      '\treturn `a',
      '// not a comment',
      '',
      'b`',
      '}',
    );

    // package, func, return `a, // not a comment, blank (inside), b`, }
    expect(await codeLinesOf(source)).toBe(7);
  });

  it('is 0 for an empty file', async () => {
    expect(await codeLinesOf('')).toBe(0);
  });
});
