import { checkCommandExists } from "./runtime.js";
import type { Step, StepRunContext } from "./types.js";

const LIST_GLOBAL_TOOLS_COMMAND =
  "dotnet tool list --global | tail -n +3 | awk '{print $1}'";

export function parseToolIds(listOutput: string): string[] {
  return listOutput
    .split("\n")
    .map((line) => line.trim())
    .filter((line) => line.length > 0);
}

const dotnetStep: Step = {
  id: "dotnet",
  name: ".NET",
  categoryId: "cli-tools",
  description: "Update all globally installed .NET tools",

  async checkIsAvailable(): Promise<boolean> {
    return checkCommandExists("dotnet");
  },

  async run(context: StepRunContext): Promise<void> {
    const listOutput = await context.captureOutput({
      shellCommand: LIST_GLOBAL_TOOLS_COMMAND,
    });

    const toolIds = parseToolIds(listOutput);

    if (toolIds.length === 0) {
      context.onOutputLine({
        text: "No globally installed .NET tools found.",
        source: "stdout",
      });
      return;
    }

    let failedToolCount = 0;

    for (const toolId of toolIds) {
      try {
        await context.runStep(`dotnet tool update --global ${toolId}`);
      } catch {
        failedToolCount += 1;
        context.onOutputLine({
          text: `[braeburn] Skipping ${toolId} — update failed (tool may no longer be available on NuGet).`,
          source: "stderr",
        });
      }
    }

    if (failedToolCount > 0 && failedToolCount < toolIds.length) {
      context.onOutputLine({
        text: `[braeburn] ${toolIds.length - failedToolCount}/${toolIds.length} tools updated successfully (${failedToolCount} skipped).`,
        source: "stdout",
      });
    }

    if (failedToolCount === toolIds.length) {
      throw new Error(
        `All ${toolIds.length} .NET tool updates failed.`,
      );
    }
  },
};

export default dotnetStep;
