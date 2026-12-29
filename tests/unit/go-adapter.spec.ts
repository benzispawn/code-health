import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import type { FileModel } from '../../src/contracts/file-model';
import { goAdapter } from '../../src/core/adapters/go/go-adapter';

const SHOP = [
  '// Package shop prices things.',
  'package shop',
  '',
  'import "fmt"',
  '',
  '/* Order holds',
  '   lines. */',
  'type Order struct {',
  '\tTotal int',
  '\tItems []string',
  '}',
  '',
  '// Add adds an item.',
  'func (o *Order) Add(item string, n int) {',
  '\tif n > 0 {',
  '\t\to.Total += n',
  '\t} else {',
  '\t\to.Total = 0',
  '\t}',
  '\to.Items = append(o.Items, item)',
  '\tfmt.Println(item); fmt.Println(n)',
  '}',
  '',
  'func Top(a, b int) int {',
  '\tswitch a {',
  '\tcase 1:',
  '\t\treturn b',
  '\tdefault:',
  '\t\treturn a',
  '\t}',
  '}',
];

/** Source text of lines `from`..`to` (1-based), first line without indent. */
function lines(from: number, to: number): string {
  return SHOP.slice(from - 1, to)
    .join('\n')
    .trimStart();
}

let cwd: string;

beforeEach(() => {
  cwd = fs.mkdtempSync(path.join(os.tmpdir(), 'code-health-go-'));
});

afterEach(() => {
  fs.rmSync(cwd, { recursive: true, force: true });
});

function write(files: Record<string, string>): string[] {
  return Object.entries(files).map(([name, content]) => {
    const target = path.join(cwd, name);
    fs.mkdirSync(path.dirname(target), { recursive: true });
    fs.writeFileSync(target, content);
    return target;
  });
}

async function parseIn(
  files: Record<string, string>,
  name: string,
): Promise<FileModel> {
  const sources = await goAdapter.load({ cwd, files: write(files) });
  return sources.parse(path.join(cwd, name));
}

function parseOne(source: string): Promise<FileModel> {
  return parseIn({ 'sample.go': source }, 'sample.go');
}

const SHOP_SOURCE = `${SHOP.join('\n')}\n`;

describe('goAdapter', () => {
  it('identifies itself and the extensions it parses', () => {
    expect(goAdapter.id).toBe('go.tree-sitter');
    expect(typeof goAdapter.version).toBe('string');
    expect(goAdapter.extensions).toEqual(['.go']);
  });

  it('reports path, language and line counts of a hand-counted file', async () => {
    const model = await parseIn({ 'pkg/shop.go': SHOP_SOURCE }, 'pkg/shop.go');

    expect(model.path).toBe('pkg/shop.go');
    expect(model.language).toBe('go');
    expect(model.physicalLoc).toBe(31);
    // 4 blank lines.
    expect(model.loc).toBe(27);
    // The package doc line, the two lines of the block comment and the doc of Add.
    expect(model.commentLines).toBe(4);
    // package, import, type, Add, if, two assignments, append, two calls,
    // Top, switch, two returns. `else`, `case` and `default` add nothing.
    expect(model.logicalLoc).toBe(14);
    expect(model.parseError).toBeUndefined();
  });

  it('counts a trailing comment line and a comment sign inside a string once', async () => {
    const model = await parseOne(
      [
        'package a',
        '',
        'var s = "// not a comment" // trailing',
        '/* one */ var t = 1',
        '',
      ].join('\n'),
    );

    expect(model.commentLines).toBe(2);
  });

  it('flags a file with syntax errors yet still reads its functions', async () => {
    const broken = await parseOne(
      'package a\n\nfunc Good() int {\n\treturn 1\n}\n\nfunc bad( {\n',
    );
    const clean = await parseOne(
      'package a\n\nfunc Good() int {\n\treturn 1\n}\n',
    );

    expect(broken.parseError).toBe(true);
    expect(broken.functions.map((f) => f.name)).toContain('Good');
    expect(clean.parseError).toBeUndefined();
  });

  it('fills Halstead counts and codeLines', async () => {
    const model = await parseOne(SHOP_SOURCE);

    expect(model.halstead.totalOperators).toBeGreaterThan(0);
    expect(model.halstead.totalOperands).toBeGreaterThan(0);
    // 27 non-blank lines less the 4 comment lines.
    expect(model.codeLines).toBe(23);
  });

  it('lists functions and methods from `func`, without the doc comment', async () => {
    const { functions } = await parseOne(SHOP_SOURCE);

    expect(functions).toEqual([
      {
        name: 'Add',
        lineStart: 14,
        lineEnd: 22,
        decorators: [],
        parameterCount: 2,
        source: lines(14, 22),
      },
      {
        name: 'Top',
        lineStart: 24,
        lineEnd: 31,
        decorators: [],
        parameterCount: 2,
        source: lines(24, 31),
      },
    ]);
  });

  it('does not list function literals as functions', async () => {
    const model = await parseOne(
      [
        'package a',
        '',
        'var handler = func(x int) int { return x }',
        '',
        'func Run() {',
        '\tf := func() {}',
        '\tf()',
        '}',
        '',
      ].join('\n'),
    );

    expect(model.functions.map((f) => f.name)).toEqual(['Run']);
  });

  it('describes a struct as a class with its methods, fields and field usage', async () => {
    const { classes } = await parseOne(SHOP_SOURCE);

    expect(classes).toHaveLength(1);
    const { methodFieldUsage, ...order } = classes[0];
    expect(order).toEqual({
      name: 'Order',
      decorators: [],
      lineStart: 8,
      lineEnd: 11,
      methods: ['Add'],
      instanceFields: ['Total', 'Items'],
    });
    expect(methodFieldUsage.map((f) => [...f].sort())).toEqual([
      ['Items', 'Total'],
    ]);
  });

  it('treats every named type as a class, with embedded types as fields', async () => {
    const { classes } = await parseOne(
      [
        'package a',
        '',
        'type (',
        '\tID int',
        '\tBox struct {',
        '\t\tBase',
        '\t\t*Other',
        '\t\tx, y int',
        '\t}',
        ')',
        '',
        'type Reader interface{ Read() }',
        '',
        'func (b Box) Sum() int { return b.x + b.y }',
        'func (b *Box) Reset()  { b.x = 0 }',
        'func (i ID) Value() int { return int(i) }',
        '',
      ].join('\n'),
    );

    const byName = Object.fromEntries(classes.map((c) => [c.name, c]));
    expect(Object.keys(byName).sort()).toEqual(['Box', 'ID', 'Reader']);
    expect(byName.Box.instanceFields).toEqual(['Base', 'Other', 'x', 'y']);
    expect(byName.Box.methods).toEqual(['Sum', 'Reset']);
    expect(
      byName.Box.methodFieldUsage.map((f) => [...f].sort().join()).sort(),
    ).toEqual(['x', 'x,y']);
    expect(byName.ID.methods).toEqual(['Value']);
    expect(byName.ID.instanceFields).toEqual([]);
    expect(byName.Reader.methods).toEqual([]);
  });

  it('reads generic types, generic receivers and qualified embedded types', async () => {
    const { classes } = await parseOne(
      [
        'package a',
        '',
        'type Stack[T any] struct {',
        '\titems []T',
        '\tbase.Base',
        '\t*Gen[T]',
        '}',
        '',
        'func (s *Stack[T]) Push(v T) { s.items = append(s.items, v) }',
        'func (Stack[T]) Len() int    { return 0 }',
        '',
      ].join('\n'),
    );

    expect(classes).toHaveLength(1);
    expect(classes[0].instanceFields).toEqual(['items', 'Base', 'Gen']);
    expect(classes[0].methods).toEqual(['Push', 'Len']);
    expect(classes[0].methodFieldUsage).toEqual([['items'], []]);
  });

  it('does not take the fields of an anonymous struct field for fields of the type', async () => {
    const { classes } = await parseOne(
      'package a\n\ntype A struct {\n\tB struct{ X int }\n\tc int\n}\n\nfunc (a A) M() int { return a.c }\n',
    );

    expect(classes[0].instanceFields).toEqual(['B', 'c']);
    expect(classes[0].methodFieldUsage).toEqual([['c']]);
  });

  it('leaves a method whose type is declared in another file out of every class', async () => {
    const files = {
      'a.go': 'package a\n\ntype T struct{ n int }\n',
      'b.go': 'package a\n\nfunc (t T) N() int { return t.n }\n',
    };
    const a = await parseIn(files, 'a.go');
    const b = await parseIn(files, 'b.go');

    expect(a.classes.map((c) => [c.name, c.methods])).toEqual([['T', []]]);
    expect(b.classes).toEqual([]);
    expect(b.functions.map((f) => f.name)).toEqual(['N']);
  });

  it('counts exported top-level names, those starting with a capital letter', async () => {
    const model = await parseOne(
      [
        'package a',
        '',
        'func Public() {}',
        'func private() {}',
        'type Thing struct{}',
        'type thing2 struct{}',
        'const Max = 1',
        'var (',
        '\tLimit = 2',
        '\tlimit = 3',
        ')',
        '',
      ].join('\n'),
    );

    expect(model.publicExportCount).toBe(4);
  });

  it('resolves imports through the nearest go.mod, leaving the rest external', async () => {
    const model = await parseIn(
      {
        'go.mod': 'module example.com/app\n\ngo 1.22\n',
        'main.go': [
          'package main',
          '',
          'import "fmt"',
          'import (',
          '\t"example.com/app/util"',
          '\tm "example.com/app/models"',
          '\t_ "example.com/app/missing"',
          '\t"example.com/other/lib"',
          ')',
          '',
        ].join('\n'),
        'util/a.go': 'package util\n',
        'util/b.go': 'package util\n',
        'util/a_test.go': 'package util\n',
        'util/notes.txt': 'x\n',
        'models/user.go': 'package models\n',
      },
      'main.go',
    );

    const imports = [...model.imports].sort((x, y) =>
      `${x.source} ${x.resolvedPath}`.localeCompare(
        `${y.source} ${y.resolvedPath}`,
      ),
    );
    expect(imports).toEqual([
      {
        source: 'example.com/app/missing',
        resolvedPath: undefined,
        isRelative: false,
      },
      {
        source: 'example.com/app/models',
        resolvedPath: 'models/user.go',
        isRelative: false,
      },
      {
        source: 'example.com/app/util',
        resolvedPath: 'util/a.go',
        isRelative: false,
      },
      {
        source: 'example.com/app/util',
        resolvedPath: 'util/b.go',
        isRelative: false,
      },
      {
        source: 'example.com/other/lib',
        resolvedPath: undefined,
        isRelative: false,
      },
      { source: 'fmt', resolvedPath: undefined, isRelative: false },
    ]);
  });

  it('uses the go.mod nearest to the importing file', async () => {
    const model = await parseIn(
      {
        'go.mod': 'module example.com/root\n',
        'inner/go.mod': 'module example.com/inner\n',
        'inner/main.go':
          'package main\n\nimport "example.com/inner/lib"\nimport "example.com/root/lib"\n',
        'inner/lib/l.go': 'package lib\n',
        'lib/r.go': 'package lib\n',
      },
      'inner/main.go',
    );

    expect(model.imports.map((i) => [i.source, i.resolvedPath])).toEqual([
      ['example.com/inner/lib', 'inner/lib/l.go'],
      ['example.com/root/lib', undefined],
    ]);
  });

  it('reads a module path written in quotes', async () => {
    const model = await parseIn(
      {
        'go.mod': 'module "example.com/q"\n',
        'main.go': 'package main\n\nimport "example.com/q/lib"\n',
        'lib/l.go': 'package lib\n',
      },
      'main.go',
    );

    expect(model.imports.map((i) => i.resolvedPath)).toEqual(['lib/l.go']);
  });

  it('measures a deeply nested file without overflowing the stack', async () => {
    const depth = 1000;
    const source = [
      'package a',
      '',
      'func Deep(x bool) {',
      ...Array.from({ length: depth }, () => 'if x {'),
      'x = false',
      ...Array.from({ length: depth }, () => '}'),
      '}',
      '',
    ].join('\n');
    const model = await parseOne(source);

    // package, func, the `if`s and the assignment.
    expect(model.logicalLoc).toBe(depth + 3);
    expect(model.functions.map((f) => f.name)).toEqual(['Deep']);
  });

  it('reads a function holding a 1,000-term && chain without overflowing the stack', async () => {
    const chain = Array(1000).fill('a').join(' && ');
    const model = await parseOne(
      `package a\n\nfunc Chain(a bool) bool {\n\treturn ${chain}\n}\n`,
    );

    expect(model.logicalLoc).toBe(3);
    expect(model.functions.map((f) => f.name)).toEqual(['Chain']);
    expect(model.halstead.totalOperators).toBeGreaterThan(999);
  });

  it('maps 20,000-term && chains and else-if chains without overflowing the stack', async () => {
    const chain = Array(20000).fill('a').join(' && ');
    const elseIfs = Array(20000).fill(' else if a {\n}').join('');
    const model = await parseOne(
      `package a\n\nfunc Chain(a bool) bool {\n\tif a {\n\t}${elseIfs}\n\treturn ${chain}\n}\n`,
    );

    expect(model.units).toHaveLength(1);
    expect(model.units[0].body).toHaveLength(2);
  });
});
