# Reopen a Saved Review

## Trigger

**View ▾ → Visualize diff… → Saved reviews** tab → **Open** on a row, or **Open file…** (any `*.codechart-review.json`). Saving needs no trigger: see autosave in [saved-reviews](../architecture/saved-reviews.md).

## Sequence

1. Tab mounts → `SavedReviewLibrary.refresh()` → awaits queued autosaves → `list_saved_reviews(root)` (`.codechart/reviews/`).
2. **Open** → `open(path)` → `read_saved_review` (validated) → `restoreReview`:
   1. `diffId = diffIdForSource(source)`.
   2. `ReviewStackClient.saveStack(root, {...stack, diffId})`, `DiffReviewClient.saveDiffReview(root, diffId, reviewedPaths)`.
   3. `clearDiffOverlay()`, then `applyDiffFromCommits(base, head)` or `applyDiffFromPaste(diffText)`; a `getDiffError()` becomes the panel error.
3. Overlay install loads the checkmarks; App's `syncReviewStackWithActiveDiff` effect → `activateDiff` loads the seeded stack → drawer opens. Modal closes.
4. Autosave rewrites the project copy (new `savedAt`).
5. **Export…** → read → native save dialog → `write_saved_review(target)`. **Delete** (two clicks) → `delete_saved_review` → refresh.

## Files to inspect

`src/state/saved-reviews/Private/{saved-review-library,restore-review,snapshot}.ts`, `src/features/diff_visualizer/Private/SavedReviewsPanel.tsx`, `src-tauri/src/saved_reviews/mod.rs`.

## Common failure modes

- **Commits review fails to open** — a ref no longer exists in the repo (rebased/force-pushed); the git error shows in the tab.
- **Stack missing after open** — something applied the diff before seeding, or the seeded `diffId` differs from the applied one (check `diffIdForSource` vs `pasteDiffId`/`commitDiffId`).
- **File not listed** — malformed or wrong version; listing skips it silently, opening it via **Open file…** shows the error.
