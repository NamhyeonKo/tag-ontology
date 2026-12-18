import assert from 'node:assert/strict';
import { join } from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { ESLint } from 'eslint';

const repoRoot = fileURLToPath(new URL('../../..', import.meta.url));

test('package layers reject Node, Obsidian and reverse imports, including dynamic imports and require', async () => {
  const lint = new ESLint({ cwd: repoRoot });
  const cases: [string, string, string][] = [
    ['packages/tag-ontology/src/core/dictionary.ts', "import fs from 'node:fs'; export { fs };", 'no-restricted-imports'],
    ['packages/tag-ontology/src/core/dictionary.ts', "import fs from 'fs'; export { fs };", 'no-restricted-imports'],
    ['packages/tag-ontology/src/core/dictionary.ts', "import { Plugin } from 'obsidian'; export { Plugin };", 'no-restricted-imports'],
    ['packages/tag-ontology/src/core/dictionary.ts', "export { scan } from '../vault/index.ts';", 'no-restricted-imports'],
    ['packages/tag-ontology/src/core/dictionary.ts', "export const load = () => import('node:fs');", 'no-restricted-syntax'],
    ['packages/tag-ontology/src/core/dictionary.ts', "export const load = () => import('../vault/index.ts');", 'no-restricted-syntax'],
    ['packages/tag-ontology/src/core/dictionary.ts', "export const fs = require('node:fs');", 'no-restricted-syntax'],
    ['packages/tag-ontology/src/vault/scan.ts', "export { UsageError } from '../cli/arguments.ts';", 'no-restricted-imports'],
    ['packages/tag-ontology/src/vault/scan.ts', "export const load = () => import('../cli/arguments.ts');", 'no-restricted-syntax'],
    ['packages/tag-ontology/src/view/index.ts', "import fs from 'node:fs'; export { fs };", 'no-restricted-imports'],
    ['packages/tag-ontology/src/view/index.ts', "import { Plugin } from 'obsidian'; export { Plugin };", 'no-restricted-imports'],
    ['packages/tag-ontology/src/view/index.ts', "import { window } from 'vscode'; export { window };", 'no-restricted-imports'],
    ['packages/tag-ontology/src/view/index.ts', "export { scan } from '../vault/index.ts';", 'no-restricted-imports'],
    ['packages/tag-ontology/src/view/index.ts', "export const load = () => import('node:fs');", 'no-restricted-syntax'],
    ['packages/tag-ontology/src/core/dictionary.ts', "export { buildLayer } from '../view/index.ts';", 'no-restricted-imports'],
    ['packages/tag-ontology/src/core/dictionary.ts', "import { window } from 'vscode'; export { window };", 'no-restricted-imports'],
    ['packages/ui/src/adapter.ts', "import fs from 'node:fs'; export { fs };", 'no-restricted-imports'],
    ['packages/ui/src/adapter.ts', "import { Plugin } from 'obsidian'; export { Plugin };", 'no-restricted-imports'],
    ['packages/ui/src/adapter.ts', "import { window } from 'vscode'; export { window };", 'no-restricted-imports'],
    ['packages/ui/src/adapter.ts', "import { scan } from 'tag-ontology/vault'; export { scan };", 'no-restricted-imports'],
    ['packages/ui/src/adapter.ts', 'export function bad(el: HTMLElement) { el.innerHTML = "<b>x</b>"; }', 'no-restricted-syntax'],
    ['packages/ui/src/adapter.ts', 'export function badStyle(doc: Document) { return doc.createElement("style"); }', 'no-restricted-syntax'],
  ];
  for (const [file, source, rule] of cases) {
    const [result] = await lint.lintText(source, { filePath: join(repoRoot, file) });
    assert.ok(result?.messages.some(message => message.ruleId === rule), `${file}: ${source}`);
  }
});

test('view may import core', async () => {
  const lint = new ESLint({ cwd: repoRoot });
  const [result] = await lint.lintText("export { Ontology } from '../core/ontology.ts';", {
    filePath: join(repoRoot, 'packages/tag-ontology/src/view/index.ts'),
  });
  assert.ok(!result?.messages.some(message => message.fatal));
  assert.ok(!result?.messages.some(message => message.ruleId === 'no-restricted-imports'));
});
