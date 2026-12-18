# `@tag-ontology/ui`

Browser graph views shared by the Tag Ontology editors: the [Obsidian plugin](https://github.com/NamhyeonKo/obsidian-tag-ontology) and the [VS Code extension](https://github.com/NamhyeonKo/vscode-tag-ontology). It draws the view models of [`tag-ontology/view`](https://www.npmjs.com/package/tag-ontology) and needs a DOM; for the library and CLI alone, use `tag-ontology`.

```sh
npm install @tag-ontology/ui
```

## Entry points

| Import | What it draws |
| --- | --- |
| `@tag-ontology/ui/graph2d` | `ForceGraph2DCanvas`, the 2D force graph on Canvas |
| `@tag-ontology/ui/mindmap` | `MindMapCanvas`, the mind map |
| `@tag-ontology/ui/explorer` | `ExplorerGraphCanvas`, the ontology explorer |
| `@tag-ontology/ui/graph3d` | `ForceGraph3DCanvas`, the 3D graph (three.js) |
| `@tag-ontology/ui/controls` | `GraphControls` settings panel, `GraphLegend`, tag search suggest |
| `@tag-ontology/ui/adapter` | `GraphHostAdapter` and the shared state types |
| `@tag-ontology/ui/styles.css` | The styles for all of the above |

## Host adapter

Each view takes a `GraphHostAdapter`: the few things only the editor can do, such as rendering an icon, showing a context menu, opening a note, and reading theme colors. Everything else, including layout, physics, highlighting and labels, stays in this package.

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

This package's own code never injects `<style>` elements or uses `new Function`; colors come from CSS variables, so a host themes the views from its stylesheet. Two dependencies, `force-graph` and `cytoscape`, insert a small stylesheet at runtime. Under a strict Content Security Policy, such as a VS Code webview's, remove those calls when bundling, as the [VS Code extension's build](https://github.com/NamhyeonKo/vscode-tag-ontology/blob/main/esbuild.config.mjs) does.

## License

[MIT](LICENSE)
