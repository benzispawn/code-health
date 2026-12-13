import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { DEFAULT_CONFIG } from '../../src/config/default-config';
import { readGitChurn } from '../../src/core/git/churn-reader';
import { readHeadCommit, sinceArgument } from '../../src/core/git/head-commit';
import { buildReportV1 } from '../../src/core/reporting/report-v1/build-report-v1';
import { scanProject } from '../../src/core/scanner/project-scanner';

const COMMIT_DATE = '2026-01-01T12:00:00Z';
const tempRoots: string[] = [];

function git(cwd: string, args: string[], date?: string): void {
  execFileSync('git', args, {
    cwd,
    stdio: 'ignore',
    env: {
      ...process.env,
      GIT_AUTHOR_NAME: 'test',
      GIT_AUTHOR_EMAIL: 'test@example.com',
      GIT_COMMITTER_NAME: 'test',
      GIT_COMMITTER_EMAIL: 'test@example.com',
      ...(date ? { GIT_AUTHOR_DATE: date, GIT_COMMITTER_DATE: date } : {}),
    },
  });
}

function createRepo(): string {
  const cwd = fs.mkdtempSync(path.join(os.tmpdir(), 'code-health-git-'));
  tempRoots.push(cwd);
  fs.cpSync(
    path.resolve(process.cwd(), 'tests/fixtures/projects/mvp-metrics'),
    cwd,
    { recursive: true },
  );
  git(cwd, ['init', '-q']);
  git(cwd, ['add', '-A']);
  git(cwd, ['commit', '-q', '-m', 'fixture'], COMMIT_DATE);
  return cwd;
}

describe('git history anchoring', () => {
  afterEach(() => {
    for (const root of tempRoots.splice(0)) {
      fs.rmSync(root, { recursive: true, force: true });
    }
  });

  it('reads the HEAD sha and committer date', () => {
    const cwd = createRepo();
    const head = readHeadCommit(cwd);

    expect(head?.sha).toMatch(/^[0-9a-f]{40}$/);
    expect(head?.epochSeconds).toBe(Date.parse(COMMIT_DATE) / 1000);
  });

  it('returns no head commit outside a git repository', () => {
    const cwd = fs.mkdtempSync(path.join(os.tmpdir(), 'code-health-nogit-'));
    tempRoots.push(cwd);

    expect(readHeadCommit(cwd)).toBeUndefined();
  });

  it('builds the since argument from the anchor, not the clock', () => {
    expect(sinceArgument(90)).toBe('--since=90 days ago');
    expect(sinceArgument(90, Date.parse('2026-04-01T00:00:00Z') / 1000)).toBe(
      '--since=2026-01-01T00:00:00.000Z',
    );
  });

  it('counts commits relative to the anchor date even when they are old', () => {
    const cwd = createRepo();
    const head = readHeadCommit(cwd);
    const wallClock = readGitChurn(cwd);
    const anchored = readGitChurn(cwd, 90, head?.epochSeconds);

    expect(wallClock.size).toBe(0);
    expect(anchored.size).toBeGreaterThan(0);
  });

  it('keeps wall-clock behavior unless anchoring is requested', () => {
    const cwd = createRepo();
    const plain = scanProject({ cwd, config: DEFAULT_CONFIG });
    const anchored = scanProject({
      cwd,
      config: DEFAULT_CONFIG,
      anchorToCommit: true,
    });

    expect(plain.files.every((file) => file.metrics.churn === 0)).toBe(true);
    expect(anchored.files.some((file) => (file.metrics.churn ?? 0) > 0)).toBe(
      true,
    );
  });

  it('scans without a commit when anchoring outside a git repository', () => {
    const cwd = fs.mkdtempSync(path.join(os.tmpdir(), 'code-health-nogit-'));
    tempRoots.push(cwd);
    fs.mkdirSync(path.join(cwd, 'src'));
    fs.writeFileSync(path.join(cwd, 'src/a.ts'), 'export const a = 1;\n');

    const report = scanProject({
      cwd,
      config: DEFAULT_CONFIG,
      anchorToCommit: true,
    });

    expect(report.scan.commit).toBeUndefined();
    expect(report.files.map((file) => file.path)).toEqual(['src/a.ts']);
  });

  it('reports each file the number of commits that touched it', () => {
    const cwd = fs.mkdtempSync(path.join(os.tmpdir(), 'code-health-git-'));
    tempRoots.push(cwd);
    fs.mkdirSync(path.join(cwd, 'src'));
    git(cwd, ['init', '-q']);
    const commit = (name: string, value: number): void => {
      fs.writeFileSync(
        path.join(cwd, 'src', name),
        `export const value = ${value};\n`,
      );
      git(cwd, ['add', '-A']);
      git(cwd, ['commit', '-q', '-m', `${name} ${value}`], COMMIT_DATE);
    };
    commit('often.ts', 1);
    commit('often.ts', 2);
    commit('often.ts', 3);
    commit('once.ts', 1);

    const report = scanProject({
      cwd,
      config: DEFAULT_CONFIG,
      anchorToCommit: true,
    });

    expect(
      Object.fromEntries(
        report.files.map((file) => [file.path, file.metrics.churn]),
      ),
    ).toEqual({ 'src/often.ts': 3, 'src/once.ts': 1 });
  });

  it('records the commit and measures churn in the v1 report', () => {
    const cwd = createRepo();
    const report = buildReportV1(
      scanProject({ cwd, config: DEFAULT_CONFIG, anchorToCommit: true }),
    );
    const churn = report.metrics.filter(
      (item) => item.metricId === 'history.churn',
    );

    expect(report.subject.commit).toBe(readHeadCommit(cwd)?.sha);
    expect(churn.every((item) => item.result.status === 'measured')).toBe(true);
  });
});
