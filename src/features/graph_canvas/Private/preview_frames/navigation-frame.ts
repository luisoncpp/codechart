// @Architecture(descriptionShort="Sidebar/MCP navigation reuses one unpinned code frame instead of stacking new ones")
import { bringToFront, type PreviewFrame } from "./frame-list";

function isReusable(frame: PreviewFrame): boolean {
  return !frame.pinned && !frame.isMarkdown;
}

function topmostReusable(frames: readonly PreviewFrame[]): PreviewFrame | undefined {
  return frames
    .filter(isReusable)
    .reduce<PreviewFrame | undefined>((top, f) => (!top || f.zIndex > top.zIndex ? f : top), undefined);
}

/**
 * Open a navigation target (Review Stack drawer, Review Notes sidebar, MCP
 * `navigate_to`). Pinned frames are never touched: the user pinned them to keep
 * them. An unpinned frame already on the same file only moves its range; else
 * the topmost unpinned code frame is replaced in place (its box kept, a new id
 * so the widget remounts with fresh scroll/find state); else a frame is added.
 */
export function openNavigationFrame(
  frames: readonly PreviewFrame[],
  frame: Omit<PreviewFrame, "zIndex">,
): readonly PreviewFrame[] {
  const sameFile = frames.find(
    (f) => isReusable(f) && f.moduleId === frame.moduleId && f.symbolName === null,
  );
  if (sameFile) {
    const updated = { ...sameFile, sourceText: frame.sourceText, activeRange: frame.activeRange };
    return bringToFront(frames.map((f) => (f.id === sameFile.id ? updated : f)), sameFile.id);
  }
  const reused = topmostReusable(frames);
  const topZ = frames.reduce((max, f) => Math.max(max, f.zIndex), 0);
  if (!reused) return [...frames, { ...frame, zIndex: topZ + 1 }];
  const { top, left, width, height, zIndex } = reused;
  const replacement: PreviewFrame = { ...frame, top, left, width, height, zIndex };
  return bringToFront(frames.map((f) => (f.id === reused.id ? replacement : f)), replacement.id);
}
