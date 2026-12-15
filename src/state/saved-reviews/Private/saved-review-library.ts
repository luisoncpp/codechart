// @Architecture(descriptionShort="Event-emitting store: autosaves the active review to a file, lists and reopens saved reviews")
import type { DiffReviewClient } from "../../../ipc/diff-review-client";
import type { ReviewStackClient } from "../../../ipc/review-stack-client";
import {
  SAVED_REVIEW_EXTENSION,
  type SavedReview,
  type SavedReviewClient,
  type SavedReviewSummary,
} from "../../../ipc/saved-review-client";
import type { GraphSessionStore } from "../../graph-session";
import type { ReviewStackStore } from "../../review-stack";
import { restoreReview } from "./restore-review";
import { savedReviewKey, snapshotReview } from "./snapshot";

export interface SavedReviewLibraryDeps {
  session: GraphSessionStore;
  reviewStack: ReviewStackStore;
  clients: { savedReviews: SavedReviewClient; reviewStack: ReviewStackClient; diffReview: DiffReviewClient };
}

export class SavedReviewLibrary {
  private listeners = new Set<() => void>();
  private version = 0;
  private summaries: SavedReviewSummary[] = [];
  private error: string | null = null;
  /** Inputs of the last autosave; identities change whenever the data does. */
  private lastSaved: readonly unknown[] = [];
  private writes: Promise<unknown> = Promise.resolve();

  constructor(private readonly deps: SavedReviewLibraryDeps) {}

  subscribe = (listener: () => void) => {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  };

  getVersion = () => this.version;
  getSummaries = () => this.summaries;
  getError = () => this.error;

  /** Start autosaving; returns the stop function. */
  start(): () => void {
    const { session, reviewStack } = this.deps;
    const onChange = () => this.autosave();
    session.on("diff-changed", onChange);
    const unsubscribe = reviewStack.subscribe(onChange);
    return () => {
      session.off("diff-changed", onChange);
      unsubscribe();
    };
  }

  /** Resolves once queued autosaves are written (tests, and before listing). */
  flush = () => this.writes.then(/*ignoreResult*/ () => undefined);

  async refresh(): Promise<void> {
    const root = this.deps.session.getProjectRoot();
    await this.flush();
    await this.run(async () => {
      this.summaries = root ? await this.deps.clients.savedReviews.list(root) : [];
    });
  }

  /** Re-apply a saved review's diff with its stack and checkmarks. False on failure (see getError). */
  open(path: string): Promise<boolean> {
    return this.run(async () => {
      const review = await this.deps.clients.savedReviews.read(path);
      await restoreReview(review, {
        session: this.deps.session,
        stackClient: this.deps.clients.reviewStack,
        diffReviewClient: this.deps.clients.diffReview,
      });
    });
  }

  async openFromDisk(): Promise<boolean> {
    const path = await this.deps.clients.savedReviews.pickFileToOpen();
    return path ? this.open(path) : false;
  }

  async exportReview(path: string): Promise<boolean> {
    const client = this.deps.clients.savedReviews;
    return this.run(async () => {
      const review = await client.read(path);
      const target = await client.pickExportPath(exportName(review));
      if (target) await client.write(target, review);
    });
  }

  async remove(path: string): Promise<void> {
    await this.run(() => this.deps.clients.savedReviews.remove(path));
    await this.refresh();
  }

  private autosave() {
    const { session, reviewStack } = this.deps;
    const parts = {
      root: session.getProjectRoot(),
      activeDiffId: session.getActiveDiffId(),
      stackDiffId: reviewStack.getDiffId(),
      source: session.getDiffSource(),
      stack: reviewStack.getStack(),
      reviewed: session.getDiffReviewedIds(),
    };
    const inputs = [parts.root, parts.source, parts.stack, parts.reviewed];
    if (inputs.every((value, i) => value === this.lastSaved[i])) return;
    const review = snapshotReview(parts, new Date().toISOString());
    if (!review || !parts.root) return;
    this.lastSaved = inputs;
    const args = { root: parts.root, key: savedReviewKey(review.source), review };
    this.writes = this.writes
      .then(/*write*/ () => this.deps.clients.savedReviews.saveProjectCopy(args))
      .catch(/*report*/ (cause: unknown) => this.setError(cause));
  }

  private async run(action: () => Promise<unknown>): Promise<boolean> {
    this.error = null;
    try {
      await action();
      return true;
    } catch (cause) {
      this.setError(cause);
      return false;
    } finally {
      this.notify();
    }
  }

  private setError(cause: unknown) {
    this.error = cause instanceof Error ? cause.message : String(cause);
    this.notify();
  }

  private notify() {
    this.version += 1;
    for (const fn of this.listeners) fn();
  }
}

function exportName(review: SavedReview): string {
  const slug = review.stack.title.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
  return `${slug || "review"}${SAVED_REVIEW_EXTENSION}`;
}
