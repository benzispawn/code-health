import { toPosixPath } from './path-utils';

export function matchesPattern(filePath: string, pattern: string): boolean {
  const normalizedFile = toPosixPath(filePath);
  const normalizedPattern = toPosixPath(pattern);

  if (normalizedPattern.includes('/**/')) {
    const directPattern = normalizedPattern.replace('/**/', '/');
    if (matchesPattern(normalizedFile, directPattern)) {
      return true;
    }
  }

  if (normalizedPattern.startsWith('*/')) {
    return globToRegExp(`**/${normalizedPattern}`).test(normalizedFile);
  }

  if (normalizedPattern.startsWith('**/')) {
    const suffixPattern = normalizedPattern.slice(3);
    return (
      matchesPattern(normalizedFile, suffixPattern) ||
      globToRegExp(normalizedPattern).test(normalizedFile)
    );
  }

  if (normalizedPattern.endsWith('/**')) {
    return normalizedFile.startsWith(normalizedPattern.slice(0, -3));
  }

  const regex = globToRegExp(normalizedPattern);
  return regex.test(normalizedFile);
}

function globToRegExp(pattern: string): RegExp {
  let source = '^';
  for (let index = 0; index < pattern.length; index += 1) {
    const char = pattern[index];
    const next = pattern[index + 1];

    if (char === '*' && next === '*') {
      source += '.*';
      index += 1;
      continue;
    }
    if (char === '*') {
      source += '[^/]*';
      continue;
    }
    if (char === '?') {
      source += '.';
      continue;
    }
    source += escapeRegExp(char);
  }
  source += '$';
  return new RegExp(source);
}

function escapeRegExp(value: string): string {
  return value.replace(/[|\\{}()[\]^$+?.]/g, '\\$&');
}
