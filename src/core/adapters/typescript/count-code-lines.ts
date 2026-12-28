import type { SourceFile } from 'ts-morph';
import { tokensOf } from './tokens';

/** Lines that are neither blank nor only comment: those a token covers. */
export function countCodeLines(sourceFile: SourceFile): number {
  const text = sourceFile.getFullText().split(/\r?\n/);
  const lines = new Set<number>();
  // The compiler's lookup; ts-morph's scans the text from the start each time.
  const lineOf = (position: number) =>
    sourceFile.compilerNode.getLineAndCharacterOfPosition(position).line;
  for (const token of tokensOf(sourceFile)) {
    const first = lineOf(token.getStart());
    const last = lineOf(token.getEnd());
    for (let line = first; line <= last; line++) {
      lines.add(line);
    }
  }
  return [...lines].filter((line) => text[line]?.trim()).length;
}
