// @Architecture(descriptionShort="Builds the SavedReviewLibrary and keeps its autosave running for the app's lifetime")
import { useEffect, useMemo } from "react";
import type { DiffReviewClient } from "../../ipc/diff-review-client";
import type { ReviewStackClient } from "../../ipc/review-stack-client";
import { createTauriSavedReviewClient } from "../../ipc/saved-review-client";
import type { GraphSessionStore } from "../../state/graph-session";
import type { ReviewStackStore } from "../../state/review-stack";
import { SavedReviewLibrary } from "../../state/saved-reviews";

interface SavedReviewLibraryInput {
  session: GraphSessionStore;
  reviewStack: ReviewStackStore;
  clients: { reviewStack: ReviewStackClient; diffReview: DiffReviewClient };
}

export function useSavedReviewLibrary({ session, reviewStack, clients }: SavedReviewLibraryInput) {
  const { reviewStack: stackClient, diffReview } = clients;
  const library = useMemo(
    /*buildLibrary*/ () =>
      new SavedReviewLibrary({
        session,
        reviewStack,
        clients: { savedReviews: createTauriSavedReviewClient(), reviewStack: stackClient, diffReview },
      }),
    [session, reviewStack, stackClient, diffReview],
  );
  useEffect(/*autosaveWhileMounted*/ () => library.start(), [library]);
  return library;
}
