/// <reference types="@testing-library/jest-dom" />
import { render } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { lineDiffsFromUnified } from "../src/domain/diff";
import { DiffCodeLines } from "../src/features/graph_canvas/Private/highlight/DiffCodeLines";
import { removedRowMatchKey } from "../src/features/graph_canvas/Private/highlight/match-highlight";
import {
  activeCodeMatch,
  codeMatchesByLine,
  findFrameMatches,
} from "../src/features/graph_canvas/Private/preview_frames/frame-search";

// Removed rows used to be unsearchable: find only read the live source, so a line the
// diff deleted (or moved to another file) could be on screen yet report "No results".
const DIFF = [
  "--- a/src/a.cpp",
  "+++ b/src/a.cpp",
  "@@ -10,3 +10,3 @@",
  " void Cancel()",
  "-  It.RemoveCurrent();",
  "+  Component->Cancel(); // RemoveCurrent",
  " }",
].join("\n");
const SOURCE = "line 1\n".repeat(9) + "void Cancel()\n  Component->Cancel(); // RemoveCurrent\n}";
const fileDiff = lineDiffsFromUnified(DIFF).get("src/a.cpp")!;

describe("find-in-preview over removed rows", () => {
  it("matches removed rows in display order, keyed apart from after-file lines", () => {
    const matches = findFrameMatches({ sourceText: SOURCE, fileDiff, query: "removecurrent" });

    expect(matches).toEqual([
      { region: "code", line: removedRowMatchKey(11), startCol: 5, endCol: 18 },
      { region: "code", line: 11, startCol: 26, endCol: 39 },
    ]);
    expect(activeCodeMatch(matches, /*activeIndex=*/ 0)).toEqual({ line: -11, startCol: 5 });
  });

  it("skips removed rows in the after-only view", () => {
    const matches = findFrameMatches({ sourceText: SOURCE, fileDiff, viewMode: "after", query: "removecurrent" });

    expect(matches.map((m) => m.line)).toEqual([11]);
  });

  it("highlights the active match inside the removed row", () => {
    const matches = findFrameMatches({ sourceText: SOURCE, fileDiff, query: "removecurrent" });
    const { container } = render(
      <DiffCodeLines
        source={SOURCE} path="src/a.cpp" fileDiff={fileDiff}
        matchesByLine={codeMatchesByLine(matches)} activeMatch={activeCodeMatch(matches, /*activeIndex=*/ 0)}
      />,
    );

    const active = container.querySelectorAll(".hl-match--active");
    expect(active).toHaveLength(1);
    expect(active[0]!.textContent).toBe("RemoveCurrent");
    expect(active[0]!.closest("[class*='--remove']")).not.toBeNull();
    expect(container.querySelectorAll(".hl-match")).toHaveLength(2);
  });
});
