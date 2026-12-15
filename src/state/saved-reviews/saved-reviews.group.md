---
id: saved-reviews
label: Saved Reviews State
color: "#7c3aed"
icon: archive
descriptionShort: Autosaves the active review as a standalone file and reopens saved reviews
---

`SavedReviewLibrary` writes the active diff's Review Stack + diff source + reviewed paths to `.codechart/reviews/` whenever any of them changes, lists those files, and reopens one (or any file picked from disk) by seeding the per-diff stores and re-applying its diff.
