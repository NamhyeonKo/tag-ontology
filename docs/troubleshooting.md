# Troubleshooting Guide

Common errors and solutions when using `tag-ontology` (CLI & library) or `@tag-ontology/ui`. For exact CLI exit codes and JSON fields, see [CLI & Dictionary Contract](cli.md).

## Node.js Version or ESM Import Errors

- **Symptom:** `SyntaxError`, unsupported engine warning, or `ERR_REQUIRE_ESM`.
- **Cause:** `tag-ontology` and `@tag-ontology/ui` require **Node.js `22.18.0` or later** and ship as pure ESM (`"type": "module"`).
- **Fix:**
  1. Upgrade Node.js to `22.18+` (or Node `24`).
  2. In CommonJS projects, load the package with `const core = await import('tag-ontology');` instead of `require()`.

## `apply` Fails with Exit Code `3` (Stale Base Hash)

- **Symptom:** `npx tag-ontology apply … --base sha256:…` exits with code `3` and leaves the file untouched.
- **Cause:** The dictionary file changed on disk between `plan` and `apply`.
- **Fix:** Re-run `npx tag-ontology plan changes.json --root /path/to/vault --json` to inspect the updated diff and fresh SHA-256 hash, then re-run `apply` with the new `--base`.

## `check` or `apply --strict` Fails with Exit Code `1`

- **Cause:** The dictionary contains validation errors (such as cycles in `broader`, dangling targets, duplicate aliases) or—under `--strict`—warnings.
- **Fix:** Run `npx tag-ontology check --root /path/to/vault --json` and inspect each issue's `code`, `severity`, and `tag` fields. See [CLI & Dictionary Contract](cli.md) for the complete list of issue codes.

## `--tags-file` Overlay Key Reported Missing

- **Cause:** Overlay keys are matched with exact relative path casing; leading `./` is stripped, while `..` segments or case mismatches are flagged as missing.
- **Fix:** Verify the overlay JSON key matches the exact relative file path and casing on disk.

## Strict CSP Violation When Bundling `@tag-ontology/ui`

- **Symptom:** Browser or webview CSP blocks an inline `<style>` element inside `force-graph` or `cytoscape`.
- **Cause:** `@tag-ontology/ui` itself never injects `<style>` tags or uses `new Function`, but upstream graph dependencies may include a `styleInject` helper.
- **Fix:** Strip runtime `styleInject` calls during bundling and load `@tag-ontology/ui/styles.css` as a static stylesheet (see [vscode-tag-ontology's `esbuild.config.mjs`](https://github.com/tag-ontology/vscode-tag-ontology/blob/main/esbuild.config.mjs)).
