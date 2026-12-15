// @Architecture(descriptionShort="Serializable Saved Review file: diff source + Review Stack + reviewed paths")
use crate::review_stacks::ReviewStackRecord;
use serde::{Deserialize, Serialize};

pub const VERSION: u32 = 1;
/// Every Saved Review file ends with this; reads, writes and deletes refuse anything else.
pub const EXTENSION: &str = ".codechart-review.json";

/// How to rebuild the diff the review was made on.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[serde(tag = "kind", rename_all = "camelCase")]
pub enum SavedReviewSource {
    /// Replayed from git, so symbol-level diff colors come back too.
    #[serde(rename_all = "camelCase")]
    Commits { base_ref: String, head_ref: String },
    /// Frozen unified diff text (pasted diffs and working-tree snapshots).
    #[serde(rename_all = "camelCase")]
    Patch { diff_text: String },
}

#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct SavedReview {
    pub version: u32,
    /// ISO-8601 timestamp written by the frontend.
    pub saved_at: String,
    pub source: SavedReviewSource,
    pub stack: ReviewStackRecord,
    #[serde(default)]
    pub reviewed_paths: Vec<String>,
}

/// One row of the Saved reviews list (no diff text, so listing stays cheap to send).
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct SavedReviewSummary {
    /// Absolute path of the file.
    pub path: String,
    pub title: String,
    pub saved_at: String,
    /// `base..head` for commits, `N files (patch)` for a frozen patch.
    pub label: String,
    pub finding_count: usize,
}

impl SavedReview {
    pub fn summary(&self, path: String) -> SavedReviewSummary {
        SavedReviewSummary {
            path,
            title: self.stack.title.clone(),
            saved_at: self.saved_at.clone(),
            label: source_label(&self.source),
            finding_count: self.stack.findings.len(),
        }
    }
}

fn source_label(source: &SavedReviewSource) -> String {
    match source {
        SavedReviewSource::Commits { base_ref, head_ref } => {
            format!("{}..{}", short_ref(base_ref), short_ref(head_ref))
        }
        SavedReviewSource::Patch { diff_text } => {
            let files = diff_text.lines().filter(|line| line.starts_with("+++ ")).count();
            format!("{files} file{} (patch)", if files == 1 { "" } else { "s" })
        }
    }
}

/// Full SHAs shorten to 7 characters; branch names stay as they are.
fn short_ref(reference: &str) -> &str {
    let is_sha = reference.len() == 40 && reference.chars().all(|c| c.is_ascii_hexdigit());
    if is_sha {
        &reference[..7]
    } else {
        reference
    }
}
