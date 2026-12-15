// @Architecture(descriptionShort="Visualize diff modal tab: list, open, export and delete Saved Reviews")
import { useEffect, useState } from "react";
import type { SavedReviewSummary } from "../../../ipc/saved-review-client";
import { useSavedReviews, type SavedReviewLibrary } from "../../../state/saved-reviews";

interface SavedReviewsPanelProps {
  library: SavedReviewLibrary;
  onOpened: () => void;
}

type Act = (action: () => Promise<boolean | void>, closeOnSuccess: boolean) => Promise<void>;

export function SavedReviewsPanel({ library, onOpened }: SavedReviewsPanelProps) {
  useSavedReviews(library);
  const [busy, setBusy] = useState(false);

  useEffect(/*listOnMount*/ () => {
    void library.refresh();
  }, [library]);

  const act: Act = async (action, closeOnSuccess) => {
    setBusy(true);
    try {
      const ok = await action();
      if (ok && closeOnSuccess) onOpened();
    } finally {
      setBusy(false);
    }
  };

  return (
    <div>
      <div style={toolbarStyle}>
        <span style={hintStyle}>Reviews are saved automatically to .codechart/reviews.</span>
        <button type="button" disabled={busy} onClick={() => void act(() => library.openFromDisk(), /*closeOnSuccess=*/true)}>
          Open file…
        </button>
      </div>
      <SavedReviewList library={library} busy={busy} act={act} />
      {library.getError() && <p style={errorStyle}>{library.getError()}</p>}
    </div>
  );
}

function SavedReviewList({ library, busy, act }: { library: SavedReviewLibrary; busy: boolean; act: Act }) {
  const [confirmPath, setConfirmPath] = useState<string | null>(null);
  const summaries = library.getSummaries();
  if (summaries.length === 0) return <p style={hintStyle}>No saved reviews in this project yet.</p>;
  const remove = (path: string) => {
    if (confirmPath !== path) return setConfirmPath(path);
    setConfirmPath(null);
    void act(() => library.remove(path), /*closeOnSuccess=*/false);
  };
  return (
    <ul style={listStyle}>
      {summaries.map((summary) => (
        <SavedReviewRow
          key={summary.path}
          summary={summary}
          busy={busy}
          confirming={confirmPath === summary.path}
          onOpen={() => void act(() => library.open(summary.path), /*closeOnSuccess=*/true)}
          onExport={() => void act(() => library.exportReview(summary.path), /*closeOnSuccess=*/false)}
          onDelete={() => remove(summary.path)}
        />
      ))}
    </ul>
  );
}

interface SavedReviewRowProps {
  summary: SavedReviewSummary;
  busy: boolean;
  confirming: boolean;
  onOpen: () => void;
  onExport: () => void;
  onDelete: () => void;
}

function SavedReviewRow({ summary, busy, confirming, onOpen, onExport, onDelete }: SavedReviewRowProps) {
  const findings = `${summary.findingCount} finding${summary.findingCount === 1 ? "" : "s"}`;
  return (
    <li style={rowStyle} data-saved-review={summary.path}>
      <div style={{ minWidth: 0, flex: 1 }}>
        <div style={titleStyle}>{summary.title || "Untitled review"}</div>
        <div style={hintStyle}>
          {summary.label} · {formatDate(summary.savedAt)} · {findings}
        </div>
      </div>
      <button type="button" disabled={busy} onClick={onOpen}>Open</button>
      <button type="button" disabled={busy} onClick={onExport}>Export…</button>
      <button type="button" disabled={busy} onClick={onDelete} style={confirming ? dangerStyle : undefined}>
        {confirming ? "Confirm delete" : "Delete"}
      </button>
    </li>
  );
}

function formatDate(iso: string): string {
  const date = new Date(iso);
  return Number.isNaN(date.getTime()) ? iso : date.toLocaleString();
}

const toolbarStyle: React.CSSProperties = { display: "flex", alignItems: "center", gap: 8, marginBottom: 8, justifyContent: "space-between" };
const listStyle: React.CSSProperties = { listStyle: "none", margin: 0, padding: 0, maxHeight: 320, overflowY: "auto" };
const rowStyle: React.CSSProperties = { display: "flex", alignItems: "center", gap: 6, padding: "8px 4px", borderTop: "1px solid #e2e8f0" };
const titleStyle: React.CSSProperties = { fontSize: 13, fontWeight: 600, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" };
const hintStyle: React.CSSProperties = { fontSize: 11, color: "#64748b", margin: 0 };
const dangerStyle: React.CSSProperties = { color: "#dc2626", borderColor: "#dc2626" };
const errorStyle: React.CSSProperties = { color: "#dc2626", fontSize: 12, margin: "8px 0 0" };
