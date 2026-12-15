---
id: saved-review-client
label: Saved Review Client
color: "#7c3aed"
icon: archive
descriptionShort: IPC adapter for standalone *.codechart-review.json files + native open/save dialogs
---

Thin client over the `saved_reviews` Tauri commands (list / read / save project copy / export / delete) and the dialog plugin. Falls back to an in-memory implementation outside Tauri (tests, browser dev).
