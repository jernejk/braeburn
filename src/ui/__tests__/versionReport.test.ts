import { describe, it, expect } from "vitest";
import { buildFailedStepLogHintLines, buildVersionReportLines } from "../versionReport.js";
import { stripAnsi } from "../../__tests__/helpers.js";
import type { ResolvedVersion } from "../state.js";

describe("buildVersionReportLines", () => {
  it("renders version labels and values with a header and completion message", () => {
    const versions: ResolvedVersion[] = [
      { label: "Node", value: "v22.1.0" },
      { label: "Python", value: "3.12.5" },
    ];
    const lines = buildVersionReportLines(versions);
    expect(lines.map(stripAnsi)).toEqual([
      "  ─── Versions ─────────────────────────",
      "  · Node: v22.1.0",
      "  · Python: 3.12.5",
      "",
      "  ✓ All done!",
    ]);
  });

  it("renders the completion message even with no versions", () => {
    const lines = buildVersionReportLines([]);
    expect(lines.map(stripAnsi)).toEqual([
      "  ─── Versions ─────────────────────────",
      "",
      "  ✓ All done!",
    ]);
  });

  it("renders 'not installed' values verbatim", () => {
    const versions: ResolvedVersion[] = [
      { label: "Zsh", value: "not installed" },
    ];
    const lines = buildVersionReportLines(versions);
    expect(lines.map(stripAnsi)).toEqual([
      "  ─── Versions ─────────────────────────",
      "  · Zsh: not installed",
      "",
      "  ✓ All done!",
    ]);
  });

  it("shows failure count when steps failed (singular)", () => {
    const lines = buildVersionReportLines([], 1);
    expect(lines.map(stripAnsi)).toEqual([
      "  ─── Versions ─────────────────────────",
      "",
      "  ! Done (1 step failed)",
    ]);
  });

  it("shows failure count when steps failed (plural)", () => {
    const lines = buildVersionReportLines([], 3);
    expect(lines.map(stripAnsi)).toEqual([
      "  ─── Versions ─────────────────────────",
      "",
      "  ! Done (3 steps failed)",
    ]);
  });

  it("shows All done when failedStepCount is zero", () => {
    const lines = buildVersionReportLines([], 0);
    expect(lines.map(stripAnsi)).toContain("  ✓ All done!");
  });
});

describe("buildFailedStepLogHintLines", () => {
  it("renders a one-line log hint for each failed step id", () => {
    const lines = buildFailedStepLogHintLines(["nvm", "pip"]);
    expect(lines.map(stripAnsi)).toEqual([
      "  ✗ Step nvm failed. Please run braeburn log --nvm to see what happened.",
      "  ✗ Step pip failed. Please run braeburn log --pip to see what happened.",
    ]);
  });

  it("returns an empty list when no steps failed", () => {
    const lines = buildFailedStepLogHintLines([]);
    expect(lines).toEqual([]);
  });
});
