import assert from 'node:assert/strict';
import { join } from 'node:path';
import { test } from 'node:test';
import { ESLint } from 'eslint';

test('package layers reject Node, Obsidian and reverse imports, including dynamic imports and require', async () => {
  const lint = new ESLint();
  const cases: [string, string, string][] = [
    ['core/dictionary.ts', "import fs from 'node:fs'; export { fs };", 'no-restricted-imports'],
    ['core/dictionary.ts', "import fs from 'fs'; export { fs };", 'no-restricted-imports'],
    ['core/dictionary.ts', "import { Plugin } from 'obsidian'; export { Plugin };", 'no-restricted-imports'],
    ['core/dictionary.ts', "export { scan } from '../vault/index.ts';", 'no-restricted-imports'],
    ['core/dictionary.ts', "export const load = () => import('node:fs');", 'no-restricted-syntax'],
    ['core/dictionary.ts', "export const load = () => import('../vault/index.ts');", 'no-restricted-syntax'],
    ['core/dictionary.ts', "export const fs = require('node:fs');", 'no-restricted-syntax'],
    ['vault/scan.ts', "export { UsageError } from '../cli/arguments.ts';", 'no-restricted-imports'],
    ['vault/scan.ts', "export const load = () => import('../cli/arguments.ts');", 'no-restricted-syntax'],
    ['view/index.ts', "import fs from 'node:fs'; export { fs };", 'no-restricted-imports'],
    ['view/index.ts', "import { Plugin } from 'obsidian'; export { Plugin };", 'no-restricted-imports'],
    ['view/index.ts', "import { window } from 'vscode'; export { window };", 'no-restricted-imports'],
    ['view/index.ts', "export { scan } from '../vault/index.ts';", 'no-restricted-imports'],
    ['view/index.ts', "export const load = () => import('node:fs');", 'no-restricted-syntax'],
    ['core/dictionary.ts', "export { buildLayer } from '../view/index.ts';", 'no-restricted-imports'],
    ['core/dictionary.ts', "import { window } from 'vscode'; export { window };", 'no-restricted-imports'],
  ];
  for (const [file, source, rule] of cases) {
    const [result] = await lint.lintText(source, { filePath: join('src', file) });
    assert.ok(result?.messages.some(message => message.ruleId === rule), `${file}: ${source}`);
  }
});

test('view may import core', async () => {
  const lint = new ESLint();
  const [result] = await lint.lintText("export { Ontology } from '../core/ontology.ts';", {
    filePath: join('src', 'view/index.ts'),
  });
  assert.ok(!result?.messages.some(message => message.fatal));
  assert.ok(!result?.messages.some(message => message.ruleId === 'no-restricted-imports'));
});
