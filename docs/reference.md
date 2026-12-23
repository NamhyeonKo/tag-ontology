# Reference: Package Exports, View Models & CLI

Overview reference for both npm packages in this monorepo (`tag-ontology` and `@tag-ontology/ui`). For the exhaustive, versioned CLI specification, JSON output schemas, note-parsing rules, and exit codes, see the authoritative [CLI & Dictionary Contract](cli.md).

## `tag-ontology` Package Entry Points

| Import | Environment | Exports & Responsibility |
| --- | --- | --- |
| `tag-ontology` | Pure JS (Node, Browser, Workers) | `Ontology`, dictionary normalization & lookup, `validate`, `usage`, `planChanges`, dictionary path discovery (`locations`), kebab-case checks. Zero filesystem or DOM dependencies. |
| `tag-ontology/vault` | Node.js `>=22.18` | `readDictionary`, `scan`, frontmatter/body tag extraction, link resolution, `.tow/` overlay reading, safe tag rewrite helpers. |
| `tag-ontology/view` | Pure JS (Editor / Browser hosts) | Hierarchy depth computation, depth color palettes, 2D/3D/Mind map/Explorer view-model builders, focus mode highlighting, node sizing, search filters, dictionary check sections, and 11-language i18n (`en`, `ko`, `ja`, `zh-CN`, `zh-TW`, `es`, `fr`, `de`, `pt-BR`, `ru`, `it`). |
| `tag-ontology` (CLI bin) | Node.js `>=22.18` | Commands: `check`, `scan`, `usage`, `show`, `suggest`, `subset`, `plan`, `apply`, `search-tags`, `search-docs`. |

## `@tag-ontology/ui` Package Entry Points

Requires a browser DOM; renders models from `tag-ontology/view`.

| Import | Primary Exports & Responsibility |
| --- | --- |
| `@tag-ontology/ui/graph2d` | `ForceGraph2DCanvas` — batched Canvas 2D force, vertical tree, and horizontal tree renderer with mobile touch/pinch/long-press |
| `@tag-ontology/ui/mindmap` | `MindMapCanvas` — interactive branch mind map with viewport culling |
| `@tag-ontology/ui/explorer` | `ExplorerGraphCanvas` — progressive card-based ontology explorer |
| `@tag-ontology/ui/graph3d` | `ForceGraph3DCanvas` — instanced Three.js WebGL 3D force graph with depth fog and camera flight |
| `@tag-ontology/ui/controls` | `GraphControls` 3-section settings panel (**Filters**, **Display**, **Forces**), `GraphLegend`, and tag search suggest |
| `@tag-ontology/ui/adapter` | `GraphHostAdapter` interface and shared host state types |
| `@tag-ontology/ui/styles.css` | CSS custom-property stylesheet shared by all views and controls |

## Dictionary File Discovery Order

When `--dictionary` is not passed explicitly, `tag-ontology` resolves the dictionary file inside a root directory in this order:

1. `tow/tag-dictionary.json` (Obsidian vaults; sync-safe visible folder)
2. `.tow/tag-dictionary.json` (code repositories; keeps project docs clean)
3. `Tag-Dictionary.json` (legacy root fallback)

## Authoritative Specifications

- **[CLI & Dictionary Contract](cli.md)** — Every CLI subcommand, flag, JSON output schema, validation rule, note-parsing rule, and exit code.
- **[Philosophy](philosophy.md)** — “One index for people and AI to find the right book, not a snippet”: the core idea and five design principles.
- **[Design Decisions](decisions.md)** — Architectural decisions, repository boundaries, and trade-offs.
