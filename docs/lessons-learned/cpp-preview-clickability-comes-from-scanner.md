# C++ preview clickability comes from the definition scanner

Preview-frame identifiers become clickable only when their bare token text is
present in `combinedSymbolTargets`. For local and prefetched imported methods,
that target set is fed by `scanFunctionDefinitions`, not by the syntax
highlighter.

When C++ methods are not clickable, check whether the scanner recognizes the
definition shape before tuning token colors or member-access operators. Unreal
style definitions often put qualifiers after the parameter list, for example
`Class::Method(...) const` with the body brace on the next line; those trailing
qualifiers must still count as a definition.

Import edges point impl → header (`Foo.cpp` includes `Foo.h`), so a header
frame's "imports" never contain its own implementation, and the scanner skips
declarations (`void Tick();`). Header → body navigation therefore needs the
reverse edge filtered by stem (`implementationModules` in
`imported-symbol-resolver.ts`). Same-stem alone is not enough for Unreal: one
class is routinely split across `RexGameMode.cpp`, `RexGameModeSleep.cpp`,
`RexGameModeSavedBuildingLoad.cpp`, so match a stem **prefix** — and from those
split files take only `Owner::name` definitions whose owner the header exports,
or their namespaced helpers leak into the header's clickable set.

A "dead" navigation click may not be a resolution bug at all: check
`[data-frame-id]` count after the click. A tall document frame blocks every
adjacent placement, and the unclamped fallback opened the new frame past the
canvas edge, behind the inspector. Placement fallbacks must clamp into the
container. To drive a tiny L0 card's context menu in a playtest, right-click
outside its `[data-connection-toggle]` badge — the canvas ignores right-clicks
there, and at L0 the badge covers the card's center.
