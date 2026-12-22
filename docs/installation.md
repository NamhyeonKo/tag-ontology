# Installation Guide

This guide covers installing the `tag-ontology` core library / CLI and the `@tag-ontology/ui` shared browser graph engine.

## Requirements

- **Node.js:** `22.18.0` or later
- **Module format:** Pure ESM (`"type": "module"`). CommonJS projects can load the library via dynamic `import('tag-ontology')`.
- **Provenance:** Both packages are published to npm with [npm provenance](https://docs.npmjs.com/generating-provenance-statements).

## 1. Run the CLI Without Installing (`npx`)

Run one-off vault checks or queries directly with `npx`:

```sh
npx tag-ontology check --root /path/to/vault --json
```

To pin an exact version in CI or agent scripts:

```sh
npx --yes tag-ontology@0.7.0 check --root /path/to/vault --json
```

## 2. Install as a Project Dependency

### Core Library & CLI (`tag-ontology`)

```sh
npm install tag-ontology
```

### Shared Browser Graph Engine (`@tag-ontology/ui`)

Install `@tag-ontology/ui` when embedding the 2D, Tree, Mind map, 3D, or Ontology Explorer views in a web app, Obsidian plugin, or VS Code webview (requires a DOM):

```sh
npm install @tag-ontology/ui
```

## 3. Global CLI Installation

```sh
npm install -g tag-ontology
tag-ontology --version
```

## Updating

```sh
# Local project dependencies
npm install tag-ontology@latest @tag-ontology/ui@latest

# Global CLI
npm install -g tag-ontology@latest
```

## Verification

Confirm your Node version and CLI output:

```sh
node --version
npx tag-ontology --version
npx tag-ontology check --root /path/to/vault --json
```

See [Usage](usage.md) for library, UI, and CLI workflows, and [CLI & Dictionary Contract](cli.md) for the exact command and exit-code specification.
