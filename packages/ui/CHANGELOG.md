# Changelog

Changes to the `@tag-ontology/ui` package, the browser graph views shared by the Tag Ontology editors.

## Unreleased

## 0.1.2 — 2026-12-18

### Added

- **Compact section-header reset icons.** Moved Display and Forces restore-defaults actions into compact `↺` icon buttons inside their section headers (keeping Filters' top-level reset) without collapsing sections on click.

### Changed & Performance

- **Mobile touch & GPU hardening.** Added 10px movement tolerance, multi-touch pinch cancellation, zoom-aware hit radius, and click suppression for 2D touch long-press menus; capped 3D WebGL `pixelRatio` at `2`; and declared `touch-action: none` on all four graph stages.

[Full changelog](https://github.com/NamhyeonKo/tag-ontology/compare/tag-ontology-ui-0.1.1...tag-ontology-ui-0.1.2)

## 0.1.1 — 2026-12-18

- No code changes. The first version published by the release workflow, with npm provenance; 0.1.0 was published by hand.

## 0.1.0 — 2026-12-18

- First release. Graph views for Tag Ontology editors, driven through a small `GraphHostAdapter` (icons, tooltips, context menus, theme, tag search):
  - `./graph2d`: 2D force graph on Canvas, with collision-aware physics, screen-space labels that fade with zoom, and hover and focus highlighting.
  - `./mindmap`, `./explorer`, `./graph3d`: mind map, ontology explorer and 3D graph.
  - `./controls`: graph settings panel (filters, display, forces, sizing and focus), depth legend and tag search suggest.
  - `./styles.css`: shared styles. Themes set the colors through CSS variables.
- Renders only the view models from `tag-ontology/view`; it depends on `tag-ontology` 0.6.0.
