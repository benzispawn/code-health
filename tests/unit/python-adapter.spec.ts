import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type {
  FileModel,
  LanguageAdapter,
  ParsedSources,
} from '../../src/contracts/file-model';
import { pythonAdapter } from '../../src/core/adapters/python/python-adapter';
import { typescriptAdapter } from '../../src/core/adapters/typescript/typescript-adapter';

const BILLING = [
  '"""Billing module."""',
  'import os',
  'import pkg.util',
  'from pkg.util import helper',
  'from . import sibling',
  'from ..other import thing',
  'from missing.mod import nothing',
  '',
  '# Prices things.',
  '@register',
  'class Billing:',
  '    """Prices."""',
  '    rate = 1',
  '',
  '    def __init__(self, plans):',
  '        self.plans = plans',
  '        self.total = 0',
  '',
  '    @route("/price")',
  '    def price(self, seats):',
  '        self.total = seats',
  '        return self.plans',
  '',
  '    async def owner(self):',
  '        return self.total',
  '',
  '    def other(self):',
  '        def inner():',
  '            return 1',
  '        return inner()',
  '',
  '',
  'def top(a, b=2):',
  '    return a',
  '',
  '',
  'double = lambda x: x * 2',
  '_private = 1',
  'CONST = 3',
];

const BILLING_PATH = 'pkg/sub/billing.py';

/** Source text of lines `from`..`to` (1-based), first line without indent. */
function lines(from: number, to: number): string {
  return BILLING.slice(from - 1, to)
    .join('\n')
    .trimStart();
}

let cwd: string;

beforeEach(() => {
  cwd = fs.mkdtempSync(path.join(os.tmpdir(), 'code-health-python-'));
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
  const sources = await pythonAdapter.load({ cwd, files: write(files) });
  return sources.parse(path.join(cwd, name));
}

function parseOne(source: string): Promise<FileModel> {
  return parseIn({ 'sample.py': source }, 'sample.py');
}

const PROJECT = {
  [BILLING_PATH]: `${BILLING.join('\n')}\n`,
  'pkg/util.py': 'def helper():\n    return 1\n',
  'pkg/sub/sibling.py': 'x = 1\n',
  'pkg/other.py': 'thing = 1\n',
};

describe('LanguageAdapter contract', () => {
  it('lets load return sources or a promise of sources', async () => {
    const files = write({ 'a.ts': 'export const a = 1;\n' });
    const sync: LanguageAdapter = typescriptAdapter;
    const asyncAdapter: LanguageAdapter = pythonAdapter;
    const fake: LanguageAdapter = {
      id: 'fake',
      version: '1',
      extensions: ['.x'],
      load: () => Promise.resolve({ parse: () => ({}) as FileModel }),
    };

    const loaded: ParsedSources = sync.load({ cwd, files });
    expect(typeof loaded.parse).toBe('function');
    expect(typeof (await fake.load({ cwd, files })).parse).toBe('function');

    const py = write({ 'a.py': 'a = 1\n' });
    const pending = asyncAdapter.load({ cwd, files: py });
    expect(pending).toBeInstanceOf(Promise);
    const parsed = (await pending).parse(py[0]);
    expect(parsed.path).toBe('a.py');
  });
});

describe('pythonAdapter', () => {
  it('identifies itself and the extensions it parses', () => {
    expect(pythonAdapter.id).toBe('python.tree-sitter');
    expect(typeof pythonAdapter.version).toBe('string');
    expect(pythonAdapter.extensions).toEqual(['.py']);
  });

  it('initialises the grammar once however many times load is called', async () => {
    vi.resetModules();
    const { Parser } = await import('web-tree-sitter');
    const init = vi.spyOn(Parser, 'init');
    const fresh = await import('../../src/core/adapters/python/python-adapter');
    const files = write({ 'a.py': 'a = 1\n' });

    await Promise.all([
      fresh.pythonAdapter.load({ cwd, files }),
      fresh.pythonAdapter.load({ cwd, files }),
    ]);
    await fresh.pythonAdapter.load({ cwd, files });

    expect(init).toHaveBeenCalledTimes(1);
    init.mockRestore();
  });

  it('loads the Python grammar once however many times load is called', async () => {
    vi.resetModules();
    const { Language } = await import('web-tree-sitter');
    const load = vi.spyOn(Language, 'load');
    const fresh = await import('../../src/core/adapters/python/python-adapter');
    const files = write({ 'a.py': 'a = 1\n' });

    await fresh.pythonAdapter.load({ cwd, files });
    await fresh.pythonAdapter.load({ cwd, files });

    expect(load).toHaveBeenCalledTimes(1);
    load.mockRestore();
  });

  it('reports path, language and line counts', async () => {
    const model = await parseIn(PROJECT, BILLING_PATH);

    expect(model.path).toBe(BILLING_PATH);
    expect(model.language).toBe('python');
    expect(model.physicalLoc).toBe(39);
    // 9 blank lines.
    expect(model.loc).toBe(30);
    // The module docstring, one `#` line and the class docstring.
    expect(model.commentLines).toBe(3);
    expect(model.parseError).toBeFalsy();
  });

  it('counts simple and compound statements once, also on one line', async () => {
    const model = await parseOne(
      [
        'import os',
        'x = 1',
        'if x:',
        '    y = 2',
        'else:',
        '    y = 3',
        'for i in range(3):',
        '    pass',
        'def f():',
        '    return 1',
        'a = 1; b = 2',
        '',
      ].join('\n'),
    );

    expect(model.logicalLoc).toBe(11);
  });

  it('counts a match and the statements in its cases, not the case clauses', async () => {
    const model = await parseOne(
      [
        'match cmd:',
        '    case 1:',
        '        a = 1',
        '    case _:',
        '        b = 2',
        '',
      ].join('\n'),
    );

    expect(model.logicalLoc).toBe(3);
  });

  it('counts comment lines and multi-line docstrings, not "#" in strings', async () => {
    const model = await parseOne(
      [
        '"""Module doc',
        'spanning two lines."""',
        '# full comment',
        'x = 1  # trailing',
        'class A:',
        '    """Doc."""',
        '    def f(self):',
        "        '''Doc.'''",
        '        return "# not a comment"',
        '',
      ].join('\n'),
    );

    expect(model.commentLines).toBe(6);
  });

  it('flags a file with syntax errors only', async () => {
    const broken = await parseOne('def broken(:\n    return 1\n');
    const clean = await parseOne('def fine():\n    return 1\n');

    expect(broken.parseError).toBe(true);
    expect(clean.parseError).toBeUndefined();
  });

  it('lists top-level functions, methods and module-level lambdas', async () => {
    const { functions } = await parseIn(PROJECT, BILLING_PATH);

    // `inner` is nested and is not listed.
    expect(functions).toEqual([
      {
        name: '__init__',
        lineStart: 15,
        lineEnd: 17,
        decorators: [],
        parameterCount: 1,
        source: lines(15, 17),
      },
      {
        name: 'price',
        lineStart: 19,
        lineEnd: 22,
        decorators: ['route'],
        parameterCount: 1,
        source: lines(19, 22),
      },
      {
        name: 'owner',
        lineStart: 24,
        lineEnd: 25,
        decorators: [],
        parameterCount: 0,
        source: lines(24, 25),
      },
      {
        name: 'other',
        lineStart: 27,
        lineEnd: 30,
        decorators: [],
        parameterCount: 0,
        source: lines(27, 30),
      },
      {
        name: 'top',
        lineStart: 33,
        lineEnd: 34,
        decorators: [],
        parameterCount: 2,
        source: lines(33, 34),
      },
      {
        name: 'double',
        lineStart: 37,
        lineEnd: 37,
        decorators: [],
        parameterCount: 1,
        source: 'lambda x: x * 2',
      },
    ]);
  });

  it('describes a class with its methods, fields and field usage', async () => {
    const { classes } = await parseIn(PROJECT, BILLING_PATH);

    expect(classes).toHaveLength(1);
    const { methodFieldUsage, ...billing } = classes[0];
    expect(billing).toEqual({
      name: 'Billing',
      decorators: ['register'],
      lineStart: 10,
      lineEnd: 30,
      methods: ['__init__', 'price', 'owner', 'other'],
      instanceFields: ['plans', 'total'],
    });
    // One entry per method; order inside an entry is not part of the contract.
    expect(
      methodFieldUsage.map((fields) => [...fields].sort().join()).sort(),
    ).toEqual(['', 'plans,total', 'plans,total', 'total']);
  });

  it('resolves imports to project files, otherwise leaves them external', async () => {
    const { imports } = await parseIn(PROJECT, BILLING_PATH);

    expect(imports).toEqual([
      { source: 'os', resolvedPath: undefined, isRelative: false },
      { source: 'pkg.util', resolvedPath: 'pkg/util.py', isRelative: false },
      { source: 'pkg.util', resolvedPath: 'pkg/util.py', isRelative: false },
      { source: '.', resolvedPath: 'pkg/sub/sibling.py', isRelative: true },
      { source: '..other', resolvedPath: 'pkg/other.py', isRelative: true },
      {
        source: 'missing.mod',
        resolvedPath: undefined,
        isRelative: false,
      },
    ]);
  });

  it('resolves a package import to its __init__.py', async () => {
    const { imports } = await parseIn(
      {
        'app/main.py': 'import lib.core\n',
        'lib/core/__init__.py': '',
      },
      'app/main.py',
    );

    expect(imports).toEqual([
      {
        source: 'lib.core',
        resolvedPath: 'lib/core/__init__.py',
        isRelative: false,
      },
    ]);
  });

  const PKG = {
    'pkg/__init__.py': '',
    'pkg/a.py': '',
    'pkg/b.py': '',
    'pkg/sub/__init__.py': '',
    'pkg/sub/c.py': '',
  };

  it.each([
    ['an aliased module', 'import pkg.a as q', [['pkg.a', 'pkg/a.py', false]]],
    [
      'several modules',
      'import pkg.a, pkg.b as y',
      [
        ['pkg.a', 'pkg/a.py', false],
        ['pkg.b', 'pkg/b.py', false],
      ],
    ],
    [
      'an aliased relative name, which is still a file',
      'from . import a as aa, b',
      [
        ['.', 'pkg/a.py', true],
        ['.', 'pkg/b.py', true],
      ],
    ],
    [
      'relative names in parentheses',
      'from . import (a,\n    b)',
      [
        ['.', 'pkg/a.py', true],
        ['.', 'pkg/b.py', true],
      ],
    ],
    [
      'a relative name that is not a file, next to one that is',
      'from . import a, missing',
      [['.', 'pkg/a.py', true]],
    ],
    [
      'a relative name that is not a file, so the package',
      'from . import missing',
      [['.', 'pkg/__init__.py', true]],
    ],
    [
      'a relative module that is missing, which is not the package',
      'from .nope import x',
      [['.nope', undefined, true]],
    ],
    ['a relative module', 'from .a import x as y', [['.a', 'pkg/a.py', true]]],
    ['a wildcard', 'from . import *', [['.', 'pkg/__init__.py', true]]],
    ['a future import', 'from __future__ import annotations', []],
  ])('resolves %s', async (_label, line, expected) => {
    const { imports } = await parseIn(
      { ...PKG, 'pkg/m.py': `${line}\n` },
      'pkg/m.py',
    );

    expect(
      imports.map((i) => [i.source, i.resolvedPath, i.isRelative]),
    ).toEqual(expected);
  });

  it('climbs one folder per extra dot', async () => {
    const { imports } = await parseIn(
      { ...PKG, 'pkg/sub/m.py': 'from .. import a\nfrom ... import zzz\n' },
      'pkg/sub/m.py',
    );

    expect(imports.map((i) => i.resolvedPath)).toEqual(['pkg/a.py', undefined]);
  });

  it("resolves an absolute import from the importing file's folder and its parents", async () => {
    const { imports } = await parseIn(
      { ...PKG, 'pkg/sub/m.py': 'import c\nimport a\n' },
      'pkg/sub/m.py',
    );

    expect(imports.map((i) => i.resolvedPath)).toEqual([
      'pkg/sub/c.py',
      'pkg/a.py',
    ]);
  });

  it('counts public top-level names, skipping underscore names', async () => {
    const model = await parseIn(PROJECT, BILLING_PATH);

    // Billing, top, double, CONST; not _private, rate or imports.
    expect(model.publicExportCount).toBe(4);
  });

  it('lets __all__ override the public names', async () => {
    const model = await parseOne(
      [
        '__all__ = ["a", "_b"]',
        'def a(): pass',
        'def _b(): pass',
        'def c(): pass',
        '',
      ].join('\n'),
    );

    expect(model.publicExportCount).toBe(2);
  });

  it('fills Halstead counts and codeLines', async () => {
    const model = await parseIn(PROJECT, BILLING_PATH);

    expect(model.halstead.totalOperators).toBeGreaterThan(0);
    expect(model.halstead.totalOperands).toBeGreaterThan(0);
    // 30 non-blank lines less the module docstring, `#` line and class docstring.
    expect(model.codeLines).toBe(27);
  });

  it('counts the lines of a 20,000-term expression without overflowing the stack', async () => {
    const model = await parseOne(
      `# note\nx = ${Array(20000).fill('a').join(' + ')}\n`,
    );

    expect(model.logicalLoc).toBe(1);
    expect(model.commentLines).toBe(1);
    expect(model.codeLines).toBe(1);
  });

  it.each([
    ['a tuple', '__all__ = ("a", "b")', 2],
    ['a name that is not a list or tuple', '__all__ = names\ndef a(): pass', 1],
    ['duplicates', '__all__ = ["a", "a"]', 1],
    ['prefixed and quoted strings', "__all__ = [r'a', b\"b\", 'c']", 3],
    [
      'one name quoted three ways',
      "__all__ = ['a', \"a\", r'a', b'a', u'a', f'a', rb'a', '''a''']",
      1,
    ],
    ['a bare annotation', 'x: int\npass', 1],
    ['non-strings', '__all__ = ["a", b, 3]', 1],
    ['another name', '__other__ = ["a", "b"]\ndef x(): pass', 1],
    ['an annotated assignment', 'x: int = 1\n_y = 2', 1],
    ['a repeated name', 'def a(): pass\ndef a(): pass', 1],
    ['an augmented assignment', 'x = 1\nx += 1', 1],
    ['tuple targets', 'a, b = 1, 2', 0],
    ['an attribute target', 'obj.x = 1', 0],
    ['an expression statement', 'print(1)', 0],
    ['a decorated class', '@d\nclass A: pass\n@d\ndef _b(): pass', 1],
  ])('counts public names for %s', async (_label, source, expected) => {
    const model = await parseOne(`${source}\n`);

    expect(model.publicExportCount).toBe(expected);
  });

  it.each([
    ['self', 'def f(self, a): pass', 1],
    ['cls', 'def f(cls, a): pass', 1],
    ['a keyword-only separator', 'def f(a, *, b): pass', 2],
    ['a positional-only separator', 'def f(a, /, b): pass', 2],
    ['star arguments', 'def f(a, *args, **kw): pass', 3],
    [
      'a comment between parameters',
      'def f(\n    a,  # first\n    b,\n): pass',
      2,
    ],
    ['no parameters', 'def f(): pass', 0],
    ['self that is not first', 'def f(a, self): pass', 2],
    [
      'a first parameter that only looks like self',
      'def f(selfish, a): pass',
      2,
    ],
  ])('counts parameters with %s', async (_label, source, expected) => {
    const model = await parseOne(`${source}\n`);

    expect(model.functions[0].parameterCount).toBe(expected);
  });

  it.each([
    ['a plain name', '@deco\ndef f(): pass', ['deco']],
    ['a call', '@deco(1, 2)\ndef f(): pass', ['deco']],
    [
      'dotted names',
      '@app.route("/x")\n@pkg.mark\ndef f(): pass',
      ['app.route', 'pkg.mark'],
    ],
    ['a decorated class', '@deco\nclass A: pass', ['deco']],
    ['none', 'def f(): pass', []],
  ])('lists decorators for %s', async (_label, source, expected) => {
    const model = await parseOne(`${source}\n`);

    const found = model.functions[0]?.decorators ?? model.classes[0].decorators;
    expect(found).toEqual(expected);
  });

  it('reads the fields of a class whose method holds a 20,000-term expression', async () => {
    const terms = Array(20000).fill('self.a').join(' + ');
    const model = await parseOne(
      `class A:\n    def go(self):\n        self.a = 1\n        return ${terms}\n`,
    );

    expect(model.classes[0].instanceFields).toEqual(['a']);
    expect(model.classes[0].methodFieldUsage).toEqual([['a']]);
  });

  it('keeps only self attributes as fields, including augmented assignments', async () => {
    const model = await parseOne(
      [
        'class A:',
        '    def go(self, other):',
        '        self.a = 1',
        '        self.n += 1',
        '        other.b = 2',
        '        cls.c = 3',
        '        self.items[0] = 4',
        '        x = self.a + other.b + self.zzz',
        '',
      ].join('\n'),
    );

    expect(model.classes[0].instanceFields).toEqual(['a', 'n']);
    expect(model.classes[0].methodFieldUsage).toEqual([['a', 'n']]);
  });

  it('keeps the adapter version stable for reports', () => {
    expect(pythonAdapter.version).toBe('1');
  });

  it('counts lines of a file without a final newline and ignores blank-looking lines', async () => {
    const model = await parseOne('a = 1\n   \t\nb = 2');

    expect(model.physicalLoc).toBe(3);
    expect(model.loc).toBe(2);
  });

  it('does not take a string in an if block for a docstring', async () => {
    const model = await parseOne('if x:\n    "not a docstring"\n');

    expect(model.commentLines).toBe(0);
    expect(model.codeLines).toBe(2);
    expect(model.halstead.totalOperands).toBe(2);
  });

  it('names a module-level lambda by its target and lists it as a function', async () => {
    const model = await parseOne(
      'f = lambda a, b: a\nx = 1\nif x:\n    g = lambda: 1\n',
    );

    expect(model.functions.map((fn) => [fn.name, fn.parameterCount])).toEqual([
      ['f', 2],
    ]);
  });

  it('still reads a file with broken syntax and flags it', async () => {
    const model = await parseOne(
      'from\nimport\nclass\nmatch :\n@\ndef (:\nx = 1\n',
    );

    expect(model.parseError).toBe(true);
    expect(model.physicalLoc).toBe(7);
  });
});
