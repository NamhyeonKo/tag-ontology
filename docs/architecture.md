# Architecture

`tag-ontology` is a two-package npm workspace designed around strict one-way dependencies so core dictionary rules run identically in Node.js, browsers, Obsidian, VS Code, and AI agent hosts.

## Ecosystem Dependency Direction

```text
obsidian-tag-ontology   vscode-tag-ontology   tag-ontology-wiki (TOW)
         │                       │                      │
         ├──────────┬────────────┘                      │ (CLI --json)
         ▼          ▼                                   ▼
   @tag-ontology/ui (DOM)                         tag-ontology (CLI)
         │                                              │
         ▼                                              ▼
   tag-ontology/view ────────────────────────────► tag-ontology (core)
```

- Nothing in this monorepo depends on any editor or agent host.
- Editors and skills depend on exact published versions of `tag-ontology` and `@tag-ontology/ui`.

## Internal Monorepo Layers

### `packages/tag-ontology` (`tag-ontology`)

```text
src/cli/*    →  src/vault/*  →  src/core/*
src/view/*   ─────────────────► src/core/*
```

- **`src/core/*` (`tag-ontology`):** Pure ontology model (`Ontology`), SKOS-style relations (`broader`, `related`, `aliases`, `facet`), validation, usage counting, and optimistic-concurrency planning (`planChanges`). Zero Node or DOM imports.
- **`src/vault/*` (`tag-ontology/vault`):** Node.js filesystem layer—reads dictionary files, scans Markdown frontmatter/body tags/wikilinks, merges `.tow/` overlay files, and performs atomic hash-checked writes.
- **`src/view/*` (`tag-ontology/view`):** Pure editor-agnostic view models for 2D Force/Tree, Mind map, 3D WebGL, Ontology Explorer, depth color palettes, node sizing, 6 focus modes, dictionary check sections, and 11-language i18n.
- **`src/cli/*` (`tag-ontology` bin):** Argument parsing and stable JSON stdout / exit codes documented in [`docs/cli.md`](cli.md).

### `packages/ui` (`@tag-ontology/ui`)

- Renders `tag-ontology/view` models onto the DOM across `./graph2d`, `./mindmap`, `./explorer`, `./graph3d`, and `./controls`, bridged to hosts through `./adapter` (`GraphHostAdapter`) and styled via CSS custom properties (`./styles.css`).
- ESLint enforces all layer import rules and `tsc` keeps DOM types strictly out of `packages/tag-ontology`.

For architectural trade-offs and historical rationale, see [Design Decisions](decisions.md).
