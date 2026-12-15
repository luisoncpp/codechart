# Architecture Docs

Canonical technical guides — the single source of truth for each subsystem's design, data model, and behavior rules.

Covers only what's already implemented. For architecture docs of not implemented yet, check `docs/plans`

| File | Subsystem | Notes |
|------|-----------|-------|
| [contract.md](./contract.md) | `ProjectGraph` contract + `ProjectGraphBuilder` invariants | The IPC data shape; golden-fixture North Star |
| [cli.md](./cli.md) | `codechart-cli` (`parse` / `groups` / `analyze` / `check` / `impact` / `mcp` / `help`) | Debug dump vs CI diagnostic gate |
| [language-adapter.md](./language-adapter.md) | `LanguageAdapter` seam (TS adapter) + `semantic_comments` | One file → `ParsedModule`; `@Architecture` parsing |
| [config-grouping.md](./config-grouping.md) | `project_config` (`*.group.md`) + `grouping` (`resolve_groups`) | Files + config → nested group tree, facades, configErrors |
| [unreal-config.md](./unreal-config.md) | project config + `unreal_config` + Settings/View Unreal filters | Project-local editor, C++ include paths, generated-file hiding, engine exclusion, plugin hiding |
| [references-analysis.md](./references-analysis.md) | `references` (`resolve_references`) + `diagnostics` + `analysis` (`analyze_project`) | Imports → edges + diagnostics; full backend pipeline → golden `ProjectGraph` |
| [layout.md](./layout.md) | `domain/layout` (`LayoutEngine` + `ElkLayoutEngine`) | `ProjectGraph` → `LayoutedGraph` (absolute nested boxes) via elkjs; deterministic |
| [graph-canvas.md](./graph-canvas.md) | `domain/projection` (RF view model + diff-overlay stamping) + `features/graph_canvas` (React Flow) + `inspection_panel` + session selection/layout | `ProjectGraph` + layout → rendered map (sample aesthetic) + selection-driven inspection; also the **domain layering table** (graph → layout/diff → projection, one-way) |
| [wiki-links.md](./wiki-links.md) | `wiki_links/` + preview-frame open | `[[path]]` / `[[path#Section]]` in comments and docs → preview; `@Section` / ATX fragments |
| [shell-client.md](./shell-client.md) | `ipc/shell-client` | Open a module in the configured editor or reveal it in the OS explorer via Tauri opener plugin |
| [unity-prefabs.md](./unity-prefabs.md) | `unity_assets` + `unity_prefab` adapter + `references::unity` | `.prefab` YAML → script/nested-prefab soft edges; serialized fields as `exportedSymbols` |
| [review-notes.md](./review-notes.md) | project-local Review Notes | Versioned persistence, reconciliation, inline notes, badges, and sidebar navigation |
| [diff-reviews.md](./diff-reviews.md) | project-local Diff Reviews | Per-diff reviewed-file checkmarks: identity, reconciliation, canvas toggles, and progress checklist |
| [diff-notes.md](./diff-notes.md) | Diff Notes | Read-only markdown explanations consumed from `#` marker lines in pasted diffs |
| [project-search.md](./project-search.md) | `search` (Rust) + `project_search` find bar | Ctrl+Shift+F content search, Ctrl+P file search, and Search ▾ exported-symbol search; match navigation via `focusOn` |
| [help-menu.md](./help-menu.md) | `help_menu` | Toolbar Help dropdown menu and rendered Markdown documentation modals with Copy for LLMs |
| [playtest-mcp.md](./playtest-mcp.md) | `playtest_mcp` + dev playtest bridge | Node 24 MCP server driving the real Tauri WebView2 app over CDP for assistant playtesting and screenshots |
| [review-stack-mcp.md](./review-stack-mcp.md) | `review_stacks` + `diff_impact` + `mcp_bridge` + `mcp_server` + `review_stack` | Stdio MCP server built into `codechart.exe --mcp`, loopback MCP bridge, persisted Change Stack cohorts/findings, topological layering, and blast radius |
| [saved-reviews.md](./saved-reviews.md) | `saved_reviews` + `saved-review-client` + `state/saved-reviews` + Saved reviews tab | Autosaved standalone `*.codechart-review.json` (diff source + Review Stack + checkmarks); reopen / export / import |
