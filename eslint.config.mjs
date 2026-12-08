import { defineConfig } from 'eslint/config';
import tseslint from 'typescript-eslint';
import { builtinModules } from 'node:module';

const purePaths = [...new Set(builtinModules.flatMap(name => [name, `node:${name}`])), 'obsidian', 'vscode'];

export default defineConfig([
  { ignores: ['dist/', 'node_modules/', '.npm-cache/', 'scripts/', 'eslint.config.mjs'] },
  { files: ['**/*.ts'], extends: tseslint.configs.strictTypeChecked,
    languageOptions: { parserOptions: { projectService: true, tsconfigRootDir: import.meta.dirname } },
    rules: {
      // Map/Record lookups are checked by the caller; dictionary edits deliberately delete dynamic keys.
      '@typescript-eslint/no-non-null-assertion': 'off',
      '@typescript-eslint/no-dynamic-delete': 'off',
      '@typescript-eslint/restrict-template-expressions': ['error', { allowNumber: true }],
    } },
  { files: ['tests/**/*.ts'], rules: {
    // node:test owns registered tests and reports their failures without awaiting each registration.
    '@typescript-eslint/no-floating-promises': ['error', { allowForKnownSafeCalls: [{ from: 'package', package: 'node', name: 'test' }] }],
  } },
  // Layers: cli -> vault -> core; view -> core. core and view stay free of Node, Obsidian and VS Code.
  { files: ['src/{core,vault,view}/**/*.ts'], rules: {
    'no-restricted-syntax': ['error', {
      selector: "ImportExpression, CallExpression[callee.name='require'], TSImportEqualsDeclaration",
      message: 'Use static imports so package layer boundaries can be checked.',
    }],
  } },
  { files: ['src/core/**/*.ts'], rules: {
    'no-restricted-imports': ['error', {
      paths: purePaths,
      patterns: ['**/vault', '**/vault/**', '**/cli', '**/cli/**', '**/view', '**/view/**'],
    }],
  } },
  // view: editor-shared code (plugin, VS Code webview). Same purity as core; it may import core.
  { files: ['src/view/**/*.ts'], rules: {
    'no-restricted-imports': ['error', {
      paths: purePaths,
      patterns: ['**/vault', '**/vault/**', '**/cli', '**/cli/**'],
    }],
  } },
  { files: ['src/vault/**/*.ts'], rules: {
    'no-restricted-imports': ['error', { paths: ['obsidian'], patterns: ['**/cli', '**/cli/**'] }],
  } },
]);
