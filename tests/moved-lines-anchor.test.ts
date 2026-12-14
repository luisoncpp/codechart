import { describe, expect, it } from "vitest";
import { buildModuleDiffDisplay, lineDiffsFromUnified } from "../src/domain/diff";

// Regression: the "Moved from" tooltip named the removed row's OLD-file line (1262 in a
// 1228-line file). Unified previews show removed rows without a number, above an after-file
// line, so the tooltip must also name that after-file line to be locatable.
const DIFF = [
  "--- a/src/game-mode.cpp",
  "+++ b/src/game-mode.cpp",
  "@@ -40,6 +20,3 @@",
  " void Cancel()",
  " {",
  "-  for (auto It = Queue.CreateIterator(); It; ++It)",
  "-    It.RemoveCurrent();",
  "+  Component->Cancel();",
  " }",
  "--- a/src/queue.cpp",
  "+++ b/src/queue.cpp",
  "@@ -0,0 +1,2 @@",
  "+  for (auto It = Queue.CreateIterator(); It; ++It)",
  "+    It.RemoveCurrent();",
].join("\n");

describe("moved-line origin anchor", () => {
  it("names the after-file line the moved-out rows render above", () => {
    const diffs = lineDiffsFromUnified(DIFF);
    const queue = diffs.get("src/queue.cpp")!;

    expect(queue.movedAddedLines?.get(1)).toEqual({ path: "src/game-mode.cpp", line: 42, anchorLine: 22 });
    const rows = buildModuleDiffDisplay("  for (auto It = Queue.CreateIterator(); It; ++It)\n    It.RemoveCurrent();", queue);
    expect(rows[1]!.tooltip).toBe("Moved from src/game-mode.cpp — removed above line 22 (old line 43)");
  });

  it("puts the removed rows right above that line in the source preview", () => {
    const gameMode = lineDiffsFromUnified(DIFF).get("src/game-mode.cpp")!;
    const after = Array.from({ length: 23 }, (_, i) => `line ${i + 1}`);
    after[21] = "  Component->Cancel();";
    const rows = buildModuleDiffDisplay(after.join("\n"), gameMode);
    const removedAt = rows.findIndex((row) => row.kind === "move-remove");

    expect(rows[removedAt + 2]).toMatchObject({ kind: "add", lineNumber: 22 });
  });
});
