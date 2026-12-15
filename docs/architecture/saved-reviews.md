# Saved Reviews

A **Saved Review** is a standalone `*.codechart-review.json` file holding everything needed to reopen a Review Stack later: the diff source, the `ReviewStackRecord` (cohorts, findings, agent Diff Notes) and the Diff Review checkmarks. It complements `.codechart/review-stacks.json` (keyed by `diffId`, which only comes back if the exact same diff is re-applied by hand, and never for pasted diffs whose text is not stored).

## File (v1)

```
{ version: 1, savedAt: ISO, source, stack: ReviewStackRecord, reviewedPaths: string[] }
source = { kind: "commits", baseRef, headRef }   // replayed via git: symbol (L1.5) colors return
       | { kind: "patch", diffText }             // frozen: pasted diffs AND working-tree diffs
```

Working-tree diffs are frozen as their `git diff` text (`buildWorkingTreeDiffOverlay` returns `unifiedDiff`), so a saved local review never drifts with later edits; it reopens as a paste diff (`paste:<hash>` id, line/module level only).

## Responsibilities

| Piece | Location | Role |
|---|---|---|
| Backend | `src-tauri/src/saved_reviews` (+ `tauri_api/saved_review_api.rs`) | list (`.codechart/reviews/`, newest first, malformed files skipped), read, `save_project_review(root, key)`, export write (atomic), delete. Only absolute `*.codechart-review.json` paths; reuses `review_stacks::validate_stack` / `validate_relative_path` |
| IPC | `src/ipc/saved-review-client` | Commands + native open/save dialogs; in-memory client (exposes `files`) outside Tauri |
| Source tracking | `GraphSessionStore.getDiffSource()` | Set by every `applyDiffFrom*` in `installDiff`, cleared with the overlay / on project load |
| Identity | `graph-session` `diffIdForSource` | The diff id a source gets once re-applied (commits → `commits:a..b`, patch → `paste:<hash>`). File key = that id made filename-safe |
| Library | `src/state/saved-reviews` `SavedReviewLibrary` | Autosave, list, open, open-from-disk, export, delete; `useSavedReviews` adapter |
| Composition | `src/app/Private/use-saved-review-library.ts` | Shares App's `ReviewStackClient` and `DiffReviewClient` instances; runs `start()` for the app's lifetime |
| UI | `features/diff_visualizer` `SavedReviewsPanel` | **Saved reviews** tab of the Visualize diff modal (Open / Export… / two-click Delete / Open file…) |

## Rules

- **Autosave, no button:** on `diff-changed` and every `ReviewStackStore` change, if a stack exists for the *active* diff (`reviewStack.getDiffId() === session.getActiveDiffId()`), write `.codechart/reviews/<key>.codechart-review.json`. Skipped when root/source/stack/reviewed-set identities are unchanged (all are replaced immutably). Writes are serialized; failures surface as `getError()`. A diff with no stack is never saved.
- **Reopen seeds stores first:** `restoreReview` saves the stack (re-keyed to `diffIdForSource`) and the checkmarks through the normal per-diff clients **before** applying the diff, so the usual activation path (App effect → `ReviewStackStore.activateDiff`, `DiffReviewTracker.activate`) loads them. Never set the stack after applying: it would race the drawer's own load.
- Opening a file from elsewhere also produces a project copy (the next autosave).
- Settings **Clear review info** does not delete Saved Review files: they are user documents/exports.
- Review Notes are not included (keyed by file range, not by diff; already project-persistent).

## Flow

See [reopen-saved-review](../flows/reopen-saved-review.md).
