/**
 * Language-neutral facts about one source file. Adapters produce this model;
 * it holds no metric values and nothing specific to a parser.
 */
import type { ImportAnalysis } from '../shared/types/project-health';
import type { HalsteadCounts, UnitModel } from './control-flow';

export interface FunctionModel {
  name: string;
  lineStart: number;
  lineEnd: number;
  decorators: string[];
  parameterCount: number;
  /** Source text of the function, as the complexity metrics read it. */
  source: string;
}

export interface ClassModel {
  name: string;
  decorators: string[];
  lineStart: number;
  lineEnd: number;
  methods: string[];
  instanceFields: string[];
  /** Instance fields used, one entry per constructor and method. */
  methodFieldUsage: string[][];
}

export type ImportModel = ImportAnalysis;

export interface FileModel {
  /** Repository-relative POSIX path. */
  path: string;
  /** Source language, for example `typescript`; set by the adapter. */
  language: string;
  functions: FunctionModel[];
  classes: ClassModel[];
  imports: ImportModel[];
  /** Non-blank lines. */
  loc: number;
  physicalLoc: number;
  logicalLoc: number;
  commentLines: number;
  publicExportCount: number;
  /** Outermost function-like bodies, with their control flow. */
  units: UnitModel[];
  /** Operator and operand counts over the whole file. */
  halstead: HalsteadCounts;
  /** Lines that are neither blank nor only comment. */
  codeLines: number;
  /** Set when the file has syntax errors. */
  parseError?: true;
}

export interface SourceSetInput {
  cwd: string;
  /** Absolute paths of every file in scope; imports resolve among these. */
  files: string[];
}

export interface ParsedSources {
  /** `filePath` is one of the loaded absolute paths. */
  parse(filePath: string): FileModel;
}

export interface LanguageAdapter<
  Sources extends ParsedSources = ParsedSources,
> {
  id: string;
  version: string;
  extensions: readonly string[];
  /** Loads the files together, so that imports can be resolved across them. */
  load(input: SourceSetInput): Sources | Promise<Sources>;
}
