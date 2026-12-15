// @Architecture(descriptionShort="Standalone Saved Review files: list, read, write and delete *.codechart-review.json")
mod types;

pub use types::{SavedReview, SavedReviewSource, SavedReviewSummary, EXTENSION, VERSION};

use crate::review_stacks::{validate_relative_path, validate_stack};
use std::io::Write;
use std::path::{Path, PathBuf};
use tempfile::NamedTempFile;

const REVIEWS_DIR: &str = ".codechart/reviews";

/// Every readable Saved Review in the project's `.codechart/reviews`, newest first.
/// Unreadable or malformed files are skipped so one bad file never hides the rest.
pub fn list_saved_reviews(root: &str) -> Result<Vec<SavedReviewSummary>, String> {
    let dir = Path::new(root).join(REVIEWS_DIR);
    if !dir.is_dir() {
        return Ok(Vec::new());
    }
    let entries = std::fs::read_dir(&dir).map_err(|e| e.to_string())?;
    let mut summaries: Vec<SavedReviewSummary> = entries
        .filter_map(Result::ok)
        .map(|entry| entry.path())
        .filter(|path| has_extension(path))
        .filter_map(|path| {
            let review = read_saved_review(&path.to_string_lossy()).ok()?;
            Some(review.summary(path.to_string_lossy().into_owned()))
        })
        .collect();
    summaries.sort_by(|a, b| b.saved_at.cmp(&a.saved_at).then_with(|| a.path.cmp(&b.path)));
    Ok(summaries)
}

pub fn read_saved_review(path: &str) -> Result<SavedReview, String> {
    let file = checked_path(path)?;
    let bytes = std::fs::read(&file).map_err(|e| e.to_string())?;
    let review: SavedReview =
        serde_json::from_slice(&bytes).map_err(|e| format!("saved review file is malformed: {e}"))?;
    validate(&review)?;
    Ok(review)
}

/// Write the project's copy, `.codechart/reviews/<key>.codechart-review.json`; returns its path.
pub fn save_project_review(root: &str, key: &str, review: &SavedReview) -> Result<String, String> {
    let valid_key = !key.is_empty()
        && key.len() <= 120
        && key.chars().all(|c| c.is_ascii_alphanumeric() || c == '-' || c == '_');
    if !valid_key {
        return Err(format!("invalid saved review key: {key}"));
    }
    let path = Path::new(root).join(REVIEWS_DIR).join(format!("{key}{EXTENSION}"));
    let path = path.to_string_lossy().into_owned();
    write_saved_review(&path, review)?;
    Ok(path)
}

/// Write a Saved Review anywhere (export), atomically.
pub fn write_saved_review(path: &str, review: &SavedReview) -> Result<(), String> {
    let file = checked_path(path)?;
    validate(review)?;
    let parent = file.parent().ok_or_else(|| "saved review path has no parent".to_string())?;
    std::fs::create_dir_all(parent).map_err(|e| e.to_string())?;
    let bytes = serde_json::to_vec_pretty(review).map_err(|e| e.to_string())?;
    let mut temp = NamedTempFile::new_in(parent).map_err(|e| e.to_string())?;
    temp.write_all(&bytes).map_err(|e| e.to_string())?;
    temp.as_file().sync_all().map_err(|e| e.to_string())?;
    temp.persist(&file).map_err(|e| e.error.to_string())?;
    Ok(())
}

pub fn delete_saved_review(path: &str) -> Result<(), String> {
    let file = checked_path(path)?;
    if !file.exists() {
        return Ok(());
    }
    std::fs::remove_file(file).map_err(|e| e.to_string())
}

fn validate(review: &SavedReview) -> Result<(), String> {
    if review.version != VERSION {
        return Err(format!("unsupported saved review version: {}", review.version));
    }
    validate_stack(&review.stack)?;
    for path in &review.reviewed_paths {
        validate_relative_path(path)?;
    }
    let blank_ref = |r: &str| r.trim().is_empty();
    match &review.source {
        SavedReviewSource::Commits { base_ref, head_ref } if blank_ref(base_ref) || blank_ref(head_ref) => {
            Err("saved review commits need both refs".to_string())
        }
        SavedReviewSource::Patch { diff_text } if diff_text.trim().is_empty() => {
            Err("saved review patch is empty".to_string())
        }
        _ => Ok(()),
    }
}

fn checked_path(path: &str) -> Result<PathBuf, String> {
    let file = PathBuf::from(path);
    if !file.is_absolute() || !has_extension(&file) {
        return Err(format!("not an absolute *{EXTENSION} path: {path}"));
    }
    Ok(file)
}

fn has_extension(path: &Path) -> bool {
    path.file_name()
        .and_then(|name| name.to_str())
        .is_some_and(|name| name.ends_with(EXTENSION) && name.len() > EXTENSION.len())
}

#[cfg(test)]
mod tests;
