// @Architecture(descriptionShort="Modal for entering a diff via paste, git commits, or a Saved Review")
import { useEffect, useState } from "react";
import {
  LOCAL_CHANGES_REF,
  type GitClient,
  type GitCommit,
} from "../../../ipc/git-client";
import type { GraphSessionStore } from "../../../state/graph-session";
import type { SavedReviewLibrary } from "../../../state/saved-reviews";
import { CommitPanel } from "./CommitPanel";
import { ModalActions, ModePicker, PastePanel, type DiffMode } from "./DiffModalParts";
import { SavedReviewsPanel } from "./SavedReviewsPanel";

interface DiffModalProps {
  store: GraphSessionStore;
  git: GitClient;
  open: boolean;
  onClose: () => void;
  /** Enables the Saved reviews tab. */
  savedReviews?: SavedReviewLibrary;
}

export function DiffModal({ store, git, open, onClose, savedReviews }: DiffModalProps) {
  const [mode, setMode] = useState<DiffMode>("paste");
  const [pasteText, setPasteText] = useState("");
  const [commits, setCommits] = useState<GitCommit[]>([]);
  const [gitAvailable, setGitAvailable] = useState(false);
  const [baseRef, setBaseRef] = useState("");
  const [headRef, setHeadRef] = useState("");
  const [ignoreSubmodules, setIgnoreSubmodules] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    const root = store.getProjectRoot();
    if (!root) {
      setGitAvailable(false);
      return;
    }
    void git.isGitRepo(root).then((ok: boolean) => {
      setGitAvailable(ok);
      if (ok) {
        void git.listCommits(root, /*limit=*/ 100).then(setCommits);
      }
    });
  }, [open, store, git]);

  if (!open) return null;

  const apply = async () => {
    setBusy(true);
    setError(null);
    try {
      if (mode === "paste") {
        if (!pasteText.trim()) {
          setError("Paste a unified diff first.");
          return;
        }
        await store.applyDiffFromPaste(pasteText);
      } else {
        if (!baseRef || !headRef) {
          setError("Pick a before and after revision.");
          return;
        }
        if (headRef === LOCAL_CHANGES_REF) {
          await store.applyDiffFromWorkingTree(baseRef, ignoreSubmodules);
        } else {
          await store.applyDiffFromCommits(baseRef, headRef);
        }
        if (store.getDiffError()) {
          setError(store.getDiffError());
          return;
        }
      }
      onClose();
    } finally {
      setBusy(false);
    }
  };

  return (
    <div style={backdropStyle} onClick={onClose}>
      <div
        role="dialog"
        aria-labelledby="diff-modal-title"
        style={panelStyle}
        onClick={(e) => e.stopPropagation()}
      >
        <h2 id="diff-modal-title" style={{ margin: "0 0 12px", fontSize: 16 }}>
          Visualize diff
        </h2>
        <ModePicker mode={mode} gitAvailable={gitAvailable} savedAvailable={Boolean(savedReviews)} onChange={setMode} />
        {mode === "saved" && savedReviews ? (
          <SavedReviewsPanel library={savedReviews} onOpened={onClose} />
        ) : mode === "paste" ? (
          <PastePanel text={pasteText} onChange={setPasteText} />
        ) : (
          <CommitPanel
            commits={commits}
            baseRef={baseRef}
            headRef={headRef}
            ignoreSubmodules={ignoreSubmodules}
            onBaseChange={setBaseRef}
            onHeadChange={setHeadRef}
            onIgnoreSubmodulesChange={setIgnoreSubmodules}
          />
        )}
        {error && <p style={errorStyle}>{error}</p>}
        <ModalActions mode={mode} busy={busy} onClose={onClose} onApply={() => void apply()} />
      </div>
    </div>
  );
}

const backdropStyle: React.CSSProperties = {
  position: "fixed",
  inset: 0,
  background: "#0f172a66",
  display: "flex",
  alignItems: "center",
  justifyContent: "center",
  zIndex: 1000,
};

const panelStyle: React.CSSProperties = {
  width: "min(640px, 92vw)",
  background: "#fff",
  borderRadius: 10,
  padding: 20,
  boxShadow: "0 12px 40px #0f172a33",
  fontFamily: "ui-sans-serif, system-ui, sans-serif",
};

const errorStyle: React.CSSProperties = {
  color: "#dc2626",
  fontSize: 12,
  margin: "8px 0 0",
};
