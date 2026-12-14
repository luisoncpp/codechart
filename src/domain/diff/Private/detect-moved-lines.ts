// @Architecture(descriptionShort="Detects moved lines across files in diff overlays using greedy block matching")
import type { FileLineDiff, MovedLocation } from "./line-diff-types";
import type { RenamePair } from "./types";
import { isSignificant, matchRunAt, type BlockMatch, type FilePair, type LineItem, type RunLink } from "./match-moved-run";

export function detectMovedLines(
  diffs: ReadonlyMap<string, FileLineDiff>,
  renames?: readonly RenamePair[],
): Map<string, FileLineDiff> {
  if (diffs.size < 2) return new Map(diffs);
  const skipPairs = new Set((renames ?? []).map((r) => `${r.from}\0${r.to}`));
  const remByFile = new Map<string, LineItem[]>();
  const addByFile = new Map<string, LineItem[]>();

  for (const [path, diff] of diffs) {
    remByFile.set(path, extractRemoved(diff));
    addByFile.set(path, extractAdded(diff));
  }

  const { movedRem, movedAdd } = resolveMovedLines(remByFile, addByFile, skipPairs);
  return applyMovedResults(diffs, movedRem, movedAdd);
}

function extractRemoved(diff: FileLineDiff): LineItem[] {
  // `removedLineDetails` is in `removeBeforeLine` bucket order (see anchor-paste-diff).
  const rows = [...diff.removeBeforeLine].flatMap(([anchor, texts]) => texts.map((text) => ({ anchor, text })));
  const details = diff.removedLineDetails?.length ? diff.removedLineDetails : undefined;
  return rows.map(/*toLineItem*/ ({ anchor, text }, i) => {
    const detail = details?.[i] ?? { oldLine: i + 1, text };
    return { line: detail.oldLine, anchor, text: detail.text, trimmed: detail.text.trim(), significant: isSignificant(detail.text) };
  });
}

function extractAdded(diff: FileLineDiff): LineItem[] {
  const items: LineItem[] = [];
  if (diff.addedLineTexts) {
    for (const [line, text] of diff.addedLineTexts) {
      items.push({ line, text, trimmed: text.trim(), significant: isSignificant(text) });
    }
    return items;
  }
  for (const line of diff.addedLineNumbers) {
    items.push({ line, text: "", trimmed: "", significant: false });
  }
  return items;
}

function resolveMovedLines(
  remByFile: Map<string, LineItem[]>,
  addByFile: Map<string, LineItem[]>,
  skipPairs: Set<string>,
) {
  const movedRem = new Map<string, Map<number, MovedLocation>>();
  const movedAdd = new Map<string, Map<number, MovedLocation>>();
  const remClaimed = new Map<string, Set<number>>();
  const addClaimed = new Map<string, Set<number>>();

  const blocks = collectAllBlocks(remByFile, addByFile, skipPairs);
  blocks.sort((a, b) => b.score - a.score || b.links.length - a.links.length);

  for (const b of blocks) {
    const pair = { rems: remByFile.get(b.sourcePath)!, adds: addByFile.get(b.destPath)! };
    claimBlock(b, pair, { remClaimed, addClaimed, movedRem, movedAdd });
  }

  claimSingleLines(remByFile, addByFile, skipPairs, {
    remClaimed, addClaimed, movedRem, movedAdd,
  });

  return { movedRem, movedAdd };
}

function collectAllBlocks(
  remByFile: Map<string, LineItem[]>,
  addByFile: Map<string, LineItem[]>,
  skipPairs: Set<string>,
): BlockMatch[] {
  const out: BlockMatch[] = [];
  for (const [srcPath, rems] of remByFile) {
    if (rems.length === 0) continue;
    for (const [dstPath, adds] of addByFile) {
      if (srcPath === dstPath || adds.length === 0 || skipPairs.has(`${srcPath}\0${dstPath}`)) continue;
      findFileBlocks({ src: srcPath, dst: dstPath, rems, adds }, out);
    }
  }
  return out;
}

function findFileBlocks(pair: FilePair, out: BlockMatch[]) {
  for (let i = 0; i < pair.rems.length; i++) {
    for (let j = 0; j < pair.adds.length; j++) {
      const b = matchRunAt(pair, i, j);
      if (b) out.push(b);
    }
  }
}

interface ClaimContext {
  remClaimed: Map<string, Set<number>>;
  addClaimed: Map<string, Set<number>>;
  movedRem: Map<string, Map<number, MovedLocation>>;
  movedAdd: Map<string, Map<number, MovedLocation>>;
}

/** All-or-nothing: a block overlapping an already claimed line is dropped (a sub-block may still fit). */
function claimBlock(b: BlockMatch, pair: Pick<FilePair, "rems" | "adds">, ctx: ClaimContext) {
  const remSet = getOrCreateSet(ctx.remClaimed, b.sourcePath);
  const addSet = getOrCreateSet(ctx.addClaimed, b.destPath);
  const claimsRem = (k: RunLink) => k.claim !== "add";
  const claimsAdd = (k: RunLink) => k.claim !== "rem";
  const taken = b.links.some(/*overlapsClaimed*/ (k) =>
    (claimsRem(k) && remSet.has(pair.rems[k.rem]!.line)) || (claimsAdd(k) && addSet.has(pair.adds[k.add]!.line)));
  if (taken) return;
  const remMap = getOrCreateMap(ctx.movedRem, b.sourcePath);
  const addMap = getOrCreateMap(ctx.movedAdd, b.destPath);
  for (const k of b.links) {
    const r = pair.rems[k.rem]!;
    const aLine = pair.adds[k.add]!.line;
    if (claimsRem(k)) {
      remSet.add(r.line);
      remMap.set(r.line, { path: b.destPath, line: aLine });
    }
    if (claimsAdd(k)) {
      addSet.add(aLine);
      addMap.set(aLine, originOf(b.sourcePath, r));
    }
  }
}

function claimSingleLines(
  remByFile: Map<string, LineItem[]>,
  addByFile: Map<string, LineItem[]>,
  skipPairs: Set<string>,
  ctx: ClaimContext,
) {
  for (const [src, rems] of remByFile) {
    const remSet = getOrCreateSet(ctx.remClaimed, src);
    for (const r of rems) {
      if (remSet.has(r.line) || !r.significant) continue;
      matchSingleCandidate(src, r, addByFile, skipPairs, ctx);
    }
  }
}

function matchSingleCandidate(
  src: string, r: LineItem, addByFile: Map<string, LineItem[]>, skipPairs: Set<string>, ctx: ClaimContext,
) {
  for (const [dst, adds] of addByFile) {
    if (src === dst || skipPairs.has(`${src}\0${dst}`)) continue;
    const addSet = getOrCreateSet(ctx.addClaimed, dst);
    const match = adds.find((a) => !addSet.has(a.line) && a.trimmed === r.trimmed);
    if (!match) continue;
    getOrCreateSet(ctx.remClaimed, src).add(r.line);
    addSet.add(match.line);
    getOrCreateMap(ctx.movedRem, src).set(r.line, { path: dst, line: match.line });
    getOrCreateMap(ctx.movedAdd, dst).set(match.line, originOf(src, r));
    return;
  }
}

function originOf(path: string, r: LineItem): MovedLocation {
  return r.anchor === undefined ? { path, line: r.line } : { path, line: r.line, anchorLine: r.anchor };
}

function applyMovedResults(
  diffs: ReadonlyMap<string, FileLineDiff>,
  movedRem: Map<string, Map<number, MovedLocation>>,
  movedAdd: Map<string, Map<number, MovedLocation>>,
): Map<string, FileLineDiff> {
  const result = new Map<string, FileLineDiff>();
  for (const [path, diff] of diffs) {
    const remMap = movedRem.get(path);
    const addMap = movedAdd.get(path);
    result.set(path, {
      ...diff,
      ...(remMap && remMap.size > 0 ? { movedRemovedLines: remMap } : {}),
      ...(addMap && addMap.size > 0 ? { movedAddedLines: addMap } : {}),
    });
  }
  return result;
}

function getOrCreateSet<K, V>(map: Map<K, Set<V>>, key: K): Set<V> {
  let s = map.get(key);
  if (!s) { s = new Set(); map.set(key, s); }
  return s;
}

function getOrCreateMap<K, K2, V>(map: Map<K, Map<K2, V>>, key: K): Map<K2, V> {
  let m = map.get(key);
  if (!m) { m = new Map(); map.set(key, m); }
  return m;
}
