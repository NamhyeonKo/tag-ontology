# `@tag-ontology/ui`

[![npm](https://img.shields.io/npm/v/@tag-ontology/ui?logo=npm)](https://www.npmjs.com/package/@tag-ontology/ui)
[![License: Apache-2.0](https://img.shields.io/badge/license-Apache--2.0-blue.svg)](https://github.com/tag-ontology/tag-ontology/blob/main/LICENSE)

Shared browser graph views for the Tag Ontology ecosystem — powering both [Tag Ontology for Obsidian](https://github.com/tag-ontology/obsidian-tag-ontology) (desktop & mobile) and [Tag Ontology for VS Code](https://github.com/tag-ontology/vscode-tag-ontology). It renders the view models from [`tag-ontology/view`](https://www.npmjs.com/package/tag-ontology) and requires a DOM; for the core library and CLI alone, install `tag-ontology`.

Read the ecosystem [Philosophy](https://github.com/tag-ontology/tag-ontology/blob/main/docs/philosophy.md) to see why Tag Ontology indexes the concept map rather than document bodies.

```sh
npm install @tag-ontology/ui
```

## Entry Points

| Import | What it draws |
| --- | --- |
| `@tag-ontology/ui/graph2d` | `ForceGraph2DCanvas` — batched Canvas 2D force & tree graph with mobile touch/long-press |
| `@tag-ontology/ui/mindmap` | `MindMapCanvas` — interactive branch mind map with viewport culling |
| `@tag-ontology/ui/explorer` | `ExplorerGraphCanvas` — progressive card-based ontology explorer |
| `@tag-ontology/ui/graph3d` | `ForceGraph3DCanvas` — instanced Three.js WebGL 3D force graph |
| `@tag-ontology/ui/controls` | `GraphControls` 3-section settings panel, `GraphLegend`, and tag search suggest |
| `@tag-ontology/ui/adapter` | `GraphHostAdapter` interface and shared state types |
| `@tag-ontology/ui/styles.css` | Theme-variable stylesheet for all views and controls |

## Host Adapter

Each view takes a `GraphHostAdapter` for host-specific operations (rendering icons, tooltips, context menus, opening notes, and reading theme variables). Layout, physics, highlighting, labels, and touch handling live in this package.

```ts
import { ForceGraph2DCanvas } from '@tag-ontology/ui/graph2d';
import '@tag-ontology/ui/styles.css';

const graph = new ForceGraph2DCanvas(container, adapter, {
  onClickTag: (tag, double) => { /* select or expand */ },
  onOpenNote: path => { /* open the note */ },
});
graph.update({ model, base, settings, state });
// …
graph.destroy();
```

This package's own code never injects `<style>` elements or uses `new Function`; colors come from CSS variables so hosts theme the views from their stylesheet. Under a strict Content Security Policy (such as a VS Code webview), strip the runtime `styleInject` calls from `force-graph` and `cytoscape` when bundling, as the [VS Code extension build](https://github.com/tag-ontology/vscode-tag-ontology/blob/main/esbuild.config.mjs) does.

## Documentation

- [Philosophy](https://github.com/tag-ontology/tag-ontology/blob/main/docs/philosophy.md)
- [Core Repository (`tag-ontology`)](https://github.com/tag-ontology/tag-ontology)
- [Changelog](https://github.com/tag-ontology/tag-ontology/blob/main/packages/ui/CHANGELOG.md)

## License

[Apache-2.0](https://github.com/tag-ontology/tag-ontology/blob/main/LICENSE)
