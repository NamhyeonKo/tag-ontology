# Changelog

Changes to the `@tag-ontology/ui` package, the browser graph views shared by the Tag Ontology editors.

## Unreleased

## 0.1.5 — 2026-12-24

### Fixed

- **Graph center force:** Use Obsidian's nonlinear center-force slider in 2D and 3D. Built on `tag-ontology` `0.7.1`.

[Full changelog](https://github.com/tag-ontology/tag-ontology/compare/tag-ontology-ui-0.1.4...tag-ontology-ui-0.1.5)

## 0.1.4 — 2026-12-20

### Fixed

- **3D drag focus preservation:** Locked hover/focus highlighting onto the dragged node in 3D graph until release (across both drag-tension ON and OFF modes), matching 2D behavior so unfocused nodes stay dimmed while dragging.

### Changed & Performance

- **License:** Switched `@tag-ontology/ui` from MIT to **Apache-2.0** with a `NOTICE` file included in the published package (depends on `tag-ontology` `0.7.0`).

[Full changelog](https://github.com/tag-ontology/tag-ontology/compare/tag-ontology-ui-0.1.3...tag-ontology-ui-0.1.4)

## 0.1.3 — 2026-12-20

### Fixed

- **Light & community theme backgrounds:** Resolved arbitrary CSS theme expressions (`#fff`, `white`, `hsl(... calc(...))`, `oklch()`, `color-mix()`, `light-dark()`) via browser-computed probe fallback, guarded disconnected containers with `doc.body`, and added `.theme-light` / `.vscode-light` fallback palettes across 2D, 3D, and Explorer views.
- **3D zoomed-out focus labels:** Restricted forced zoomed-out labels in 3D graph to the active focused/hovered node (`isCenter`), matching 2D behavior so distant neighbors follow the text fade threshold.
- **2D focus draw order:** Reordered 2D batched rendering so unfocused (faded) nodes render behind highlighted edges while focused/center nodes remain on top, matching Obsidian's native Graph view.

[Full changelog](https://github.com/tag-ontology/tag-ontology/compare/tag-ontology-ui-0.1.2...tag-ontology-ui-0.1.3)

## 0.1.2 — 2026-12-18

### Added

- **Compact section-header reset icons.** Moved Display and Forces restore-defaults actions into compact `↺` icon buttons inside their section headers (keeping Filters' top-level reset) without collapsing sections on click.

### Changed & Performance

- **Mobile touch & GPU hardening.** Added 10px movement tolerance, multi-touch pinch cancellation, zoom-aware hit radius, and click suppression for 2D touch long-press menus; capped 3D WebGL `pixelRatio` at `2`; and declared `touch-action: none` on all four graph stages.

[Full changelog](https://github.com/tag-ontology/tag-ontology/compare/tag-ontology-ui-0.1.1...tag-ontology-ui-0.1.2)

## 0.1.1 — 2026-12-18

- No code changes. The first version published by the release workflow, with npm provenance; 0.1.0 was published by hand.

## 0.1.0 — 2026-12-18

- First release. Graph views for Tag Ontology editors, driven through a small `GraphHostAdapter` (icons, tooltips, context menus, theme, tag search):
  - `./graph2d`: 2D force graph on Canvas, with collision-aware physics, screen-space labels that fade with zoom, and hover and focus highlighting.
  - `./mindmap`, `./explorer`, `./graph3d`: mind map, ontology explorer and 3D graph.
  - `./controls`: graph settings panel (filters, display, forces, sizing and focus), depth legend and tag search suggest.
  - `./styles.css`: shared styles. Themes set the colors through CSS variables.
- Renders only the view models from `tag-ontology/view`; it depends on `tag-ontology` 0.6.0.
