# Contributing to tag-ontology

Thank you for helping with `tag-ontology`, the library and CLI behind the [Tag Ontology Obsidian plugin](https://github.com/NamhyeonKo/obsidian-tag-ontology) and the [TOW agent skills](https://github.com/NamhyeonKo/tag-ontology-wiki). By participating, you agree to the [Code of Conduct](CODE_OF_CONDUCT.md).

Report bugs and feature requests in [issues](https://github.com/NamhyeonKo/tag-ontology/issues). Report plugin issues in the plugin's repository.

## Development setup

Requires Node.js 22.18.0 or later (tests use native TypeScript type stripping) and npm 10 or later.

```sh
git clone https://github.com/NamhyeonKo/tag-ontology.git
cd tag-ontology
npm ci
npm run build
node dist/cli/main.js check --root /path/to/vault
```

The source has three layers, and imports only go one way: `cli → vault → core`. `src/core` uses no Node or Obsidian API, so any host can run it. `src/vault` reads files. `src/cli` parses arguments and prints. `npm run lint` enforces the boundaries.

To try a change in the plugin or another project before it is published, link the checkout:

```sh
npm run build
cd ../obsidian-tag-ontology && npm link ../tag-ontology
```

## Checks

Run these before opening a pull request. CI runs them on Node 22.18.0 and 24.

```sh
npm run lint            # 0 errors
npm test
npm run build
npm run check:package   # inspect and install the actual npm tarball
```

## Pull requests

1. Branch from `dev` and target `dev`. `main` holds released versions.
2. Keep each pull request to one change.
3. Write commit messages and pull request titles in [Conventional Commits](https://www.conventionalcommits.org/en/v1.0.0/).
4. A change to a command, a JSON field or an exit code updates [`docs/cli.md`](docs/cli.md), the versioned CLI contract, in the same pull request. Add a line under `## Unreleased` in [`CHANGELOG.md`](CHANGELOG.md).

Contributions are licensed under the [MIT License](LICENSE).

## Releasing to npm

### Authentication

The package publishes through [npm trusted publishing](https://docs.npmjs.com/trusted-publishers/) (OIDC). The repository holds no npm token. The trusted publisher on npmjs.com has these values:

- Publisher: GitHub Actions
- Organization/user: `NamhyeonKo`
- Repository: `tag-ontology`
- Workflow filename: `publish-package.yml`
- Environment: empty
- Allowed actions: `npm publish`

`repository.url` in `package.json` must match this repository, and the repository must be public for npm to record provenance. A new or replaced trusted publisher must publish successfully within two days, or it expires.

### Publish a version

1. On a branch from `dev`, run `npm version X.Y.Z --no-git-tag-version` and move the `## Unreleased` changelog entries under `## X.Y.Z — YYYY-MM-DD`. Merge it into `dev` after the checks pass.
2. Open a pull request from `dev` into `main` and merge it with a merge commit.
3. Confirm `npm run check:package` passes and inspect `npm publish --access public --dry-run`.
4. Tag the merge commit on `main` and push the tag:

   ```sh
   git tag tag-ontology-X.Y.Z origin/main
   git push origin tag-ontology-X.Y.Z
   ```

The [publish workflow](.github/workflows/publish-package.yml) runs the checks on Node 22.18.0 and 24, verifies that the tag matches the package version, rebuilds, and runs `npm publish --access public --provenance`.

### Publish a prerelease

1. Follow step 1 above with version `X.Y.Z-next.N` and merge it into `dev`.
2. Do not merge `dev` into `main` (`main` keeps full releases only).
3. Confirm `npm run check:package` passes and inspect `npm publish --access public --tag next --dry-run`.
4. Tag the merge commit on `dev` and push the tag:

   ```sh
   git tag tag-ontology-X.Y.Z-next.N origin/dev
   git push origin tag-ontology-X.Y.Z-next.N
   ```

The workflow detects the `-` in `X.Y.Z-next.N` and publishes with `--tag next`. In addition to the checks below, verify `latest` did not change:

```sh
npm view tag-ontology dist-tags --json --prefer-online
```

### Verify the registry result

```sh
npm view tag-ontology@X.Y.Z version _npmUser dist.integrity --json --prefer-online
npm install tag-ontology@X.Y.Z --prefer-online   # in an empty folder
npx --no-install tag-ontology --version
npm audit signatures
```

`--prefer-online` matters right after a release, because the local npm cache may still hold the metadata from before it. `npm audit signatures` should report a verified attestation from this repository's workflow.

If publishing fails, keep the tag at the same reviewed commit, fix the npm configuration and rerun the failed workflow. Never publish a different source under the same version. npm shows the README from the published tarball, so README changes reach the npm page only with the next version.
