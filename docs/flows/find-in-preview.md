# Flow: Find in a preview frame

## Trigger

Ctrl/Cmd+F while a preview frame is focused (or, failing that, hovered), or the `⌕` toggle in the frame header's right-side action cluster (grouped with ✕; its tooltip advertises the shortcut, and clicking it while the bar is open closes the bar). A frame opened while project search has a query auto-opens pre-filled with it (`PreviewFrame.initialFindQuery`, read from `CanvasUiState.getFindQuery` at open time; the frame input is not focused).

## Entry point

`use-frame-search.ts` (window keydown listener per mounted frame) / the header button in `SymbolSourceWidget.tsx`.

## Step-by-step sequence

1. `useOpenShortcut` sees ctrl/meta+F (no shift/alt). Target frame = `document.activeElement?.closest(".symbol-widget")`, else `document.querySelector(".symbol-widget:hover")`. If the target is this frame → `preventDefault()`, open the bar, focus+select the input. If no frame claims it, the event falls through to the browser (project search keeps Ctrl+**Shift**+F).
2. Typing updates component-local `query` (the input echoes it at once). `findFrameMatches` (`frame-search.ts`, pure — no debounce/IPC) runs on `useDeferredValue(query)`, so highlighting renders at low priority and a newer keystroke abandons it. It collects case-insensitive non-overlapping matches: description first (document frames only), then code in line/col order. Active index resets to 0.
3. `useFrameMatchProps` builds memoized body props: `codeMatchesByLine` (per-line ranges, none active, depends on matches only) + `activeCodeMatch` (`{line, startCol}`) + `descriptionRanges` (active flagged). `DiffRowItem` hands each **memoized** `DiffCodeLine` only its own row's ranges and `activeMatchCol` (`flagActiveRange`), so typing re-renders only rows whose matches changed and stepping re-renders only two rows. `DiffCodeLines` and `L2Description` render `hl-match` / `hl-match--active` spans **nested inside** token spans (`segmentTokenText`, `Private/match-highlight.ts`).
4. Enter / Shift+Enter / ↑↓ buttons call `navigate(delta)` → shared `Private/match-stepper.ts` `stepIndex` (wrap-around).
5. An effect centers `activeMatchRef` via `centerElementInBody` (`center-in-body.ts`, body-`scrollTop` only — never `scrollIntoView`).
6. Escape in the input closes the bar (refocuses the frame). Escape on the frame root escalates: copy menu first (if open), then the find bar, then the frame.

## Reads

Frame's `sourceText`, its `fileDiff` + current view mode, and (document frames) `frame.description`. Nothing from stores.

## Writes

None outside the widget: `barOpen`/`query`/`activeIndex` are local state in `useFrameSearch`. `usePreviewFrames`, `GraphSessionStore`, and the frame list are untouched.

## Side effects

`preventDefault` on the claimed Ctrl+F; frame-body `scrollTop` writes; focus moves (always `focus({ preventScroll: true })`).

## Files to inspect

| File | Why |
|------|-----|
| `preview_frames/use-frame-search.ts` | State, Ctrl+F targeting, centering effect |
| `preview_frames/frame-search.ts` | Pure matching + grouping + counter |
| `preview_frames/FrameFindBar.tsx` | Bar UI; consumed keys stop propagation |
| `preview_frames/FrameBody.tsx` | Threads match props into code/document content |
| `Private/match-highlight.ts` | `segmentTokenText` token splitting |
| `Private/DiffCodeLines.tsx` | Nested `hl-match` span rendering |
| `Private/L2Content.tsx` | Description highlighting |
| `preview_frames/center-in-body.ts` | Centering without window scroll |

## Common failure modes

- Slow typing on long files: some document-wide value (a fresh Map/object/closure) reached `DiffCodeLine`, defeating its `memo` so every row re-tokenizes per keystroke. Guarded by `tests/diff-code-lines-rerender.test.tsx`.
- Hover targeting needs a real pointer (`:hover`); in jsdom only the focused path works.
- Matches are computed over the frame's display rows (`buildModuleDiffDisplay` + view mode), so `remove` / `move-remove` rows are searchable (skipped in After-only). They are keyed by `removedRowMatchKey(oldLine)` (negative) because old-file numbers collide with after-file keys; a removed-row highlight missing means `DiffRowItem`'s before-row branch lost the lookup. Split-view left **context** copies never highlight — their right-side twin does.
- Sibling-splitting the token spans (instead of nesting) breaks `hl-clickable` navigation, which reads the token span's `textContent`. A match inside a `[[wiki-link]]` nests one level deeper (`hl-wiki-link` > `hl-match`) for the same reason.
- A frame showing **rendered markdown** has no find bar at all (`useFrameSearch({ enabled: false })`, `⌕` hidden): match ranges cannot be applied to `dangerouslySetInnerHTML` output. The header `</>` toggle switches to raw source, where find behaves normally.
