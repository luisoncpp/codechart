import { describe, expect, it } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { GraphSessionStore } from "../src/state/graph-session";
import { ReviewStackStore } from "../src/state/review-stack";
import { SavedReviewLibrary } from "../src/state/saved-reviews";
import { DiffModal } from "../src/features/diff_visualizer";
import { createMockAnalysisClient } from "../src/ipc/analysis-client";
import { createMockGitClient, type GitClient } from "../src/ipc/git-client";
import { createMemoryDiffReviewClient } from "../src/ipc/diff-review-client";
import { createMemoryReviewStackClient } from "../src/ipc/review-stack-client";
import { createMemorySavedReviewClient, type SavedReview } from "../src/ipc/saved-review-client";
import { ElkLayoutEngine } from "../src/domain/layout";

const ROOT = "/repo";
const PATCH = [
  "diff --git a/src/core/store.ts b/src/core/store.ts",
  "--- a/src/core/store.ts",
  "+++ b/src/core/store.ts",
  "@@ -1,1 +1,2 @@",
  " // src/core/store.ts",
  "+export const added = 1;",
  "",
].join("\n");
const STACK_INPUT = { title: "Store tweak", summary: "Adds a constant.", cohorts: [], blockers: [] };

async function setup(git: GitClient = createMockGitClient()) {
  const diffReview = createMemoryDiffReviewClient();
  const stackClient = createMemoryReviewStackClient();
  const savedReviews = createMemorySavedReviewClient();
  const session = new GraphSessionStore(createMockAnalysisClient(), git, new ElkLayoutEngine(), diffReview);
  const reviewStack = new ReviewStackStore(stackClient);
  const library = new SavedReviewLibrary({
    session,
    reviewStack,
    clients: { savedReviews, reviewStack: stackClient, diffReview },
  });
  library.start();
  await session.loadProject(ROOT);
  return { session, reviewStack, library, savedReviews };
}

/** Mirrors App: the Review Stack follows the active diff. */
async function activateStack(session: GraphSessionStore, reviewStack: ReviewStackStore) {
  await reviewStack.activateDiff(ROOT, session.getActiveDiffId()!);
}

describe("Saved Reviews", () => {
  it("autosaves a pasted-diff review with its patch, stack and checkmarks", async () => {
    const { session, reviewStack, library, savedReviews } = await setup();
    await session.applyDiffFromPaste(PATCH);
    await activateStack(session, reviewStack);
    await reviewStack.setStack(STACK_INPUT);
    session.toggleDiffReviewed("src/core/store.ts");
    await library.flush();

    const [[path, saved]] = [...savedReviews.files];
    expect(path).toMatch(/^\/repo\/\.codechart\/reviews\/paste-[0-9a-f]{8}\.codechart-review\.json$/);
    expect(saved.source).toEqual({ kind: "patch", diffText: PATCH });
    expect(saved.stack.title).toBe("Store tweak");
    expect(saved.stack.diffId).toBe(session.getActiveDiffId());
    expect(saved.reviewedPaths).toEqual(["src/core/store.ts"]);
  });

  it("freezes a working-tree review as a patch keyed by its reopen id", async () => {
    const git = { ...createMockGitClient(), diffWorkingTree: async () => PATCH };
    const { session, reviewStack, library, savedReviews } = await setup(git);
    await session.applyDiffFromWorkingTree("HEAD");
    expect(session.getActiveDiffId()).toBe("working-tree:HEAD");
    await activateStack(session, reviewStack);
    await reviewStack.setStack(STACK_INPUT);
    await library.flush();

    const [saved] = [...savedReviews.files.values()];
    expect(saved.source).toEqual({ kind: "patch", diffText: PATCH });
    expect(saved.stack.diffId).toMatch(/^paste:/);
  });

  it("does not save a diff that has no Review Stack", async () => {
    const { session, library, savedReviews } = await setup();
    await session.applyDiffFromPaste(PATCH);
    await library.flush();
    expect(savedReviews.files.size).toBe(0);
  });

  it("reopens a saved patch review with its stack and checkmarks", async () => {
    const first = await setup();
    await first.session.applyDiffFromPaste(PATCH);
    await activateStack(first.session, first.reviewStack);
    await first.reviewStack.setStack(STACK_INPUT);
    first.session.toggleDiffReviewed("src/core/store.ts");
    await first.library.flush();
    const [[path, saved]] = [...first.savedReviews.files];

    const second = await setup();
    second.savedReviews.files.set(path, saved);
    expect(await second.library.open(path)).toBe(true);
    expect(second.session.getDiffOverlay()?.affectedModuleIds.has("src/core/store.ts")).toBe(true);
    expect([...second.session.getDiffReviewedIds()]).toEqual(["src/core/store.ts"]);
    await activateStack(second.session, second.reviewStack);
    expect(second.reviewStack.getStack()?.title).toBe("Store tweak");
  });

  it("reopens a commits review by replaying its refs", async () => {
    const { session, library, savedReviews } = await setup();
    const review: SavedReview = {
      version: 1,
      savedAt: "2026-12-01T00:00:00.000Z",
      source: { kind: "commits", baseRef: "abc", headRef: "def" },
      stack: { diffId: "x", title: "T", summary: "", cohorts: [], blockers: [], findings: [], diffNotes: [] },
      reviewedPaths: [],
    };
    savedReviews.files.set("/elsewhere/t.codechart-review.json", review);
    expect(await library.open("/elsewhere/t.codechart-review.json")).toBe(true);
    expect(session.getActiveDiffId()).toBe("commits:abc..def");
    expect(session.getDiffSource()).toEqual(review.source);
  });

  it("reports a missing file instead of throwing", async () => {
    const { library } = await setup();
    expect(await library.open("/nope.codechart-review.json")).toBe(false);
    expect(library.getError()).toMatch(/no saved review/);
  });

  it("lists saved reviews in the Visualize diff modal and opens one", async () => {
    const first = await setup();
    await first.session.applyDiffFromPaste(PATCH);
    await activateStack(first.session, first.reviewStack);
    await first.reviewStack.setStack(STACK_INPUT);
    first.session.clearDiffOverlay();
    await first.library.flush();
    let closed = false;
    render(
      <DiffModal store={first.session} git={createMockGitClient()} open onClose={() => (closed = true)} savedReviews={first.library} />,
    );

    fireEvent.click(screen.getByLabelText("Saved reviews"));
    fireEvent.click(await screen.findByRole("button", { name: "Open" }));
    await waitFor(() => expect(closed).toBe(true));
    expect(screen.getByText("Store tweak")).toBeTruthy();
    expect(first.session.getActiveDiffId()).toMatch(/^paste:/);
  });
});
