import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import type { FileModel } from '../../src/contracts/file-model';
import { rustAdapter } from '../../src/core/adapters/rust/rust-adapter';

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
  return parseIn({ 'src/sample.rs': source }, 'src/sample.rs');
}

const CARGO = '[package]\nname = "app"\nversion = "0.1.0"\n';

// Assumption: ImportModel is { source, resolvedPath, isRelative } as in the Go
// spec; only resolvedPath is pinned here (undefined means external). Paths are
// relative to cwd. One import per resolved target; an unresolved use gives one
// import with resolvedPath undefined.
async function resolved(
  files: Record<string, string>,
  name: string,
): Promise<(string | undefined)[]> {
  const model = await parseIn({ 'Cargo.toml': CARGO, ...files }, name);
  return model.imports.map((i) => i.resolvedPath).sort();
}

describe('rust classes', () => {
  it('treats struct, enum, union and trait as classes with impl methods', async () => {
    const { classes } = await parseOne(
      [
        'struct Order { total: i32, items: Vec<String> }',
        'impl Order {',
        '    fn add(&mut self, n: i32) { self.total += n; self.items.clear(); }',
        '    fn zero() -> i32 { 0 }',
        '}',
        'enum Kind { A, B(i32) }',
        'union U { a: u32, b: f32 }',
        'trait Shape {',
        '    fn area(&self) -> i32;',
        '    fn twice(&self) -> i32 { self.area() * 2 }',
        '}',
        'impl Shape for Order { fn area(&self) -> i32 { self.total } }',
        '',
      ].join('\n'),
    );

    const by = Object.fromEntries(classes.map((c) => [c.name, c]));
    expect(Object.keys(by).sort()).toEqual(['Kind', 'Order', 'Shape', 'U']);
    expect(by.Order.methods).toEqual(['add', 'zero', 'area']);
    expect(by.Order.instanceFields).toEqual(['total', 'items']);
    expect(by.Order.methodFieldUsage.map((f) => [...f].sort().join())).toEqual([
      'items,total',
      '',
      'total',
    ]);
    expect(by.Kind.instanceFields).toEqual([]);
    expect(by.U.instanceFields).toEqual(['a', 'b']);
    expect(by.Shape.methods).toEqual(['twice']);
  });

  it('strips generics from impl targets and numbers tuple struct fields', async () => {
    const { classes } = await parseOne(
      [
        'struct Pair<A>(A, A);',
        'impl<A: Copy> Pair<A> { fn first(&self) -> A { self.0 } }',
        '',
      ].join('\n'),
    );

    expect(classes).toHaveLength(1);
    expect(classes[0].name).toBe('Pair');
    expect(classes[0].instanceFields).toEqual(['0', '1']);
    expect(classes[0].methods).toEqual(['first']);
    expect(classes[0].methodFieldUsage).toEqual([['0']]);
  });

  it('records attribute names on the type only, without arguments', async () => {
    const { classes } = await parseOne(
      [
        '#[derive(Debug, Clone)]',
        '#[serde(rename_all = "camelCase")]',
        'struct A { x: i32 }',
        'struct B;',
        'impl A { #[inline] fn f(&self) {} }',
        '',
      ].join('\n'),
    );

    const by = Object.fromEntries(classes.map((c) => [c.name, c]));
    expect(by.A.decorators).toEqual(['derive', 'serde']);
    expect(by.B.decorators).toEqual([]);
  });

  it('leaves an impl for a type declared in another file out of every class', async () => {
    const files = {
      'src/a.rs': 'pub struct T { n: i32 }\n',
      'src/b.rs':
        'use crate::a::T;\nimpl T { fn n(&self) -> i32 { self.n } }\n',
    };
    const a = await parseIn(files, 'src/a.rs');
    const b = await parseIn(files, 'src/b.rs');

    expect(a.classes.map((c) => [c.name, c.methods])).toEqual([['T', []]]);
    expect(b.classes).toEqual([]);
    expect(b.functions.map((f) => f.name)).toEqual(['n']);
  });
});

describe('rust exports', () => {
  it('counts only top-level plain pub items', async () => {
    const model = await parseOne(
      [
        'pub fn a() {}',
        'pub struct B;',
        'pub enum C { X }',
        'pub trait D {}',
        'pub const E: i32 = 1;',
        'pub static F: i32 = 2;',
        'pub type G = i32;',
        'pub mod h {}',
        'pub(crate) fn i() {}',
        'pub(super) struct J;',
        'fn k() {}',
        'struct L;',
        'impl B { pub fn m(&self) {} }',
        '',
      ].join('\n'),
    );

    expect(model.publicExportCount).toBe(8);
  });
});

describe('rust imports', () => {
  it('resolves a crate path to the longest file prefix', async () => {
    const files = {
      'src/lib.rs':
        'use crate::a::b::C;\nuse crate::x::Y;\nuse crate::p::q::R;\n',
      'src/a/b/C.rs': '',
      'src/a/b.rs': '',
      'src/x/mod.rs': '',
      'src/x.rs': '',
      'src/p/q/R/mod.rs': '',
    };
    expect(await resolved(files, 'src/lib.rs')).toEqual([
      'src/a/b/C.rs',
      'src/p/q/R/mod.rs',
      'src/x.rs',
    ]);
    expect(
      await resolved(
        { 'src/lib.rs': 'use crate::a::b::Z;\n', 'src/a/b/mod.rs': '' },
        'src/lib.rs',
      ),
    ).toEqual(['src/a/b/mod.rs']);
  });

  it('resolves self:: and super:: from the importing module', async () => {
    const files = {
      'src/lib.rs': '',
      'src/a.rs': 'use self::inner::T;\nuse super::top::U;\n',
      'src/a/inner.rs': '',
      'src/top.rs': '',
    };
    // src/a.rs is module `a`: self:: is src/a/, super:: is the crate root.
    expect(await resolved(files, 'src/a.rs')).toEqual([
      'src/a/inner.rs',
      'src/top.rs',
    ]);
  });

  it('treats mod foo; as an import of foo.rs or foo/mod.rs beside the file', async () => {
    expect(
      await resolved(
        {
          'src/lib.rs': 'mod foo;\nmod bar;\nmod inline { fn f() {} }\n',
          'src/foo.rs': '',
          'src/bar/mod.rs': '',
        },
        'src/lib.rs',
      ),
    ).toEqual(['src/bar/mod.rs', 'src/foo.rs']);
    // For src/a.rs the module directory is src/a/.
    expect(
      await resolved({ 'src/a.rs': 'mod c;\n', 'src/a/c.rs': '' }, 'src/a.rs'),
    ).toEqual(['src/a/c.rs']);
    expect(
      await resolved(
        { 'src/m/mod.rs': 'mod d;\n', 'src/m/d.rs': '' },
        'src/m/mod.rs',
      ),
    ).toEqual(['src/m/d.rs']);
  });

  it('leaves std, other crates and unresolved paths external', async () => {
    const model = await parseIn(
      {
        'Cargo.toml': CARGO,
        'src/lib.rs':
          'use std::fmt;\nuse serde::Serialize;\nuse crate::missing::Thing;\n',
      },
      'src/lib.rs',
    );

    expect(model.imports).toHaveLength(3);
    expect(model.imports.every((i) => i.resolvedPath === undefined)).toBe(true);
  });

  it('yields an import per resolved target for groups, aliases and globs', async () => {
    const files = {
      'src/lib.rs':
        'use crate::{a, b::{c, d}};\nuse crate::e as f;\nuse crate::g::*;\n',
      'src/a.rs': '',
      'src/b/c.rs': '',
      'src/b/d.rs': '',
      'src/e.rs': '',
      'src/g.rs': '',
    };
    expect(await resolved(files, 'src/lib.rs')).toEqual([
      'src/a.rs',
      'src/b/c.rs',
      'src/b/d.rs',
      'src/e.rs',
      'src/g.rs',
    ]);
  });

  it('uses the Cargo.toml nearest to the importing file', async () => {
    const model = await parseIn(
      {
        'Cargo.toml': CARGO,
        'src/util.rs': '',
        'inner/Cargo.toml': CARGO,
        'inner/src/lib.rs': 'use crate::util::X;\n',
        'inner/src/util.rs': '',
      },
      'inner/src/lib.rs',
    );

    expect(model.imports.map((i) => i.resolvedPath)).toEqual([
      'inner/src/util.rs',
    ]);
  });
});
