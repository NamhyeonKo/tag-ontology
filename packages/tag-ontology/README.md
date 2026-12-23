# tag-ontology

[![npm](https://img.shields.io/npm/v/tag-ontology?logo=npm)](https://www.npmjs.com/package/tag-ontology)
[![Node](https://img.shields.io/node/v/tag-ontology?logo=nodedotjs)](https://www.npmjs.com/package/tag-ontology)
[![License: Apache-2.0](https://img.shields.io/badge/license-Apache--2.0-blue.svg)](https://github.com/tag-ontology/tag-ontology/blob/main/LICENSE)

**One index for people and AI to find the right book, not a snippet — core library, vault scanner, shared view models, and CLI for the Tag Ontology ecosystem.**

Tag Ontology indexes only the **map** (concept tags, aliases, descriptions, and `broader` / `related` hierarchy) in a human-readable JSON dictionary while leaving original Markdown notes untouched. This package is the shared core used by [Tag Ontology for Obsidian](https://github.com/tag-ontology/obsidian-tag-ontology), [Tag Ontology for VS Code](https://github.com/tag-ontology/vscode-tag-ontology), [TOW (`tag-ontology-wiki`)](https://github.com/tag-ontology/tag-ontology-wiki), and [`@tag-ontology/ui`](https://www.npmjs.com/package/@tag-ontology/ui).

Requires **Node.js 22.18 or later**. Pure ESM (CommonJS callers can use dynamic `import()`).

## Installation

```sh
npm install tag-ontology
npx tag-ontology check --root /path/to/vault --json
```

## Entry Points

| Import | Purpose |
| --- | --- |
| `tag-ontology` | Pure dictionary model (`Ontology`), `validate`, `usage`, `planChanges`, `isKebabName` (no filesystem or editor deps) |
| `tag-ontology/vault` | Node-only vault scanner (`scan`) and dictionary reader (`readDictionary`) |
| `tag-ontology/view` | Shared graph layout, focus, sizing, color palette, explorer card, and 11-language i18n view models |
| `tag-ontology` (CLI) | `check`, `scan`, `usage`, `show`, `suggest`, `subset`, `plan`, `apply`, `search-tags`, `search-docs` |

## Quick Example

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

## Documentation

- [Philosophy](https://github.com/tag-ontology/tag-ontology/blob/main/docs/philosophy.md)
- [Full CLI & Dictionary Contract](https://github.com/tag-ontology/tag-ontology/blob/main/docs/cli.md)
- [Browser UI Engine (`@tag-ontology/ui`)](https://www.npmjs.com/package/@tag-ontology/ui)
- [Changelog](https://github.com/tag-ontology/tag-ontology/blob/main/CHANGELOG.md)

## License

[Apache-2.0](https://github.com/tag-ontology/tag-ontology/blob/main/LICENSE)
