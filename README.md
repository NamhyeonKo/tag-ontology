<p align="center">
  <img src="assets/icon.png" alt="tag-ontology" width="128" height="128">
</p>

# tag-ontology

[![npm](https://img.shields.io/npm/v/tag-ontology?logo=npm)](https://www.npmjs.com/package/tag-ontology)
[![npm ui](https://img.shields.io/npm/v/@tag-ontology/ui?logo=npm&label=%40tag-ontology%2Fui)](https://www.npmjs.com/package/@tag-ontology/ui)
[![CI](https://github.com/tag-ontology/tag-ontology/actions/workflows/ci.yml/badge.svg)](https://github.com/tag-ontology/tag-ontology/actions/workflows/ci.yml)
[![Node](https://img.shields.io/node/v/tag-ontology?logo=nodedotjs)](https://www.npmjs.com/package/tag-ontology)
[![License: Apache-2.0](https://img.shields.io/badge/license-Apache--2.0-blue.svg)](LICENSE)

**One index for people and AI to find the right book, not a snippet — shared core library, CLI, and browser graph UI for the Tag Ontology ecosystem.**

## Why Tag Ontology?

Instead of chunking and embedding document bodies, Tag Ontology indexes only the **map**—concept tags, aliases, descriptions, and their `broader` / `related` hierarchy—while leaving original Markdown notes untouched. Like the index at the back of a textbook, one human-readable JSON dictionary lets **humans** visually explore and organize knowledge and lets **AI agents** navigate documents deterministically. Read the full [Philosophy](docs/philosophy.md).

## Role in the Ecosystem

`tag-ontology` is the **single source of truth** for dictionary rules, vault scanning, graph view models, and shared browser graph renderers. Every editor and agent skill builds on exact published versions of these packages so the same query and hierarchy behave identically everywhere.

| Repository | Role |
| --- | --- |
| **[`tag-ontology`](https://github.com/tag-ontology/tag-ontology)** *(this repo)* | **Shared core, CLI, and browser UI engine (`tag-ontology` + `@tag-ontology/ui`)** |
| [`obsidian-tag-ontology`](https://github.com/tag-ontology/obsidian-tag-ontology) | Obsidian plugin (desktop & mobile) for vault tag management and interactive graphs |
| [`vscode-tag-ontology`](https://github.com/tag-ontology/vscode-tag-ontology) | VS Code / Open VSX extension for project docs and connected Obsidian vaults |
| [`tag-ontology-wiki`](https://github.com/tag-ontology/tag-ontology-wiki) | TOW agent skills for Claude Code, Codex, and Google Antigravity |

## Packages

| Package | Exports | npm |
| --- | --- | --- |
| [`tag-ontology`](packages/tag-ontology) | Core ontology model & validation (`.`), vault scanner (`./vault`), shared graph view models & i18n (`./view`), and CLI (`tag-ontology`) | [`tag-ontology`](https://www.npmjs.com/package/tag-ontology) |
| [`@tag-ontology/ui`](packages/ui) | Shared browser graph views (`./graph2d`, `./mindmap`, `./explorer`, `./graph3d`), settings panel & depth legend (`./controls`), host adapter (`./adapter`), and stylesheet (`./styles.css`) | [`@tag-ontology/ui`](https://www.npmjs.com/package/@tag-ontology/ui) |

Requires **Node.js 22.18 or later**. Both packages are ESM (CommonJS callers can use dynamic `import()`) and published with [npm provenance](https://docs.npmjs.com/generating-provenance-statements).

## Quick Start

### CLI

```sh
npm install tag-ontology
npx tag-ontology check --root /path/to/vault --json
npx tag-ontology usage --root /path/to/vault --json
npx tag-ontology show machine-learning --notes --root /path/to/vault --json
```

Safe edits use two-step optimistic concurrency (`plan` returns the current hash; `apply` writes only if unchanged, never editing note files):

```sh
npx tag-ontology plan changes.json --root /path/to/vault --json
npx tag-ontology apply changes.json --root /path/to/vault --base sha256:... --json
```

### Library

```js
import { Ontology, validate } from 'tag-ontology';

const dictionary = {
  ai: { description: 'Artificial intelligence', broader: [] },
  'machine-learning': { description: 'Learning from data', broader: ['ai'] },
};
const issues = validate(dictionary, { names: 'kebab' });
const model = new Ontology(dictionary, [
  { path: 'Notes/Training.md', tags: ['machine-learning'] },
]);
console.log(issues); // []
console.log(model.notesFor('ai', true)); // ['Notes/Training.md']
```

Node-only vault scanning is under `tag-ontology/vault` (`readDictionary`, `scan`), and shared browser graph components are under `@tag-ontology/ui` (see [`packages/ui/README.md`](packages/ui/README.md)).

## Documentation

| Document | Contents |
| --- | --- |
| [Installation](docs/installation.md) | Node 22.18+ requirements, `npx`, npm installation for `tag-ontology` and `@tag-ontology/ui` |
| [Usage](docs/usage.md) | CLI workflows, Core & Vault library examples, and embedding `@tag-ontology/ui` |
| [Reference](docs/reference.md) | Complete entry points for `tag-ontology` and `@tag-ontology/ui`, plus dictionary discovery order |
| [Troubleshooting](docs/troubleshooting.md) | Node/ESM issues, stale base hashes, overlay paths, and strict CSP bundling |
| [FAQ](docs/faq.md) | Vector RAG comparison, browser usage, two-step concurrency, and `GraphHostAdapter` |
| [Architecture](docs/architecture.md) | Ecosystem dependency graph and strict one-way monorepo layers |
| [Development](docs/development.md) | Local checks, tarball verification, and linking into sibling editors |
| [CLI & Dictionary Contract](docs/cli.md) | Authoritative specification for every CLI command, JSON schema, exit code, and note-parsing rule |
| [Philosophy](docs/philosophy.md) | “One index for people and AI to find the right book, not a snippet”: why, and the 5 core principles |
| [Design Decisions](docs/decisions.md) | Architectural decisions and trade-offs |
| [Changelog (Core)](CHANGELOG.md) · [Changelog (UI)](packages/ui/CHANGELOG.md) | Release history for both npm packages |
| [Contributing](CONTRIBUTING.md) | PR rules and npm OIDC release workflow |

## License

[Apache-2.0](LICENSE).
