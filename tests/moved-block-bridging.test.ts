import { describe, expect, it } from "vitest";
import { lineDiffsFromUnified } from "../src/domain/diff";

// Regression (event-queue refactor): a function moved to a new file showed as many small
// yellow chunks. Blank lines never matched, and `{` / `}` / blank lines that git kept as
// context in the old file (they lined up with the new forwarder) broke the block apart.
const BODY = [
  "  FQueuedEvent NewEvent;",
  "  NewEvent.EventClass = EventClass;",
  "",
  "  int i = 0;",
  "  for (; i < EventQueue.Num(); ++i)",
  "  {",
  "    if (NewEvent.EventTime < EventQueue[i].EventTime)",
  "    {",
  "      break;",
  "    }",
  "  }",
  "",
  "  EventQueue.Insert(NewEvent, i);",
];
const DIFF = [
  "--- a/src/game-mode.cpp",
  "+++ b/src/game-mode.cpp",
  "@@ -100,15 +100,4 @@",
  " bool AGameMode::Queue()",
  "-  FQueuedEvent NewEvent;",
  "-  NewEvent.EventClass = EventClass;",
  "-",
  "-  int i = 0;",
  "-  for (; i < EventQueue.Num(); ++i)",
  " {", // git aligned this `{` with the forwarder's body
  "-    if (NewEvent.EventTime < EventQueue[i].EventTime)",
  "-    {",
  "-      break;",
  "-    }",
  "-  }",
  "-",
  "-  EventQueue.Insert(NewEvent, i);",
  "+  return Component->Queue();",
  " }",
  "--- /dev/null",
  "+++ b/src/queue.cpp",
  `@@ -0,0 +1,${BODY.length + 2} @@`,
  "+bool UQueue::Queue()",
  "+{",
  ...BODY.map((line) => `+${line}`),
].join("\n");

describe("moved block bridging", () => {
  it("marks the whole moved body as one move, blank and brace lines included", () => {
    const queue = lineDiffsFromUnified(DIFF).get("src/queue.cpp")!;
    const bodyLines = BODY.map((_, i) => i + 3);

    expect(bodyLines.filter((line) => !queue.movedAddedLines?.has(line))).toEqual([]);
  });

  it("marks removed blank lines inside the block as moved away", () => {
    const gameMode = lineDiffsFromUnified(DIFF).get("src/game-mode.cpp")!;
    const removedLines = gameMode.removedLineDetails!.map((d) => d.oldLine);

    expect(removedLines.filter((line) => !gameMode.movedRemovedLines?.has(line))).toEqual([]);
  });

  it("still leaves a lone blank line pair unmatched", () => {
    const lone = [
      "--- a/a.ts", "+++ b/a.ts", "@@ -1,2 +1,1 @@", " x", "-",
      "--- a/b.ts", "+++ b/b.ts", "@@ -1,1 +1,2 @@", " y", "+",
    ].join("\n");
    const diffs = lineDiffsFromUnified(lone);

    expect(diffs.get("b.ts")!.movedAddedLines).toBeUndefined();
  });
});
