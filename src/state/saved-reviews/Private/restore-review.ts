// @Architecture(descriptionShort="Reopens a Saved Review: seed per-diff stores, then re-apply its diff")
import type { DiffReviewClient } from "../../../ipc/diff-review-client";
import type { ReviewStackClient } from "../../../ipc/review-stack-client";
import type { SavedReview } from "../../../ipc/saved-review-client";
import { diffIdForSource, type GraphSessionStore } from "../../graph-session";

export interface RestoreDeps {
  session: GraphSessionStore;
  stackClient: ReviewStackClient;
  diffReviewClient: DiffReviewClient;
}

/**
 * The stack and checkmarks are persisted under the diff id the source will get
 * BEFORE the diff is applied, so the normal activation path (Review Stack drawer
 * + reviewed marks) loads them; nothing races the drawer's own load.
 */
export async function restoreReview(review: SavedReview, deps: RestoreDeps): Promise<void> {
  const { session } = deps;
  const root = session.getProjectRoot();
  if (!root) throw new Error("Open a project before opening a saved review.");
  const diffId = diffIdForSource(review.source);
  await deps.stackClient.saveStack(root, { ...review.stack, diffId });
  await deps.diffReviewClient.saveDiffReview(root, diffId, review.reviewedPaths);
  session.clearDiffOverlay();
  if (review.source.kind === "commits") {
    await session.applyDiffFromCommits(review.source.baseRef, review.source.headRef);
  } else {
    await session.applyDiffFromPaste(review.source.diffText);
  }
  const error = session.getDiffError();
  if (error) throw new Error(error);
}
