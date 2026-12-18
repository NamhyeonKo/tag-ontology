import { defineConfig } from 'eslint/config';
import tseslint from 'typescript-eslint';
import { builtinModules } from 'node:module';

const purePaths = [...new Set(builtinModules.flatMap(name => [name, `node:${name}`])), 'obsidian', 'vscode'];

export default defineConfig([
  { ignores: ['dist/', 'packages/*/dist/', 'node_modules/', 'packages/*/node_modules/', '.npm-cache/', 'scripts/', 'packages/*/scripts/', 'eslint.config.mjs'] },
  {
    files: ['packages/*/src/**/*.ts', 'packages/*/tests/**/*.ts'],
    extends: tseslint.configs.strictTypeChecked,
    languageOptions: { parserOptions: { projectService: true, tsconfigRootDir: import.meta.dirname } },
    rules: {
      // Map/Record lookups are checked by the caller; dictionary edits deliberately delete dynamic keys.
      '@typescript-eslint/no-non-null-assertion': 'off',
      '@typescript-eslint/no-dynamic-delete': 'off',
      '@typescript-eslint/restrict-template-expressions': ['error', { allowNumber: true }],
    },
  },
  {
    files: ['packages/*/tests/**/*.ts'],
    rules: {
      // node:test owns registered tests and reports their failures without awaiting each registration.
      '@typescript-eslint/no-floating-promises': ['error', { allowForKnownSafeCalls: [{ from: 'package', package: 'node', name: 'test' }] }],
    },
  },
  // Core package layers: cli -> vault -> core; view -> core. core and view stay free of Node, Obsidian and VS Code.
  {
    files: ['packages/tag-ontology/src/{core,vault,view}/**/*.ts'],
    rules: {
      'no-restricted-syntax': ['error', {
        selector: "ImportExpression, CallExpression[callee.name='require'], TSImportEqualsDeclaration",
        message: 'Use static imports so package layer boundaries can be checked.',
      }],
    },
  },
  {
    files: ['packages/tag-ontology/src/core/**/*.ts'],
    rules: {
      'no-restricted-imports': ['error', {
        paths: purePaths,
        patterns: ['**/vault', '**/vault/**', '**/cli', '**/cli/**', '**/view', '**/view/**'],
      }],
    },
  },
  // view: editor-shared pure logic (plugin, VS Code webview, @tag-ontology/ui). Same purity as core; it may import core.
  {
    files: ['packages/tag-ontology/src/view/**/*.ts'],
    rules: {
      'no-restricted-imports': ['error', {
        paths: purePaths,
        patterns: ['**/vault', '**/vault/**', '**/cli', '**/cli/**'],
      }],
    },
  },
  {
    files: ['packages/tag-ontology/src/vault/**/*.ts'],
    rules: {
      'no-restricted-imports': ['error', { paths: ['obsidian'], patterns: ['**/cli', '**/cli/**'] }],
    },
  },
  // @tag-ontology/ui: browser-only visualization and UI components.
  // Forbids Node built-ins, obsidian, vscode, tag-ontology/vault, innerHTML/outerHTML, and runtime <style> creation (CSP + Obsidian review).
  {
    files: ['packages/ui/src/**/*.ts'],
    rules: {
      'no-restricted-imports': ['error', {
        paths: [...purePaths, 'tag-ontology/vault'],
      }],
      'no-restricted-syntax': ['error',
        {
          selector: "CallExpression[callee.name='require'], TSImportEqualsDeclaration",
          message: 'Use ESM imports in browser UI package.',
        },
        {
          selector: "AssignmentExpression[left.property.name='innerHTML'], AssignmentExpression[left.property.name='outerHTML']",
          message: 'Never assign innerHTML/outerHTML (Obsidian community review & XSS safety).',
        },
        {
          selector: "CallExpression[callee.property.name='createElement'][arguments.0.value='style']",
          message: 'Do not inject runtime <style> elements (VS Code webview CSP compliance).',
        },
      ],
    },
  },
]);
