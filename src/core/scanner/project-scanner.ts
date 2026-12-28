import type { CodeHealthConfig } from '../../shared/types/config';
import type {
  DomainAnalysis,
  ProjectHealthReport,
} from '../../shared/types/project-health';
import { typescriptAdapter } from '../adapters/typescript/typescript-adapter';
import { analyzeFileModel } from '../analysis/analyze-file-model';
import { validateArchitecture } from '../architecture/architecture-validator';
import { analyzeUnusedExports } from '../dead-code/unused-exports';
import { buildPackageDependencyGraph } from '../architecture/dependency-graph';
import { analyzeChangeCoupling } from '../git/change-coupling';
import { calculateHotspots } from '../git/hotspot-calculator';
import { calculatePackageStability } from '../metrics/coupling/package-stability.metric';
import { readLcovCoverage } from '../metrics/coverage/lcov-reader';
import { collectMetrics } from '../metrics/registry/collect-metrics';
import { defaultMetricRegistry } from '../metrics/registry/default-registry';
import {
  applyFileScores,
  calculateHealthSummary,
} from '../scoring/health-score-calculator';
import { createRefactorRecommendations } from '../scoring/refactor-priority-calculator';
import { findSourceFiles } from './file-scanner';
import { readDuplication, readGitHistory } from './signal-inputs';

export interface ScanProjectOptions {
  cwd: string;
  config: CodeHealthConfig;
  domain?: string;
  includeGit?: boolean;
  /**
   * Measure git history windows from the HEAD commit date instead of the
   * wall clock, so results do not change from one day to the next.
   */
  anchorToCommit?: boolean;
}

export function scanProject(options: ScanProjectOptions): ProjectHealthReport {
  const sourceFiles = findSourceFiles(
    options.cwd,
    options.config,
    options.domain,
  );
  const sources = typescriptAdapter.load({
    cwd: options.cwd,
    files: sourceFiles,
  });
  const scannedFiles = sourceFiles.map((filePath) =>
    analyzeFileModel(sources.parse(filePath), options.config),
  );
  const history = readGitHistory(
    options.cwd,
    options.includeGit !== false,
    options.anchorToCommit === true,
  );
  const changeCoupling = analyzeChangeCoupling(history.changeSets);
  const duplication = readDuplication(options.cwd, sourceFiles, scannedFiles);
  const collectedFiles = collectMetrics(defaultMetricRegistry(), scannedFiles, {
    config: options.config,
    churn: history.churn,
    coverage: readLcovCoverage(options.cwd),
    duplication,
  });
  const coupledFiles = collectedFiles.map((file) => ({
    ...file,
    changeCoupling: changeCoupling.byFile.get(file.path) ?? [],
  }));
  const scoredFiles = applyFileScores(coupledFiles, options.config);
  const architecture = validateArchitecture(scoredFiles, options.config);
  const packageStability = calculatePackageStability(
    buildPackageDependencyGraph(
      architecture.dependencyGraph,
      options.config.architecture.packageGroups,
    ),
  );
  const unusedExports = analyzeUnusedExports(
    sources.project,
    sourceFiles,
    options.cwd,
  );
  const hotspots = calculateHotspots(scoredFiles, architecture);
  const recommendations = createRefactorRecommendations(
    scoredFiles,
    architecture,
    packageStability,
    unusedExports,
    options.config,
  );
  const summary = {
    ...calculateHealthSummary(scoredFiles, architecture, options.config),
    duplicationPercent: duplication.projectDuplicationPercent,
  };

  return {
    scan: {
      root: options.cwd,
      commit: history.headCommit?.sha,
      generatedAt: new Date().toISOString(),
      scannedFileCount: scoredFiles.length,
      ...(options.domain && { domain: options.domain }),
    },
    project: {
      name: options.config.project.name,
      framework: options.config.project.framework,
      sourceRoot: options.config.project.sourceRoot,
      architecture: options.config.project.architecture,
      root: options.cwd,
    },
    summary,
    files: scoredFiles,
    domains: calculateDomains(scoredFiles, architecture.violations),
    architecture,
    packageStability,
    unusedExports,
    duplication: {
      percent: duplication.projectDuplicationPercent,
      groups: duplication.groups,
    },
    changeCoupling: {
      minSharedCommits: changeCoupling.minSharedCommits,
      maxFilesPerCommit: changeCoupling.maxFilesPerCommit,
      pairs: changeCoupling.pairs,
    },
    hotspots,
    recommendations,
    generatedAt: new Date().toISOString(),
    config: options.config,
  };
}

function calculateDomains(
  files: ProjectHealthReport['files'],
  violations: ProjectHealthReport['architecture']['violations'],
): DomainAnalysis[] {
  const domainNames = [
    ...new Set(
      files
        .map((file) => file.domain)
        .filter((domain): domain is string => Boolean(domain)),
    ),
  ];

  return domainNames.sort().map((name) => {
    const domainFiles = files.filter((file) => file.domain === name);
    return {
      name,
      fileCount: domainFiles.length,
      averageScore: Math.round(
        domainFiles.reduce((total, file) => total + file.score, 0) /
          domainFiles.length,
      ),
      architectureViolations: violations.filter((violation) => {
        const file = files.find(
          (candidate) => candidate.path === violation.file,
        );
        return file?.domain === name;
      }).length,
    };
  });
}
