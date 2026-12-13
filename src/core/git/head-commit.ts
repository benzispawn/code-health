import { execFileSync } from 'node:child_process';

export interface HeadCommit {
  sha: string;
  /** Committer timestamp in seconds since the Unix epoch. */
  epochSeconds: number;
}

export function readHeadCommit(cwd: string): HeadCommit | undefined {
  try {
    const output = execFileSync('git', ['log', '-1', '--format=%H %ct'], {
      cwd,
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'ignore'],
    }).trim();
    const [sha, seconds] = output.split(' ');
    const epochSeconds = Number(seconds);
    return sha && Number.isFinite(epochSeconds)
      ? { sha, epochSeconds }
      : undefined;
  } catch {
    return undefined;
  }
}

/**
 * The `--since` argument for a history window of `days`. With an anchor the
 * window ends at the anchor commit's date, so the result does not depend on
 * when the analysis runs.
 */
export function sinceArgument(
  days: number,
  anchorEpochSeconds?: number,
): string {
  if (anchorEpochSeconds === undefined) {
    return `--since=${days} days ago`;
  }
  const start = new Date((anchorEpochSeconds - days * 86_400) * 1000);
  return `--since=${start.toISOString()}`;
}
