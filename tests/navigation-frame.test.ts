import { describe, expect, it } from "vitest";
import { openNavigationFrame } from "../src/features/graph_canvas/Private/preview_frames/navigation-frame";
import type { PreviewFrame } from "../src/features/graph_canvas/Private/preview_frames/frame-list";

const frameA: PreviewFrame = {
  id: 1,
  moduleId: "src/a.ts",
  moduleLabel: "a.ts",
  symbolName: null,
  modulePath: "src/a.ts",
  color: "#000",
  sourceText: "a",
  top: 100,
  left: 200,
  width: 500,
  height: 300,
  zIndex: 1,
  pinned: false,
  activeRange: { startLine: 1, endLine: 1 },
};

function incoming(moduleId: string, id: number, line = 5): Omit<PreviewFrame, "zIndex"> {
  return {
    id, moduleId, moduleLabel: moduleId, symbolName: null, modulePath: moduleId, color: "#000",
    sourceText: moduleId, top: 24, left: 24, pinned: false, activeRange: { startLine: line, endLine: line },
  };
}

describe("openNavigationFrame", () => {
  it("adds a frame when none is open", () => {
    const next = openNavigationFrame([], incoming("src/b.ts", 2));
    expect(next).toHaveLength(1);
    expect(next[0]).toMatchObject({ id: 2, moduleId: "src/b.ts", top: 24, left: 24 });
  });

  it("replaces the unpinned frame in place for another file, keeping its box", () => {
    const next = openNavigationFrame([frameA], incoming("src/b.ts", 2));
    expect(next).toHaveLength(1);
    expect(next[0]).toMatchObject({
      id: 2, moduleId: "src/b.ts", sourceText: "src/b.ts", top: 100, left: 200, width: 500, height: 300,
    });
  });

  it("only moves the range when the unpinned frame already shows the file", () => {
    const next = openNavigationFrame([frameA], incoming("src/a.ts", 2, 42));
    expect(next).toHaveLength(1);
    expect(next[0]).toMatchObject({ id: 1, activeRange: { startLine: 42, endLine: 42 } });
  });

  it("never touches a pinned frame, even for the same file", () => {
    const pinned = { ...frameA, pinned: true };
    const next = openNavigationFrame([pinned], incoming("src/a.ts", 2, 42));
    expect(next).toHaveLength(2);
    expect(next[0]).toBe(pinned);
    expect(next[1]).toMatchObject({ id: 2, zIndex: 2, activeRange: { startLine: 42, endLine: 42 } });
  });

  it("reuses the unpinned frame next to a pinned one and raises it", () => {
    const pinned = { ...frameA, pinned: true, zIndex: 3 };
    const loose = { ...frameA, id: 4, moduleId: "src/c.ts", zIndex: 2 };
    const next = openNavigationFrame([pinned, loose], incoming("src/b.ts", 5));
    expect(next).toHaveLength(2);
    expect(next[0]).toBe(pinned);
    expect(next[1]).toMatchObject({ id: 5, moduleId: "src/b.ts", zIndex: 4 });
  });

  it("does not reuse a markdown document frame", () => {
    const doc = { ...frameA, isMarkdown: true };
    const next = openNavigationFrame([doc], incoming("src/b.ts", 2));
    expect(next).toHaveLength(2);
  });
});
