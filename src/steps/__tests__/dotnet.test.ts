import { describe, it, expect, vi } from "vitest";
import type { StepRunContext } from "../index.js";
import type { CommandOutputLine } from "../../runner.js";
import dotnetStep from "../dotnet.js";
import { parseToolIds } from "../dotnet.js";

const { checkCommandExistsMock } = vi.hoisted(() => ({
  checkCommandExistsMock: vi.fn(),
}));

vi.mock("../runtime.js", () => ({
  checkCommandExists: checkCommandExistsMock,
}));

function createMockContext(overrides: Partial<{
  runStepCommands: string[];
  runStepFailures: Set<string>;
  captureOutputResult: string;
  outputLines: CommandOutputLine[];
  logLines: string[];
}> = {}): StepRunContext {
  const runStepCommands = overrides.runStepCommands ?? [];
  const runStepFailures = overrides.runStepFailures ?? new Set<string>();
  const outputLines = overrides.outputLines ?? [];
  const logLines = overrides.logLines ?? [];

  return {
    onOutputLine: (line) => { outputLines.push(line); },
    logWriter: async (line) => { logLines.push(line); },
    runStep: vi.fn(async (shellCommand: string) => {
      runStepCommands.push(shellCommand);
      for (const failurePattern of runStepFailures) {
        if (shellCommand.includes(failurePattern)) {
          throw new Error(`Command failed: ${shellCommand}`);
        }
      }
    }),
    runStepAndCaptureOutput: vi.fn(async () => ""),
    captureOutput: vi.fn(async () => overrides.captureOutputResult ?? ""),
  };
}

describe("parseToolIds", () => {
  it("parses tool ids from dotnet tool list output", () => {
    expect(parseToolIds("dotnet-ef\ndotnet-counters\n")).toEqual([
      "dotnet-ef",
      "dotnet-counters",
    ]);
  });

  it("trims whitespace and ignores blank lines", () => {
    expect(parseToolIds("  dotnet-ef  \n\n  dotnet-counters\n")).toEqual([
      "dotnet-ef",
      "dotnet-counters",
    ]);
  });

  it("returns an empty array for empty input", () => {
    expect(parseToolIds("")).toEqual([]);
    expect(parseToolIds("  \n  ")).toEqual([]);
  });
});

describe("dotnetStep", () => {
  it("has the correct id and name", () => {
    expect(dotnetStep.id).toBe("dotnet");
    expect(dotnetStep.name).toBe(".NET");
  });

  it("checks availability using the dotnet command", async () => {
    checkCommandExistsMock.mockResolvedValueOnce(true);
    await expect(dotnetStep.checkIsAvailable()).resolves.toBe(true);
    expect(checkCommandExistsMock).toHaveBeenCalledWith("dotnet");
  });

  it("updates each tool individually", async () => {
    const runStepCommands: string[] = [];
    const context = createMockContext({
      runStepCommands,
      captureOutputResult: "dotnet-ef\ndotnet-counters",
    });

    await dotnetStep.run(context);

    expect(runStepCommands).toEqual([
      "dotnet tool update --global dotnet-ef",
      "dotnet tool update --global dotnet-counters",
    ]);
  });

  it("reports no tools found when list is empty", async () => {
    const outputLines: CommandOutputLine[] = [];
    const context = createMockContext({
      captureOutputResult: "",
      outputLines,
    });

    await dotnetStep.run(context);

    expect(outputLines).toContainEqual({
      text: "No globally installed .NET tools found.",
      source: "stdout",
    });
  });

  it("skips a failing tool and continues updating the rest", async () => {
    const runStepCommands: string[] = [];
    const outputLines: CommandOutputLine[] = [];
    const context = createMockContext({
      runStepCommands,
      captureOutputResult: "dotnet-ef\nmcpsleep.tool\ndotnet-counters",
      runStepFailures: new Set(["mcpsleep.tool"]),
      outputLines,
    });

    await dotnetStep.run(context);

    expect(runStepCommands).toEqual([
      "dotnet tool update --global dotnet-ef",
      "dotnet tool update --global mcpsleep.tool",
      "dotnet tool update --global dotnet-counters",
    ]);
    expect(outputLines).toContainEqual(
      expect.objectContaining({
        text: expect.stringContaining("Skipping mcpsleep.tool"),
        source: "stderr",
      }),
    );
    expect(outputLines).toContainEqual(
      expect.objectContaining({
        text: expect.stringContaining("2/3 tools updated successfully (1 skipped)"),
      }),
    );
  });

  it("throws when all tools fail", async () => {
    const context = createMockContext({
      captureOutputResult: "broken-tool-a\nbroken-tool-b",
      runStepFailures: new Set(["broken-tool-a", "broken-tool-b"]),
    });

    await expect(dotnetStep.run(context)).rejects.toThrow(
      "All 2 .NET tool updates failed.",
    );
  });

  it("succeeds without summary when all tools update successfully", async () => {
    const outputLines: CommandOutputLine[] = [];
    const context = createMockContext({
      captureOutputResult: "dotnet-ef\ndotnet-counters",
      outputLines,
    });

    await dotnetStep.run(context);

    const summaryLines = outputLines.filter((line) =>
      line.text.includes("tools updated successfully"),
    );
    expect(summaryLines).toHaveLength(0);
  });
});
