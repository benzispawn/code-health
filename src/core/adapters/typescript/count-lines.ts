export function countLoc(source: string): number {
  return source.split(/\r?\n/).filter((line) => line.trim().length > 0).length;
}

export function countPhysicalLoc(source: string): number {
  if (!source) {
    return 0;
  }
  return source.split(/\r?\n/).length;
}

export function countCommentLines(source: string): number {
  const lines = source.split(/\r?\n/);
  let count = 0;
  let inBlockComment = false;

  for (const line of lines) {
    const trimmed = line.trim();
    if (inBlockComment) {
      count += 1;
      if (trimmed.includes('*/')) {
        inBlockComment = false;
      }
      continue;
    }

    if (trimmed.startsWith('//')) {
      count += 1;
      continue;
    }

    const blockStart = trimmed.indexOf('/*');
    if (blockStart !== -1) {
      count += 1;
      if (!trimmed.slice(blockStart + 2).includes('*/')) {
        inBlockComment = true;
      }
    }
  }

  return count;
}
