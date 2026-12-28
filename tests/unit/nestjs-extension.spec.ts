import { describe, expect, it } from 'vitest';
import type {
  ClassModel,
  FileModel,
  FunctionModel,
} from '../../src/contracts/file-model';
import { nestjsExtension } from '../../src/core/frameworks/nestjs/nestjs-extension';

function fn(...decorators: string[]): FunctionModel {
  return {
    name: 'handle',
    lineStart: 1,
    lineEnd: 1,
    decorators,
    parameterCount: 0,
    source: 'handle() {}',
  };
}

function cls(...decorators: string[]): ClassModel {
  return {
    name: 'Thing',
    decorators,
    lineStart: 1,
    lineEnd: 1,
    methods: [],
    instanceFields: [],
    methodFieldUsage: [],
  };
}

function model(classes: ClassModel[], functions: FunctionModel[]): FileModel {
  return {
    path: 'src/a.ts',
    language: 'typescript',
    functions,
    classes,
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
}

describe('nestjsExtension', () => {
  it('identifies itself and the languages it applies to', () => {
    expect(nestjsExtension.id).toBe('nestjs');
    expect(nestjsExtension.languages).toEqual(['typescript']);
  });

  it('counts classes decorated @Controller', () => {
    const classes = [
      cls('Controller'),
      cls('Injectable'),
      cls(),
      cls('UseGuards', 'Controller'),
    ];

    expect(nestjsExtension.analyze(model(classes, []))).toEqual({
      controllerCount: 2,
      endpointCount: 0,
    });
  });

  it('counts each function with a route decorator once', () => {
    const functions = [
      fn('Get'),
      fn('Post'),
      fn('Put'),
      fn('Patch'),
      fn('Delete'),
      fn('Options'),
      fn('Head'),
      fn('All'),
      fn('Get', 'Head'),
      fn('UseGuards', 'Get'),
      fn('Injectable'),
      fn(),
    ];

    expect(nestjsExtension.analyze(model([], functions))).toEqual({
      controllerCount: 0,
      endpointCount: 10,
    });
  });
});
