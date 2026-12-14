# Cross-file line references need a coordinate the target view shows

A moved-code tooltip said `Moved from RexGameMode.cpp:1262` while the file on disk had 1228 lines. The number was correct — it was the **old-file** line of the removed row — but the unified preview numbers only after-file lines and deliberately leaves remove rows unnumbered, and find-in-preview then skipped remove rows (it now searches display rows, keying removed ones by `removedRowMatchKey`). So the reference pointed at a coordinate the user had no way to reach.

**Rule:** when one row points at a row in another file, name the coordinate that file's default view displays. For removed rows that is the after-file line they render above (`removeBeforeLine` key → `MovedLocation.anchorLine`); keep the old line only as a secondary label.

**Coordinate traps to remember:**
- `removedLineDetails[i]` pairs with the i-th row walking `removeBeforeLine` in insertion order; there is no other link between an old line and its after-file anchor.
- Paste mode re-keys `removeBeforeLine` in `anchorPasteDiff` and then reruns `detectMovedLines`, so anchors must be derived inside detection, never carried over from the header-coordinate parse.
