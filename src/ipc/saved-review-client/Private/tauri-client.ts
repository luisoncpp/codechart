// @Architecture(descriptionShort="Tauri and in-memory implementations of SavedReviewClient")
import { invoke } from "@tauri-apps/api/core";
import { open, save } from "@tauri-apps/plugin-dialog";
import type { SavedReview, SavedReviewClient, SavedReviewSummary } from "./types";

const FILTERS = [{ name: "CodeChart review", extensions: ["json"] }];

function isTauriRuntime(): boolean {
  return typeof window !== "undefined" && "__TAURI_INTERNALS__" in window;
}

export function createTauriSavedReviewClient(): SavedReviewClient {
  if (!isTauriRuntime()) return createMemorySavedReviewClient();
  return {
    list: (root) => invoke("list_saved_reviews", { root }),
    read: (path) => invoke("read_saved_review", { path }),
    saveProjectCopy: ({ root, key, review }) => invoke("save_project_review", { root, key, review }),
    write: (path, review) => invoke("write_saved_review", { path, review }),
    remove: (path) => invoke("delete_saved_review", { path }),
    pickFileToOpen: async () => {
      const picked = await open({ multiple: false, directory: false, filters: FILTERS });
      return typeof picked === "string" ? picked : null;
    },
    pickExportPath: async (defaultName) => (await save({ defaultPath: defaultName, filters: FILTERS })) ?? null,
  };
}

/** In-memory client; `files` is exposed so tests can seed or inspect it. */
export function createMemorySavedReviewClient(
  files = new Map<string, SavedReview>(),
): SavedReviewClient & { files: Map<string, SavedReview> } {
  const copy = (review: SavedReview) => structuredClone(review);
  const read = async (path: string) => {
    const review = files.get(path);
    if (!review) throw new Error(`no saved review at ${path}`);
    return copy(review);
  };
  return {
    files,
    list: async (root) => summaries(files, `${root}/.codechart/reviews/`),
    read,
    saveProjectCopy: async ({ root, key, review }) => {
      const path = `${root}/.codechart/reviews/${key}.codechart-review.json`;
      files.set(path, copy(review));
      return path;
    },
    write: async (path, review) => void files.set(path, copy(review)),
    remove: async (path) => void files.delete(path),
    pickFileToOpen: async () => null,
    pickExportPath: async () => null,
  };
}

function summaries(files: Map<string, SavedReview>, prefix: string): SavedReviewSummary[] {
  return [...files.entries()]
    .filter(([path]) => path.startsWith(prefix))
    .map(([path, review]) => ({
      path,
      title: review.stack.title,
      savedAt: review.savedAt,
      label: review.source.kind === "commits" ? `${review.source.baseRef}..${review.source.headRef}` : "patch",
      findingCount: review.stack.findings.length,
    }))
    .sort((a, b) => b.savedAt.localeCompare(a.savedAt));
}
