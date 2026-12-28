import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import type {
  FileModel,
  LanguageAdapter,
} from '../../src/contracts/file-model';
import { typescriptAdapter } from '../../src/core/adapters/typescript/typescript-adapter';
import { analyzeFileModel } from '../../src/core/analysis/analyze-file-model';
import { DEFAULT_CONFIG } from '../../src/config/default-config';

const SERVICE = `import { PlanRepository } from './plan.repository';
import { Missing } from './missing';
import fs from 'node:fs';

// Prices plans.
@Injectable()
export class BillingService {
  static version = 1;
  private total = 0;

  constructor(private readonly plans: PlanRepository) {}

  @Get('price')
  price(plan: string, seats: number): number {
    this.total = seats;
    return plan ? this.total : 0;
  }

  owner(): string {
    return this.plans.find();
  }
}

export const double = (value: number): number => value * 2;
`;

const FILES: Record<string, string> = {
  'src/billing/billing.service.ts': SERVICE,
  'src/billing/plan.repository.ts': `export class PlanRepository {
  find(): string {
    return 'pro';
  }
}
`,
  'src/billing/broken.ts': 'export function broken( {\n  return 1;\n',
};

let cwd: string;

beforeEach(() => {
  cwd = fs.mkdtempSync(path.join(os.tmpdir(), 'code-health-adapter-'));
  for (const [name, content] of Object.entries(FILES)) {
    const target = path.join(cwd, name);
    fs.mkdirSync(path.dirname(target), { recursive: true });
    fs.writeFileSync(target, content);
  }
});

afterEach(() => {
  fs.rmSync(cwd, { recursive: true, force: true });
});

function parse(name: string): FileModel {
  const adapter: LanguageAdapter = typescriptAdapter;
  const files = Object.keys(FILES).map((file) => path.join(cwd, file));
  return adapter.load({ cwd, files }).parse(path.join(cwd, name));
}

describe('typescriptAdapter', () => {
  it('identifies itself and the extensions it parses', () => {
    expect(typescriptAdapter.id).toBe('typescript.ts-morph');
    expect(typescriptAdapter.version).toBe('legacy-1');
    expect(typescriptAdapter.extensions).toEqual(['.ts', '.tsx']);
  });

  it('parses a file into facts only, with no metric values', () => {
    const { parseError, classes, units, halstead, codeLines, ...model } = parse(
      'src/billing/billing.service.ts',
    );

    expect(parseError).toBeFalsy();
    // 19 non-blank lines, one of them only a comment.
    expect(codeLines).toBe(18);
    expect(units.map((unit) => unit.name).sort()).toEqual([
      'constructor',
      'double',
      'owner',
      'price',
    ]);
    expect(halstead.totalOperators).toBeGreaterThan(0);
    expect(model).toEqual({
      path: 'src/billing/billing.service.ts',
      language: 'typescript',
      functions: [
        {
          name: 'constructor',
          lineStart: 11,
          lineEnd: 11,
          decorators: [],
          parameterCount: 1,
          source: 'constructor(private readonly plans: PlanRepository) {}',
        },
        {
          name: 'price',
          lineStart: 13,
          lineEnd: 17,
          decorators: ['Get'],
          parameterCount: 2,
          source: [
            "@Get('price')",
            '  price(plan: string, seats: number): number {',
            '    this.total = seats;',
            '    return plan ? this.total : 0;',
            '  }',
          ].join('\n'),
        },
        {
          name: 'owner',
          lineStart: 19,
          lineEnd: 21,
          decorators: [],
          parameterCount: 0,
          source: [
            'owner(): string {',
            '    return this.plans.find();',
            '  }',
          ].join('\n'),
        },
        {
          name: 'double',
          lineStart: 24,
          lineEnd: 24,
          decorators: [],
          parameterCount: 1,
          source: '(value: number): number => value * 2',
        },
      ],
      imports: [
        {
          source: './plan.repository',
          resolvedPath: 'src/billing/plan.repository.ts',
          isRelative: true,
        },
        { source: './missing', resolvedPath: undefined, isRelative: true },
        { source: 'node:fs', resolvedPath: undefined, isRelative: false },
      ],
      loc: 19,
      physicalLoc: 25,
      logicalLoc: 4,
      commentLines: 1,
      publicExportCount: 2,
    });

    expect(classes).toHaveLength(1);
    const { methodFieldUsage, ...service } = classes[0];
    expect(service).toEqual({
      name: 'BillingService',
      decorators: ['Injectable'],
      lineStart: 6,
      lineEnd: 22,
      methods: ['price', 'owner'],
      instanceFields: ['total', 'plans'],
    });
    // One entry per constructor and method; a parameter property counts as
    // used by the constructor. Order is not part of the contract.
    expect(methodFieldUsage.map((fields) => fields.join()).sort()).toEqual([
      'plans',
      'plans',
      'total',
    ]);
  });

  it('flags a file with syntax errors', () => {
    const model = parse('src/billing/broken.ts');

    expect(model.path).toBe('src/billing/broken.ts');
    expect(model.parseError).toBe(true);
  });
});

/** Writes `sources` next to the shared project and parses one of them. */
function parseSources(
  sources: Record<string, string>,
  name: string,
): FileModel {
  const files = Object.entries(sources).map(([file, content]) => {
    const target = path.join(cwd, file);
    fs.mkdirSync(path.dirname(target), { recursive: true });
    fs.writeFileSync(target, content);
    return target;
  });
  return typescriptAdapter.load({ cwd, files }).parse(path.join(cwd, name));
}

describe('typescriptAdapter imports', () => {
  const targets = {
    'src/helper.ts': 'export default function helper() {}\n',
    'src/tools.ts': 'export const tool = 1;\n',
    'src/polyfill.ts': 'export {};\n',
    'src/lib/index.ts': 'export const lib = 1;\n',
  };

  it('resolves require() of relative files and ignores other arguments', () => {
    const { imports } = parseSources(
      {
        ...targets,
        'src/main.ts': [
          "const a = require('./helper');",
          "const b = require('./lib');",
          "const c = require('helper');",
          "const d = require('./nope');",
          'const e = require(a);',
          'const f = require();',
          '',
        ].join('\n'),
      },
      'src/main.ts',
    );

    expect(imports).toEqual([
      { source: './helper', resolvedPath: 'src/helper.ts', isRelative: true },
      { source: './lib', resolvedPath: 'src/lib/index.ts', isRelative: true },
      { source: 'helper', resolvedPath: undefined, isRelative: false },
      { source: './nope', resolvedPath: undefined, isRelative: true },
    ]);
  });

  it('resolves default, namespace and side-effect imports', () => {
    const { imports } = parseSources(
      {
        ...targets,
        'src/main.ts': [
          "import helper from './helper';",
          "import * as tools from './tools';",
          "import './polyfill';",
          '',
        ].join('\n'),
      },
      'src/main.ts',
    );

    expect(imports.map((item) => item.resolvedPath)).toEqual([
      'src/helper.ts',
      'src/tools.ts',
      'src/polyfill.ts',
    ]);
  });
});

describe('typescriptAdapter line counts and names', () => {
  it('counts single-line and multi-line block comments', () => {
    const model = parseSources(
      {
        'src/comments.ts': [
          '/* single */',
          'const a = 1;',
          'const b = 2; /* trailing */',
          'const c = 3;',
          '/*',
          ' * multi',
          ' */',
          'const d = 4;',
          '',
        ].join('\n'),
      },
      'src/comments.ts',
    );

    expect(model.commentLines).toBe(5);
  });

  it('reports an empty file as zero lines with a zero comment ratio', () => {
    const model = parseSources({ 'src/empty.ts': '' }, 'src/empty.ts');

    expect(model.physicalLoc).toBe(0);
    expect(analyzeFileModel(model, DEFAULT_CONFIG).metrics.commentRatio).toBe(
      0,
    );
  });

  it('takes functions from top-level initialised variables only', () => {
    const { functions } = parseSources(
      {
        'src/functions.ts': [
          'export function outer() {',
          '  const inner = () => 1;',
          '  return inner;',
          '}',
          'if (outer) {',
          '  const nested = () => 2;',
          '}',
          'let pending: () => void;',
          'export const value = 3;',
          'export const made = factory(outer, value);',
          'export default function () {}',
          '',
        ].join('\n'),
      },
      'src/functions.ts',
    );

    expect(
      functions.map(({ name, parameterCount }) => [name, parameterCount]),
    ).toEqual([
      ['outer', 0],
      ['anonymous', 0],
      ['made', 2],
    ]);
  });

  it('names a class without a name AnonymousClass', () => {
    const { classes } = parseSources(
      { 'src/anonymous.ts': 'export default class {}\n' },
      'src/anonymous.ts',
    );

    expect(classes.map((item) => item.name)).toEqual(['AnonymousClass']);
  });
});
