// @Architecture(descriptionShort="Builds the Saved Review for the active diff, or null when there is nothing to save")
import {
  SAVED_REVIEW_VERSION,
  type SavedReview,
  type SavedReviewSource,
} from "../../../ipc/saved-review-client";
import type { ReviewStackRecord } from "../../../ipc/review-stack-client";
import { diffIdForSource } from "../../graph-session";

export interface ReviewParts {
  root: string | null;
  activeDiffId: string | null;
  stackDiffId: string | null;
  source: SavedReviewSource | null;
  stack: ReviewStackRecord | null;
  reviewed: ReadonlySet<string>;
}

/** File key: the diff id the review reopens under, made filename-safe. */
export function savedReviewKey(source: SavedReviewSource): string {
  return diffIdForSource(source).replace(/[^A-Za-z0-9_-]+/g, "-").slice(0, 100);
}

/** Null unless a stack exists for the diff that is active right now. */
export function snapshotReview(parts: ReviewParts, savedAt: string): SavedReview | null {
  const { root, activeDiffId, stackDiffId, source, stack } = parts;
  if (!root || !source || !stack || !activeDiffId || stackDiffId !== activeDiffId) return null;
  return {
    version: SAVED_REVIEW_VERSION,
    savedAt,
    source,
    stack: { ...stack, diffId: diffIdForSource(source) },
    reviewedPaths: [...parts.reviewed].sort(),
  };
}
