# Changelog

Changes to the `tag-ontology` package (library and CLI). The [CLI contract](https://github.com/NamhyeonKo/tag-ontology/blob/main/docs/cli.md) defines every command, field and exit code.

## Unreleased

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

Earlier versions are in the [commit history](https://github.com/NamhyeonKo/tag-ontology/commits/main).
