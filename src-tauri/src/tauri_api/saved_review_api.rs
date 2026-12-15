// @Architecture(descriptionShort="Tauri commands for standalone Saved Review files")
use crate::saved_reviews::{self, SavedReview, SavedReviewSummary};

#[tauri::command(async)]
pub fn list_saved_reviews(root: String) -> Result<Vec<SavedReviewSummary>, String> {
    saved_reviews::list_saved_reviews(&root)
}

#[tauri::command(async)]
pub fn read_saved_review(path: String) -> Result<SavedReview, String> {
    saved_reviews::read_saved_review(&path)
}

#[tauri::command(async)]
pub fn save_project_review(root: String, key: String, review: SavedReview) -> Result<String, String> {
    saved_reviews::save_project_review(&root, &key, &review)
}

#[tauri::command(async)]
pub fn write_saved_review(path: String, review: SavedReview) -> Result<(), String> {
    saved_reviews::write_saved_review(&path, &review)
}

#[tauri::command(async)]
pub fn delete_saved_review(path: String) -> Result<(), String> {
    saved_reviews::delete_saved_review(&path)
}
