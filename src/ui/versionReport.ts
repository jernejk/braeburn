import chalk from "chalk";
import type { ResolvedVersion } from "./state.js";

export function buildVersionReportLines(
  versions: ResolvedVersion[],
  failedStepCount: number = 0,
): string[] {
  const completionLine = failedStepCount > 0
    ? `  ${chalk.yellow.bold("!")} ${chalk.bold(`Done (${failedStepCount} ${failedStepCount === 1 ? "step" : "steps"} failed)`)}`
    : `  ${chalk.green.bold("✓")} ${chalk.bold("All done!")}`;

  return [
    chalk.dim("  ─── Versions ─────────────────────────"),
    ...versions.map(({ label, value }) =>
      `  ${chalk.dim("·")} ${chalk.bold(label + ":")} ${chalk.dim(value)}`
    ),
    "",
    completionLine,
  ];
}

export function buildFailedStepLogHintLines(failedStepIds: string[]): string[] {
  return failedStepIds.map((stepId) =>
    `  ${chalk.red.bold("✗")} ${chalk.bold(`Step ${stepId} failed.`)} ${chalk.dim(`Please run braeburn log --${stepId} to see what happened.`)}`
  );
}
