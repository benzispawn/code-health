import { describe, expect, it } from 'vitest';
import { DEFAULT_CONFIG } from '../../src/config/default-config';
import type { FileModel } from '../../src/contracts/file-model';
import { analyzeFileModel } from '../../src/core/analysis/analyze-file-model';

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
    units: [],
    halstead: {
      distinctOperators: 0,
      distinctOperands: 0,
      totalOperators: 0,
      totalOperands: 0,
    },
    codeLines: 0,
  };
}

describe('analyzeFileModel', () => {
  it('computes the file analysis from the model and config alone', () => {
    const analysis = analyzeFileModel(controllerModel(), DEFAULT_CONFIG);

    // Cyclomatic 1 + 3 + 3, cognitive 0 + 3 + 1, NPath 1 + 2 + 2.
    // LCOM-HS: (3 - 4/2) / 2 = 0.5 and (2 - 2/2) / 1 = 1, average 0.75.
    // MI: 171 - 5.2 ln(20 log2 4) - 0.23 * 7 - 16.2 ln 20 = 101.68, or 59.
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
          cognitiveComplexity: 3,
          npathComplexity: 2,
          parameterCount: 1,
        },
        {
          name: 'create',
          lineStart: 14,
          lineEnd: 16,
          loc: 3,
          decorators: ['Post'],
          cyclomaticComplexity: 3,
          cognitiveComplexity: 1,
          npathComplexity: 2,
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
        maintainabilityIndex: 59,
        cyclomaticComplexity: 7,
        cognitiveComplexity: 4,
        npathComplexity: 5,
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
