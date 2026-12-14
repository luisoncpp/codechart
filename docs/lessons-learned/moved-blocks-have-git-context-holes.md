# Moved blocks have holes where git kept braces as context

Moving a function body out of a file and leaving a one-line forwarder makes git align the old body's `{`, `}` and blank lines with the forwarder's. Those lines become **context** in the old file, so the removed-side sequence of a moved body has holes the added copy does not. Moved-line detection that requires an unbroken run of equal lines cut a 300-line move into ~170 chunks (event-queue refactor: 751/1250 added lines marked moved, 293 blank/brace lines left green); smaller look-alike runs from elsewhere then stole the leftover braces.

**What works** (`match-moved-run.ts`):
- Let blank lines pair (they used to end every run); a block still needs ≥2 pairs and one significant line, so lone blank pairs never count as a move.
- Bridge one-sided **trivial** lines inside a run (max 3 in a row), borrowing the previous pair's partner as counterpart; drop trailing bridges so a block never ends on one. Same diff afterwards: 45 chunks, 926 moved, and the remaining breaks are real edits (renamed signatures, new lines).
- Score only real pairs, so bridging never makes a block outrank a cleaner one.

**Don't** bridge significant lines: a changed line inside a moved block (renamed class, `this` → owner) is an edit and should stay green/red.
