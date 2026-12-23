# Changelog

Changes to the `tag-ontology` package (library and CLI). The [CLI contract](https://github.com/tag-ontology/tag-ontology/blob/main/docs/cli.md) defines every command, field and exit code.

## Unreleased

### Added

- **Document search (experimental):** `search-tags` finds tags by name, alias or description, and `search-docs` finds notes by tag expression, words, title, type, path or body text. Both read the files as they are, with no index and no embeddings, and return frontmatter instead of text. The library exports `DocumentSearch`, and `readNotes` from `tag-ontology/vault`.

### Changed & Performance

- **Opening a large dictionary:** building `Ontology` checks only for errors and no longer computes warnings it then drops. `validate()` takes `errorsOnly` for the same.

### Fixed

- **Graph center force default:** Match the default strength of Obsidian's built-in Graph view.

## 0.7.0 — 2026-12-20

Adds safe Markdown note tag rewriting to the shared core/vault/view layers and switches the ecosystem license to Apache-2.0.

### Added

- **Safe Markdown note tag rewriter (`rewriteNoteTag`, `findBodyTagSpans`):** Added pure note tag span extraction and rewriting to `tag-ontology/vault` and `tag-ontology/view`—rewriting YAML frontmatter `tags` (preserving comments, formatting, `#` prefix, and deduplicating) and body inline `#tag` tokens (protecting code blocks, math, links, HTML, slash tags, BOM, and CRLF/LF).
- **11-language UI strings:** Added localized labels and notices for opt-in note tag updates on rename and Dictionary check quick actions.

### Changed & Performance

- **License:** Switched `tag-ontology` from MIT to **Apache-2.0** with a `NOTICE` file included in the published package.

[Full changelog](https://github.com/tag-ontology/tag-ontology/compare/tag-ontology-0.6.1...tag-ontology-0.7.0)

## 0.6.1 — 2026-12-20

### Fixed

- **CSS color parsing:** Extended `cssColorToHex()` to parse 3/4/8-digit hex (`#fff`, `#abc8`, `#11223380`) and `color(srgb r g b)` strings used by modern themes and computed styles.
- **3D zoomed-out focus labels:** Added `isCenter` support to `computeLabelOpacity3D()` so only the active focused/hovered node stays visible when zoomed far out while lit neighbors follow the distance fade threshold.

[Full changelog](https://github.com/tag-ontology/tag-ontology/compare/tag-ontology-0.6.0...tag-ontology-0.6.1)

## 0.6.0 — 2026-12-18

- `tag-ontology/view` adds the editor-shared view models moved out of the VS Code extension: 2D graph (`buildGraph2D`, `computeHighlight`, `labelOpacity2D`, `computeFitTransform`, `GraphMode`, …), 3D graph (`buildGraph3D`, `computeHighlight3D`, `computeFlyDestination`, …), mind map (`buildMindMapData`, `computeMindMapBright`, `mindmapAncestorsToExpand`) and explorer cards (`explorerTagCard`, `explorerNoteCard`, `explorerStatusLine`, …). The [`@tag-ontology/ui`](https://www.npmjs.com/package/@tag-ontology/ui) package draws them.
- Default view settings change: `nodeSize`, `linkThickness` and `labelSize` default to 1 (was 0.8), `tagSizeMode` to `cumulative` (was `visible`) and `tagSizeBasis` to `tag` (was `tag+link`). Saved settings keep their values.
- New UI strings in all 11 languages: `views.graph2dTitle` and `settings.views.integrateCoreGraph.name`/`.desc`.
- The source moved to `packages/tag-ontology` in a workspace with `@tag-ontology/ui`. The published entry points (`.`, `./vault`, `./view`), the CLI and its contract are unchanged.

## 0.5.0 — 2026-12-14

- `tag-ontology/view` adds shared tag/note node sizing (`computeTagWeights`, `isDefaultTagSizing`, `TagSizeMode`, `TagSizeBasis`) and unified 6-option Focus mode (`focusIdsForMode`, `focusModeFromLegacy`, `focusFlagsFromMode`, `FocusMode`) with `ViewSettings` persistence/migration and 11-language UI strings.
- `linkTone` in `tag-ontology/view` now fades non-hovered links whose endpoint is outside `lit` even when touching `center`, and accents all links whose endpoints are both inside `lit`.

## 0.4.1 — 2026-12-09

- Share the empty dictionary sidebar guide across editors in all 11 supported languages.

## 0.4.0 — 2026-12-09

- Releases 0.4.0-next.1 on `latest` with no further changes.
- New `tag-ontology/view` entry point with the editor-shared graph, layout, color, i18n and settings code from the Obsidian plugin, under the same names.
- `tag-ontology/vault` exports `readOverlay` and `overlayIssues`, the `--tags-file` reader, with `OverlayError` for malformed files. CLI output and exit codes are unchanged.
- `writeDictionary` takes `{ eol: '\r\n' }` to write CRLF line endings; the default stays LF.
- `scan` reports each note's `links`: wikilink and relative Markdown link targets in the body. The library adds `resolveLink`, which finds the note a target names by Obsidian's rules (docs/cli.md lists where it differs).

## 0.4.0-next.1 — 2026-12-08

- Prerelease on the `next` dist-tag for the plugin and the VS Code extension; `latest` stays 0.3.3.
- New `tag-ontology/view` entry point with the editor-shared graph, layout, color, i18n and settings code from the Obsidian plugin, under the same names.
- `tag-ontology/vault` exports `readOverlay` and `overlayIssues`, the `--tags-file` reader, with `OverlayError` for malformed files. CLI output and exit codes are unchanged.
- `writeDictionary` takes `{ eol: '\r\n' }` to write CRLF line endings; the default stays LF.
- `scan` reports each note's `links`: wikilink and relative Markdown link targets in the body. The library adds `resolveLink`, which finds the note a target names by Obsidian's rules (docs/cli.md lists where it differs).

## 0.3.3 — 2026-12-08

- `Ontology.related()` answers from an index built once, instead of scanning the dictionary on every call. New `Ontology.tagsOf(path)` returns a note's registered tags in dictionary order.
- The package moved from `packages/tag-ontology` in the Obsidian plugin repository to its own repository, with its history.

## 0.3.2 — 2026-11-12

- `add` writes `facet` after `related`, as in hand-written entries and edits. Values and validation are unchanged.

## 0.3.1 — 2026-11-11

- `suggest` shortens a term with no match one character at a time, down to three characters, so a misspelled tag still gets suggestions in one run. The JSON output adds `matched`: the term the suggestions came from, or `null`.

## 0.3.0 — 2026-11-11

- New `suggest <term>` command with `--limit`, using the same ranking as the plugin's sidebar search.
- `facet` can be set, changed or removed through the `draft` of `add` and `edit` changes.
- Without `--dictionary`, the CLI uses the first dictionary it finds: `tow/tag-dictionary.json`, `.tow/tag-dictionary.json`, then `Tag-Dictionary.json`. The library exports this order as `DICTIONARY_LOCATIONS` and `findDictionary`.

## 0.2.1 — 2026-11-11

- Exports `isKebabName` for the kebab-case tag name option.

Earlier versions are in the [commit history](https://github.com/tag-ontology/tag-ontology/commits/main).
