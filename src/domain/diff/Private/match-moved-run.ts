// @Architecture(descriptionShort="One moved-block candidate: removed and added lines walked in step, bridging lone trivial lines")

export interface LineItem {
  line: number;
  /** Removed rows only: the `removeBeforeLine` key they render above. */
  anchor?: number;
  text: string;
  trimmed: string;
  significant: boolean;
}

/**
 * One line of a block. `both` pairs a removed line with an added one; a bridged line exists on
 * one side only and borrows the previous pair's partner as its counterpart.
 */
export interface RunLink {
  rem: number;
  add: number;
  claim: "both" | "rem" | "add";
}

export interface BlockMatch {
  sourcePath: string;
  destPath: string;
  links: RunLink[];
  score: number;
}

/** The removed lines of one file against the added lines of another. */
export interface FilePair {
  src: string;
  dst: string;
  rems: readonly LineItem[];
  adds: readonly LineItem[];
}

const TRIVIAL = new Set(["", "{", "}", "};", "});", "},", ");", "[", "]", "],", "(", ")", ";", ",", "//", "/*", "*/", "*", "export {};"]);

/**
 * Lone trivial lines bridged in a row. Git aligns `{` / `}` / blank lines of a moved-out body
 * with whatever replaced it, so those stay context in the old file while the copy has them.
 */
const MAX_BRIDGE = 3;

export function isSignificant(text: string): boolean {
  const t = text.trim();
  return t.length >= 3 && !TRIVIAL.has(t);
}

interface RunState {
  links: RunLink[];
  /** `links.length` after the last real pair: trailing bridges are dropped. */
  keep: number;
  pairs: number;
  significant: number;
  exact: number;
  bridges: number;
}

/** The block starting with the pair (i, j), or null when it is too small to be a move. */
export function matchRunAt(pair: FilePair, i: number, j: number): BlockMatch | null {
  if (pair.rems[i]!.trimmed !== pair.adds[j]!.trimmed) return null;
  const run: RunState = { links: [], keep: 0, pairs: 0, significant: 0, exact: 0, bridges: 0 };
  const at = { i, j };
  while (at.i < pair.rems.length && at.j < pair.adds.length) {
    if (!stepRun(pair, run, at)) break;
  }
  if (run.pairs < 2 || run.significant === 0) return null;
  const score = run.pairs * 100 + run.significant * 50 + run.exact;
  return { sourcePath: pair.src, destPath: pair.dst, links: run.links.slice(0, run.keep), score };
}

/** Pairs equal lines, else bridges a trivial line on one side; false ends the run. */
function stepRun(pair: FilePair, run: RunState, at: { i: number; j: number }): boolean {
  const r = pair.rems[at.i]!;
  const a = pair.adds[at.j]!;
  if (r.trimmed === a.trimmed) {
    run.links.push({ rem: at.i++, add: at.j++, claim: "both" });
    run.keep = run.links.length;
    run.pairs++;
    if (r.significant) run.significant++;
    if (r.text === a.text) run.exact++;
    run.bridges = 0;
    return true;
  }
  if (run.bridges >= MAX_BRIDGE) return false;
  const last = run.links[run.keep - 1]!;
  run.bridges++;
  if (!a.significant) {
    run.links.push({ rem: last.rem, add: at.j++, claim: "add" });
    return true;
  }
  if (!r.significant) {
    run.links.push({ rem: at.i++, add: last.add, claim: "rem" });
    return true;
  }
  return false;
}
