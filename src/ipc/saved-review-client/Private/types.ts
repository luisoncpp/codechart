// @Architecture(descriptionShort="Saved Review file shape and client seam")
import type { ReviewStackRecord } from "../../review-stack-client";

/** How to rebuild the diff a review was made on (mirrors Rust `SavedReviewSource`). */
export type SavedReviewSource =
  | { kind: "commits"; baseRef: string; headRef: string }
  | { kind: "patch"; diffText: string };

export const SAVED_REVIEW_VERSION = 1;
export const SAVED_REVIEW_EXTENSION = ".codechart-review.json";

export interface SavedReview {
  version: number;
  savedAt: string;
  source: SavedReviewSource;
  stack: ReviewStackRecord;
  reviewedPaths: string[];
}

export interface SavedReviewSummary {
  /** Absolute file path. */
  path: string;
  title: string;
  savedAt: string;
  label: string;
  findingCount: number;
}

export interface SavedReviewClient {
  list(root: string): Promise<SavedReviewSummary[]>;
  read(path: string): Promise<SavedReview>;
  /** Write `.codechart/reviews/<key>.codechart-review.json`; resolves to its path. */
  saveProjectCopy(args: { root: string; key: string; review: SavedReview }): Promise<string>;
  write(path: string, review: SavedReview): Promise<void>;
  remove(path: string): Promise<void>;
  /** Native open dialog filtered to Saved Review files; null when cancelled. */
  pickFileToOpen(): Promise<string | null>;
  /** Native save dialog; null when cancelled. */
  pickExportPath(defaultName: string): Promise<string | null>;
}
