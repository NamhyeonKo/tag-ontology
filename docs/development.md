# Development Guide

This guide covers building, testing, and developing the `tag-ontology` monorepo locally. For PR rules and the npm OIDC release procedure, see [CONTRIBUTING.md](../CONTRIBUTING.md).

## Prerequisites

- **Node.js:** `22.18.0` or later (unit tests use native TypeScript type stripping)
- **npm:** `10` or later

## Workspace Layout & Layer Boundaries

The repository is an npm workspace containing two published packages:

| Package | Path | Layer Rule |
| --- | --- | --- |
| `tag-ontology` | `packages/tag-ontology` | `cli → vault → core` and `view → core`. `src/core` and `src/view` have zero Node, Obsidian, VS Code, or DOM imports. |
| `@tag-ontology/ui` | `packages/ui` | Depends on `tag-ontology/view` and DOM APIs only; zero Node, Obsidian, or VS Code imports. |

`npm run lint` enforces all layer boundaries, and `npm run typecheck` keeps DOM types out of `tag-ontology`.

## Setup & Verification

```sh
git clone https://github.com/tag-ontology/tag-ontology.git
cd tag-ontology
npm ci
npm run build
```

Run the full check suite (mirrors CI on Node 22.18.0 and 24):

```sh
npm run lint            # ESLint + layer boundary rules (0 errors)
npm run typecheck       # TypeScript checks across both packages
npm test                # Native Node unit tests across both packages
npm run build           # Compile dist/ and copy UI styles
npm run check:package   # Pack & verify real npm tarballs (publint + attw)
```

Run the local CLI directly against any vault:

```sh
node packages/tag-ontology/dist/cli/main.js check --root /path/to/vault --json
```

## Testing Unreleased Changes in Sibling Editors

Core rules, view models, and UI renderer changes always land in `tag-ontology` first. To try an unreleased checkout inside sibling editor repositories (`obsidian-tag-ontology` or `vscode-tag-ontology`):

```sh
npm run build
cd ../obsidian-tag-ontology
npm link ../tag-ontology/packages/tag-ontology ../tag-ontology/packages/ui --no-save
```

When finished, restore pinned published versions with `npm ci` in the editor repository. Never commit a lockfile pointing at a local link.

## Keeping Contracts in Sync

- Any change to a CLI command, flag, JSON output field, or exit code must update [`docs/cli.md`](cli.md) in the same pull request.
- Record user-visible changes under `## Unreleased` in the relevant package changelog (`packages/tag-ontology/CHANGELOG.md` or `packages/ui/CHANGELOG.md`).
- For release tagging (`tag-ontology-X.Y.Z`, `tag-ontology-ui-X.Y.Z`) and npm Trusted Publishing, follow [CONTRIBUTING.md](../CONTRIBUTING.md#releasing-to-npm).
