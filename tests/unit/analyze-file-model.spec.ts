import { describe, expect, it } from 'vitest';
import { DEFAULT_CONFIG } from '../../src/config/default-config';
import type { ControlFlowNode } from '../../src/contracts/control-flow';
import type { FileModel } from '../../src/contracts/file-model';
import { analyzeFileModel } from '../../src/core/analysis/analyze-file-model';
import { parseSource } from './helpers/parse-source';

const CONSTRUCTOR =
  'constructor(private readonly a: A, private readonly b: B) {}';
const LIST = [
  'list(flag: boolean) {',
  '  if (flag && this.a) {',
  '    return 1;',
  '  }',
  '  return 0;',
  '}',
].join('\n');
const CREATE = ['create(x?: string) {', '  return x || this.b;', '}'].join(
  '\n',
);

const AND: ControlFlowNode = {
  kind: 'logical',
  operator: 'and',
  left: [],
  right: [],
};
const OR: ControlFlowNode = {
  kind: 'logical',
  operator: 'or',
  left: [],
  right: [],
};
const RETURN: ControlFlowNode = { kind: 'return', value: [] };

/** Built by hand, with no file on disk and no parser. */
function controllerModel(): FileModel {
  return {
    path: 'src/billing/billing.controller.ts',
    language: 'typescript',
    functions: [
      {
        name: 'constructor',
        lineStart: 5,
        lineEnd: 5,
        decorators: [],
        parameterCount: 2,
        source: CONSTRUCTOR,
      },
      {
        name: 'list',
        lineStart: 7,
        lineEnd: 12,
        decorators: ['Get'],
        parameterCount: 1,
        source: LIST,
      },
      {
        name: 'create',
        lineStart: 14,
        lineEnd: 16,
        decorators: ['Post'],
        parameterCount: 1,
        source: CREATE,
      },
    ],
    classes: [
      {
        name: 'BillingController',
        decorators: ['Controller'],
        lineStart: 3,
        lineEnd: 17,
        methods: ['list', 'create'],
        instanceFields: ['a', 'b'],
        methodFieldUsage: [['a', 'b'], ['a'], ['b']],
      },
      {
        name: 'Pair',
        decorators: [],
        lineStart: 18,
        lineEnd: 19,
        methods: ['x', 'y'],
        instanceFields: ['x', 'y'],
        methodFieldUsage: [['x'], ['y']],
      },
      {
        name: 'Marker',
        decorators: [],
        lineStart: 20,
        lineEnd: 20,
        methods: [],
        instanceFields: [],
        methodFieldUsage: [],
      },
    ],
    imports: [
      {
        source: './billing.service',
        resolvedPath: 'src/billing/billing.service.ts',
        isRelative: true,
      },
      { source: 'rxjs', resolvedPath: undefined, isRelative: false },
    ],
    loc: 20,
    physicalLoc: 24,
    logicalLoc: 9,
    commentLines: 5,
    publicExportCount: 2,
    units: [
      { name: 'constructor', lineStart: 5, lineEnd: 5, body: [] },
      {
        name: 'list',
        lineStart: 7,
        lineEnd: 12,
        body: [{ kind: 'if', condition: [AND], then: [RETURN] }, RETURN],
      },
      {
        name: 'create',
        lineStart: 14,
        lineEnd: 16,
        body: [{ kind: 'return', value: [OR] }],
      },
    ],
    halstead: {
      distinctOperators: 2,
      distinctOperands: 2,
      totalOperators: 4,
      totalOperands: 4,
    },
    codeLines: 10,
  };
}

describe('analyzeFileModel', () => {
  it('computes the file analysis from the model and config alone', () => {
    const analysis = analyzeFileModel(controllerModel(), DEFAULT_CONFIG);

    // Cyclomatic 1 + 3 + 2, cognitive 0 + 2 + 1, NPath 1 + 3 + 1, from the units.
    // LCOM-HS: (3 - 4/2) / 2 = 0.5 and (2 - 2/2) / 1 = 1, average 0.75.
    // Halstead V = 8 log2 4 = 16, D = 2, E = 32. MI: 171 - 5.2 ln 16 - 0.23 * 6 - 16.2 ln 10 = 117.9, or 69.
    expect(analysis).toEqual({
      path: 'src/billing/billing.controller.ts',
      domain: 'billing',
      layer: 'controller',
      loc: 20,
      functions: [
        {
          name: 'constructor',
          lineStart: 5,
          lineEnd: 5,
          loc: 1,
          decorators: [],
          cyclomaticComplexity: 1,
          cognitiveComplexity: 0,
          npathComplexity: 1,
          parameterCount: 2,
        },
        {
          name: 'list',
          lineStart: 7,
          lineEnd: 12,
          loc: 6,
          decorators: ['Get'],
          cyclomaticComplexity: 3,
          cognitiveComplexity: 2,
          npathComplexity: 3,
          parameterCount: 1,
        },
        {
          name: 'create',
          lineStart: 14,
          lineEnd: 16,
          loc: 3,
          decorators: ['Post'],
          cyclomaticComplexity: 2,
          cognitiveComplexity: 1,
          npathComplexity: 1,
          parameterCount: 1,
        },
      ],
      classes: [
        {
          name: 'BillingController',
          decorators: ['Controller'],
          lineStart: 3,
          lineEnd: 17,
          loc: 15,
          methods: ['list', 'create'],
          methodCount: 2,
          instanceFields: ['a', 'b'],
          cohesion: {
            fieldCount: 2,
            methodCount: 3,
            methodFieldIntersections: 4,
            lcomHs: 0.5,
          },
        },
        {
          name: 'Pair',
          decorators: [],
          lineStart: 18,
          lineEnd: 19,
          loc: 2,
          methods: ['x', 'y'],
          methodCount: 2,
          instanceFields: ['x', 'y'],
          cohesion: {
            fieldCount: 2,
            methodCount: 2,
            methodFieldIntersections: 2,
            lcomHs: 1,
          },
        },
        {
          name: 'Marker',
          decorators: [],
          lineStart: 20,
          lineEnd: 20,
          loc: 1,
          methods: [],
          methodCount: 0,
          instanceFields: [],
          cohesion: undefined,
        },
      ],
      imports: controllerModel().imports,
      changeCoupling: [],
      metrics: {
        maintainabilityIndex: 69,
        cyclomaticComplexity: 6,
        cognitiveComplexity: 3,
        npathComplexity: 5,
        halsteadVolume: 16,
        halsteadDifficulty: 2,
        halsteadEffort: 32,
        physicalLoc: 24,
        logicalLoc: 9,
        commentLines: 5,
        commentRatio: 21,
        duplicationPercent: 0,
        dependencyDepth: 0,
        publicExportCount: 2,
        controllerCount: 1,
        endpointCount: 2,
        fanIn: 0,
        fanOut: 2,
        averageLcomHs: 0.75,
      },
      score: 100,
    });
    expect('parseError' in analysis).toBe(false);
  });

  it('keeps the parse error flag and leaves missing cohesion undefined', () => {
    const analysis = analyzeFileModel(
      {
        path: 'src/broken.ts',
        language: 'typescript',
        functions: [],
        classes: [],
        imports: [],
        loc: 0,
        physicalLoc: 0,
        logicalLoc: 0,
        commentLines: 0,
        publicExportCount: 0,
        units: [],
        halstead: {
          distinctOperators: 0,
          distinctOperands: 0,
          totalOperators: 0,
          totalOperands: 0,
        },
        codeLines: 0,
        parseError: true,
      },
      DEFAULT_CONFIG,
    );

    expect(analysis.parseError).toBe(true);
    expect(analysis.domain).toBeUndefined();
    expect(analysis.layer).toBeUndefined();
    expect(analysis.metrics.commentRatio).toBe(0);
    expect(analysis.metrics.averageLcomHs).toBeUndefined();
  });
});

const emptyModel: FileModel = {
  path: 'src/a.ts',
  language: 'typescript',
  functions: [],
  classes: [],
  imports: [],
  loc: 1,
  physicalLoc: 1,
  logicalLoc: 0,
  commentLines: 0,
  publicExportCount: 0,
  units: [],
  halstead: {
    distinctOperators: 0,
    distinctOperands: 0,
    totalOperators: 0,
    totalOperands: 0,
  },
  codeLines: 0,
};

describe('analyzeFileModel decorators and cohesion', () => {
  it.each([
    ['Get', 1],
    ['Post', 1],
    ['Put', 1],
    ['Patch', 1],
    ['Delete', 1],
    ['Options', 1],
    ['Head', 1],
    ['All', 1],
    ['Injectable', 0],
  ])('counts a function decorated @%s as %i endpoint(s)', (name, count) => {
    const handler = {
      name: 'handle',
      lineStart: 1,
      lineEnd: 1,
      decorators: [name],
      parameterCount: 0,
      source: 'handle() {}',
    };

    const analysis = analyzeFileModel(
      { ...emptyModel, functions: [handler] },
      DEFAULT_CONFIG,
    );

    expect(analysis.metrics.endpointCount).toBe(count);
  });

  it('reports cohesion for a class with fields but no members', () => {
    const analysis = analyzeFileModel(
      {
        ...emptyModel,
        classes: [
          {
            name: 'Dto',
            decorators: [],
            lineStart: 1,
            lineEnd: 1,
            methods: [],
            instanceFields: ['a', 'b'],
            methodFieldUsage: [],
          },
        ],
      },
      DEFAULT_CONFIG,
    );

    expect(analysis.classes[0].cohesion).toEqual({
      fieldCount: 2,
      methodCount: 0,
      methodFieldIntersections: 0,
      lcomHs: undefined,
    });
  });
});

describe('analyzeFileModel framework extensions', () => {
  it('counts no NestJS controllers or endpoints for a java model', () => {
    const { metrics } = analyzeFileModel(
      { ...controllerModel(), language: 'java' },
      DEFAULT_CONFIG,
    );

    expect([metrics.controllerCount, metrics.endpointCount]).toEqual([0, 0]);
  });

  it('counts them for typescript when the framework is not nestjs', () => {
    const config = {
      ...DEFAULT_CONFIG,
      project: { ...DEFAULT_CONFIG.project, framework: 'typescript' as const },
    };

    const { metrics } = analyzeFileModel(controllerModel(), config);

    expect([metrics.controllerCount, metrics.endpointCount]).toEqual([1, 2]);
  });
});

const IF_AND: ControlFlowNode = {
  kind: 'if',
  condition: [AND],
  then: [RETURN],
};

function fn(name: string, lineStart: number, lineEnd: number) {
  return {
    name,
    lineStart,
    lineEnd,
    decorators: [],
    parameterCount: 0,
    // Plain text with no branches, so only the units can explain the values.
    source: `${name}() {}`,
  };
}

describe('analyzeFileModel complexity from units', () => {
  const model: FileModel = {
    ...emptyModel,
    functions: [fn('outer', 1, 6), fn('inner', 3, 4), fn('plain', 8, 8)],
    units: [
      { name: 'outer', lineStart: 1, lineEnd: 6, body: [IF_AND] },
      { name: 'plain', lineStart: 8, lineEnd: 8, body: [] },
      // A callback with no function around it: no per-function entry.
      { name: 'callback', lineStart: 10, lineEnd: 12, body: [IF_AND, IF_AND] },
    ],
  };

  it('reads each function from the unit that contains its lines', () => {
    const { functions } = analyzeFileModel(model, DEFAULT_CONFIG);

    expect(
      functions.map((item) => [
        item.name,
        item.cyclomaticComplexity,
        item.cognitiveComplexity,
        item.npathComplexity,
      ]),
    ).toEqual([
      ['outer', 3, 2, 3],
      ['inner', 3, 2, 3],
      ['plain', 1, 0, 1],
    ]);
  });

  it('sums every unit at file level, including ones with no function', () => {
    const { metrics } = analyzeFileModel(model, DEFAULT_CONFIG);

    // outer 3 + plain 1 + callback (1 + 2 ifs + 2 &&) 5.
    expect(metrics.cyclomaticComplexity).toBe(9);
    // 2 + 0 + 4.
    expect(metrics.cognitiveComplexity).toBe(6);
    // 3 + 1 + 3 * 3.
    expect(metrics.npathComplexity).toBe(13);
  });

  it('sums to 0 for a file with no units', () => {
    const { metrics } = analyzeFileModel(emptyModel, DEFAULT_CONFIG);

    expect([
      metrics.cyclomaticComplexity,
      metrics.cognitiveComplexity,
      metrics.npathComplexity,
    ]).toEqual([0, 0, 0]);
  });
});

describe('analyzeFileModel Halstead and maintainability', () => {
  const counts = {
    distinctOperators: 2,
    distinctOperands: 2,
    totalOperators: 4,
    totalOperands: 4,
  };

  it('reports Halstead volume, difficulty and effort from the counts', () => {
    const { metrics } = analyzeFileModel(
      { ...emptyModel, halstead: counts },
      DEFAULT_CONFIG,
    );

    // V = 8 log2 4, D = (2 / 2) * (4 / 2), E = D * V.
    expect(metrics.halsteadVolume).toBe(16);
    expect(metrics.halsteadDifficulty).toBe(2);
    expect(metrics.halsteadEffort).toBe(32);
  });

  it('reports 0 Halstead values for a file with no tokens', () => {
    const { metrics } = analyzeFileModel(emptyModel, DEFAULT_CONFIG);

    expect([
      metrics.halsteadVolume,
      metrics.halsteadDifficulty,
      metrics.halsteadEffort,
    ]).toEqual([0, 0, 0]);
  });

  it('counts a file with no units as cyclomatic 1 in the index', () => {
    // 171 - 5.2 ln 16 - 0.23 * 1 - 16.2 ln 1 = 156.35, or 91; with 0 it is 92.
    const { metrics } = analyzeFileModel(
      { ...emptyModel, halstead: counts, codeLines: 1 },
      DEFAULT_CONFIG,
    );

    expect(metrics.maintainabilityIndex).toBe(91);
  });

  it('takes volume and code lines as at least 1 and caps the index at 100', () => {
    const { metrics } = analyzeFileModel(emptyModel, DEFAULT_CONFIG);

    expect(metrics.maintainabilityIndex).toBe(100);
  });

  it('clamps the index at 0 for a very large file', () => {
    const { metrics } = analyzeFileModel(
      { ...emptyModel, halstead: counts, codeLines: 1_000_000 },
      DEFAULT_CONFIG,
    );

    expect(metrics.maintainabilityIndex).toBe(0);
  });
});

describe('analyzeFileModel on a parsed TypeScript file', () => {
  const SHIP = `function ship(order?: Order, rush = false) {
  if (!order?.items.length) return 0;
  let total = 0;
  for (const item of order.items) {
    if (item.taxed && !item.exempt) total += item.price * 1.2;
    else total += item.price ?? 0;
  }
  return rush ? total + 10 : total;
}
`;

  it('scores the worked example of docs/counting-rules.md', () => {
    const analysis = analyzeFileModel(parseSource(SHIP), DEFAULT_CONFIG);

    expect(analysis.functions).toHaveLength(1);
    expect(analysis.functions[0]).toMatchObject({
      cyclomaticComplexity: 7,
      cognitiveComplexity: 7,
      npathComplexity: 16,
    });
    expect(analysis.metrics).toMatchObject({
      cyclomaticComplexity: 7,
      cognitiveComplexity: 7,
      npathComplexity: 16,
    });
    expect(analysis.metrics.halsteadVolume).toBeGreaterThan(0);
  });

  it('counts a top-level callback in the file but not as a function', () => {
    const analysis = analyzeFileModel(
      parseSource('export const ids = [1, 2].filter((n) => n > 1 && n < 9);\n'),
      DEFAULT_CONFIG,
    );

    expect(analysis.metrics.cyclomaticComplexity).toBe(2);
    expect(analysis.functions.map((item) => item.name)).not.toContain('filter');
  });
});
