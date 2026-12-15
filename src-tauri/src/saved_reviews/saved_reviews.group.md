---
id: saved_reviews_backend
label: Saved Reviews Backend
color: "#7c3aed"
icon: archive
facades:
  - mod.rs
descriptionShort: Standalone *.codechart-review.json files (diff source + Review Stack) to reopen a review later
---

Lists, reads, writes (atomic) and deletes Saved Review files. Project copies live in `.codechart/reviews/`; exports can live anywhere but must keep the `.codechart-review.json` extension. Reuses `review_stacks` validation.
