import { describe, expect, it } from 'vitest';
import { matchesPattern } from '../../src/shared/fs/glob';

describe('matchesPattern', () => {
  it('matches nested include and exclude globs', () => {
    expect(
      matchesPattern('src/billing/billing.controller.ts', 'src/**/*.ts'),
    ).toBe(true);
    expect(
      matchesPattern('src/billing/billing.controller.spec.ts', '**/*.spec.ts'),
    ).toBe(true);
    expect(
      matchesPattern(
        'src/billing/repositories/plan.repository.ts',
        '*/repositories/*.ts',
      ),
    ).toBe(true);
  });
});

describe('matchesPattern edge cases', () => {
  it('treats ? as exactly one character', () => {
    expect(matchesPattern('src/a1.ts', 'src/a?.ts')).toBe(true);
    expect(matchesPattern('src/a12.ts', 'src/a?.ts')).toBe(false);
    expect(matchesPattern('src/a.ts', 'src/a?.ts')).toBe(false);
  });

  it('anchors the whole path, not a substring', () => {
    expect(matchesPattern('src/a.ts', 'src/a.ts')).toBe(true);
    expect(matchesPattern('src/a.ts.map', 'src/a.ts')).toBe(false);
    expect(matchesPattern('lib/src/a.ts', 'src/a.ts')).toBe(false);
  });

  it('does not let * cross a directory separator', () => {
    expect(matchesPattern('src/a/b.ts', 'src/*.ts')).toBe(false);
    expect(matchesPattern('src/b.ts', 'src/*.ts')).toBe(true);
  });

  it('matches directory prefixes with /** and zero directories with /**/', () => {
    expect(matchesPattern('src/domain/a/b.ts', 'src/domain/**')).toBe(true);
    expect(matchesPattern('src/other/a.ts', 'src/domain/**')).toBe(false);
    expect(matchesPattern('src/a.ts', 'src/**/a.ts')).toBe(true);
  });

  it('treats regular expression characters in a pattern literally', () => {
    expect(matchesPattern('src/a.b.ts', 'src/a.b.ts')).toBe(true);
    expect(matchesPattern('src/axb.ts', 'src/a.b.ts')).toBe(false);
    expect(matchesPattern('src/a(1).ts', 'src/a(1).ts')).toBe(true);
  });
});
