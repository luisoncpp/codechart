// @Architecture(descriptionShort="React hook subscribing components to SavedReviewLibrary updates")
import { useSyncExternalStore } from "react";
import type { SavedReviewLibrary } from "./saved-review-library";

/** Re-render on every library change; returns the library for convenience. */
export function useSavedReviews(library: SavedReviewLibrary): SavedReviewLibrary {
  useSyncExternalStore(library.subscribe, library.getVersion, library.getVersion);
  return library;
}
