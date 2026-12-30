import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import type { FileModel } from '../../src/contracts/file-model';
import { rustAdapter } from '../../src/core/adapters/rust/rust-adapter';

const SHOP = [
  '//! Crate docs.',
  'use std::fmt;',
  '',
  '/* block',
  '   comment */',
  'pub struct Order {',
  '    total: i32,',
  '    items: Vec<String>,',
  '}',
  '',
  'impl Order {',
  '    /// Adds.',
  '    pub fn add(&mut self, n: i32) {',
  '        if n > 0 {',
  '            self.total += n;',
  '        } else {',
  '            self.total = 0;',
  '        }',
  '        println!("{}", n); println!("x");',
  '    }',
  '}',
  '',
  'fn top(a: i32) -> i32 {',
  '    match a {',
  '        1 => 1,',
  '        _ => a,',
  '    }',
  '}',
];
const SHOP_SOURCE = `${SHOP.join('\n')}\n`;

/** Source text of lines `from`..`to` (1-based), first line without indent. */
function lines(from: number, to: number): string {
  return SHOP.slice(from - 1, to)
    .join('\n')
    .trimStart();
}

let cwd: string;

beforeEach(() => {
  cwd = fs.mkdtempSync(path.join(os.tmpdir(), 'code-health-rust-'));
});

afterEach(() => {
  fs.rmSync(cwd, { recursive: true, force: true });
});

async function parseIn(
  files: Record<string, string>,
  name: string,
): Promise<FileModel> {
  const paths = Object.entries(files).map(([file, content]) => {
    const target = path.join(cwd, file);
    fs.mkdirSync(path.dirname(target), { recursive: true });
    fs.writeFileSync(target, content);
    return target;
  });
  const sources = await rustAdapter.load({ cwd, files: paths });
  return sources.parse(path.join(cwd, name));
}

function parseOne(source: string): Promise<FileModel> {
  return parseIn({ 'sample.rs': source }, 'sample.rs');
}

describe('rustAdapter', () => {
  it('identifies itself and the extensions it parses', () => {
    expect(rustAdapter.id).toBe('rust.tree-sitter');
    expect(typeof rustAdapter.version).toBe('string');
    expect(rustAdapter.extensions).toEqual(['.rs']);
  });

  it('reports path, language and line counts of a hand-counted file', async () => {
    const model = await parseIn({ 'src/shop.rs': SHOP_SOURCE }, 'src/shop.rs');

    expect(model.path).toBe('src/shop.rs');
    expect(model.language).toBe('rust');
    expect(model.physicalLoc).toBe(28);
    // 3 blank lines.
    expect(model.loc).toBe(25);
    // `//!`, the two lines of the block comment, and the `///` line.
    expect(model.commentLines).toBe(4);
    // use, struct, impl, add, if, two assignments, two println!, top, match.
    // Struct fields, `else` and match arms add nothing.
    expect(model.logicalLoc).toBe(11);
    expect(model.codeLines).toBe(21);
    expect(model.parseError).toBeUndefined();
  });

  it('counts nested block comments and ignores comment signs in strings', async () => {
    const model = await parseOne(
      [
        '/* outer',
        '   /* inner */',
        '   still comment */',
        'fn x() -> i32 { let _s = "// not a comment"; 1 } // trailing',
        '',
      ].join('\n'),
    );

    // Three lines of the nested comment, and the line with a trailing comment.
    expect(model.commentLines).toBe(4);
    expect(model.codeLines).toBe(1);
  });

  it('counts items once: const, static, enum, trait, mod and fn', async () => {
    const model = await parseOne(
      [
        'const A: i32 = 1;',
        'static B: i32 = 2;',
        'enum E { X, Y }',
        'trait T { fn f(&self); }',
        'mod m { pub fn g() {} }',
        '',
      ].join('\n'),
    );

    // const, static, enum, trait, mod, and g.
    expect(model.logicalLoc).toBe(6);
  });

  it('reports an empty file as all zero', async () => {
    const model = await parseOne('');

    expect(model.physicalLoc).toBe(0);
    expect(model.loc).toBe(0);
    expect(model.commentLines).toBe(0);
    expect(model.logicalLoc).toBe(0);
    expect(model.codeLines).toBe(0);
    expect(model.functions).toEqual([]);
  });

  it('flags a file with syntax errors yet still reads its functions', async () => {
    const broken = await parseOne(
      'fn good() -> i32 {\n    1\n}\n\nfn bad( {\n',
    );
    const clean = await parseOne('fn good() -> i32 {\n    1\n}\n');

    expect(broken.parseError).toBe(true);
    expect(broken.functions.map((f) => f.name)).toContain('good');
    expect(clean.parseError).toBeUndefined();
  });

  it('lists methods and functions from `fn`, without attributes and doc comments', async () => {
    const { functions } = await parseOne(SHOP_SOURCE);

    // `self` counts as a parameter, so `add(&mut self, n)` has 2.
    expect(functions).toEqual([
      {
        name: 'add',
        lineStart: 13,
        lineEnd: 20,
        decorators: [],
        parameterCount: 2,
        source: lines(13, 20),
      },
      {
        name: 'top',
        lineStart: 23,
        lineEnd: 28,
        decorators: [],
        parameterCount: 1,
        source: lines(23, 28),
      },
    ]);
  });

  it('starts a function at its first qualifier and lists default-bodied trait methods only', async () => {
    const model = await parseOne(
      [
        '#[inline]',
        '/// Docs.',
        'pub async fn a() {}',
        'const fn b() -> i32 { 1 }',
        'unsafe fn c() {}',
        'trait T {',
        '    fn no(&self);',
        '    fn dflt(&self, x: i32) {}',
        '}',
        'fn d() {',
        '    let f = |x: i32| x + 1;',
        '    f(1);',
        '}',
        '',
      ].join('\n'),
    );

    expect(
      model.functions.map((f) => [f.name, f.lineStart, f.parameterCount]),
    ).toEqual([
      ['a', 3, 0],
      ['b', 4, 0],
      ['c', 5, 0],
      ['dflt', 8, 2],
      ['d', 10, 0],
    ]);
    expect(model.functions[0].source).toBe('pub async fn a() {}');
  });

  it('measures a deeply nested file without overflowing the stack', async () => {
    const depth = 1000;
    const nested =
      'fn deep(x: i32) {\n' +
      'if x > 0 { '.repeat(depth) +
      '}'.repeat(depth) +
      '\n}\n';
    const chain = `fn long(a: bool) -> bool { ${Array(1000).fill('a').join(' && ')} }\n`;

    const deep = await parseOne(nested);
    const long = await parseOne(chain);

    expect(deep.functions.map((f) => f.name)).toEqual(['deep']);
    expect(long.functions.map((f) => f.name)).toEqual(['long']);
  });

  it('lists functions of an inline `#[cfg(test)]` module like the rest', async () => {
    const model = await parseOne(
      [
        'fn real() {}',
        '',
        '#[cfg(test)]',
        'mod tests {',
        '    #[test]',
        '    fn checks() {}',
        '}',
        '',
      ].join('\n'),
    );

    expect(model.functions.map((f) => f.name)).toEqual(['real', 'checks']);
  });
});
