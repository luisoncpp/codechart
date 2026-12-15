use super::*;
use crate::review_stacks::ReviewStackRecord;
use tempfile::TempDir;

fn stack(title: &str) -> ReviewStackRecord {
    ReviewStackRecord {
        diff_id: "commits:a..b".to_string(),
        title: title.to_string(),
        summary: String::new(),
        cohorts: vec![],
        blockers: vec![],
        findings: vec![],
        diff_notes: vec![],
    }
}

fn review(title: &str, saved_at: &str) -> SavedReview {
    SavedReview {
        version: VERSION,
        saved_at: saved_at.to_string(),
        source: SavedReviewSource::Commits {
            base_ref: "a".repeat(40),
            head_ref: "main".to_string(),
        },
        stack: stack(title),
        reviewed_paths: vec!["src/a.ts".to_string()],
    }
}

fn root(dir: &TempDir) -> String {
    dir.path().to_string_lossy().into_owned()
}

#[test]
fn project_review_round_trips_and_lists_newest_first() {
    let dir = TempDir::new().unwrap();
    let older = save_project_review(&root(&dir), "old", &review("Old", "2026-01-01T00:00:00Z")).unwrap();
    save_project_review(&root(&dir), "new", &review("New", "2026-02-01T00:00:00Z")).unwrap();

    assert_eq!(read_saved_review(&older).unwrap(), review("Old", "2026-01-01T00:00:00Z"));
    let titles: Vec<_> = list_saved_reviews(&root(&dir)).unwrap().into_iter().map(|s| s.title).collect();
    assert_eq!(titles, ["New", "Old"]);
}

#[test]
fn summary_labels_shorten_shas_and_count_patch_files() {
    let commits = review("C", "t").summary("p".to_string());
    assert_eq!(commits.label, "aaaaaaa..main");

    let mut patch = review("P", "t");
    patch.source = SavedReviewSource::Patch {
        diff_text: "--- a/x\n+++ b/x\n@@\n--- a/y\n+++ b/y\n".to_string(),
    };
    assert_eq!(patch.summary("p".to_string()).label, "2 files (patch)");
}

#[test]
fn source_serializes_with_kind_tag() {
    let json = serde_json::to_value(&review("T", "t").source).unwrap();
    assert_eq!(json["kind"], "commits");
    assert_eq!(json["headRef"], "main");
}

#[test]
fn listing_skips_malformed_files_and_missing_dir() {
    let dir = TempDir::new().unwrap();
    assert!(list_saved_reviews(&root(&dir)).unwrap().is_empty());
    save_project_review(&root(&dir), "good", &review("Good", "t")).unwrap();
    let bad = dir.path().join(".codechart/reviews/bad.codechart-review.json");
    std::fs::write(bad, "{not json").unwrap();
    assert_eq!(list_saved_reviews(&root(&dir)).unwrap().len(), 1);
}

#[test]
fn rejects_wrong_extension_bad_key_and_escaping_paths() {
    let dir = TempDir::new().unwrap();
    let wrong = dir.path().join("notes.json").to_string_lossy().into_owned();
    assert!(write_saved_review(&wrong, &review("T", "t")).is_err());
    assert!(delete_saved_review(&wrong).is_err());
    assert!(save_project_review(&root(&dir), "../x", &review("T", "t")).is_err());

    let mut escaping = review("T", "t");
    escaping.reviewed_paths = vec!["../secret".to_string()];
    assert!(save_project_review(&root(&dir), "k", &escaping).is_err());
}

#[test]
fn rejects_empty_patch_and_deletes_files() {
    let dir = TempDir::new().unwrap();
    let mut empty = review("T", "t");
    empty.source = SavedReviewSource::Patch { diff_text: " ".to_string() };
    assert!(save_project_review(&root(&dir), "k", &empty).is_err());

    let path = save_project_review(&root(&dir), "k", &review("T", "t")).unwrap();
    delete_saved_review(&path).unwrap();
    assert!(list_saved_reviews(&root(&dir)).unwrap().is_empty());
    delete_saved_review(&path).unwrap();
}
