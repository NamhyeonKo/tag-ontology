# Frequently Asked Questions (FAQ)

## How is Tag Ontology different from vector RAG?

Vector RAG splits documents into chunks and embeds text for similarity search, losing document-level structure and concept hierarchy. Tag Ontology indexes only the **map** (concept tags, aliases, descriptions, and `broader` / `related` hierarchy) in plain JSON while leaving original Markdown files intact. See [Philosophy](philosophy.md).

## Can I use `tag-ontology` in the browser or edge runtimes without Node.js?

Yes. The default entry point (`tag-ontology`) and the view-model entry point (`tag-ontology/view`) have **zero** Node.js, filesystem, Obsidian, or DOM dependencies. Only `tag-ontology/vault` and the CLI require Node.js, and only `@tag-ontology/ui` requires a browser DOM.

## Why does `tag-ontology` require Node.js 22.18+?

Node 22.18+ provides stable ESM interoperability and native TypeScript type stripping used across the workspace and tests, keeping runtime dependencies minimal (only `yaml` for frontmatter parsing in `tag-ontology`).

## Why do `plan` and `apply` use a two-step hash check instead of direct edits?

Because the same dictionary file is shared by humans (Obsidian, VS Code) and AI agents (TOW, scripts). Requiring `--base sha256:...` guarantees that concurrent edits never silently overwrite each other.

## Why does `@tag-ontology/ui` require a `GraphHostAdapter`?

Different hosts (Obsidian desktop/mobile, VS Code webviews, standalone web apps) have different APIs for opening files, showing tooltips/context menus, rendering icons, and reading theme colors. Keeping host bindings behind `GraphHostAdapter` allows one shared graph engine to power every editor identically.

## Why do editors pin exact versions of `tag-ontology` and `@tag-ontology/ui`?

Pinning exact `X.Y.Z` versions ensures deterministic builds and guarantees that every rule, view model, and UI change is reviewed and tested in `tag-ontology` before reaching editors.
