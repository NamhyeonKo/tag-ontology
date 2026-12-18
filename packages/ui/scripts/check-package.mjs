// Inspect the packed @tag-ontology/ui tarball for valid ESM exports, types, and CSS output.
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('..', import.meta.url));
const temp = mkdtempSync(join(tmpdir(), 'tag-ontology-ui-package-'));
const cleanEnv = Object.fromEntries(Object.entries(process.env).filter(([k]) => k !== 'npm_config_workspace' && k !== 'npm_config_workspaces'));
const run = (command, args, cwd = root) => execFileSync(command, args, { cwd, env: cleanEnv, encoding: 'utf8', stdio: ['ignore', 'pipe', 'inherit'] });
try {
  const [pack] = JSON.parse(run('npm', ['pack', '--pack-destination', temp, '--json']));
  const tarball = join(temp, pack.filename);
  for (const expected of [
    'dist/index.js',
    'dist/index.d.ts',
    'dist/adapter.js',
    'dist/adapter.d.ts',
    'dist/graph2d/index.js',
    'dist/graph2d/index.d.ts',
    'dist/graph3d/index.js',
    'dist/graph3d/index.d.ts',
    'dist/mindmap/index.js',
    'dist/mindmap/index.d.ts',
    'dist/explorer/index.js',
    'dist/explorer/index.d.ts',
    'dist/controls/index.js',
    'dist/controls/index.d.ts',
    'dist/styles.css',
    'LICENSE',
  ]) {
    assert.ok(pack.files.some(file => file.path === expected), `missing ${expected} in tarball`);
  }
  assert.ok(!pack.files.some(file => /^(tests|node_modules)\//.test(file.path)));
  process.stdout.write(run('npm', ['exec', '--offline', '--', 'publint', tarball, '--strict']));
  process.stdout.write(run('npm', ['exec', '--offline', '--', 'attw', tarball, '--profile', 'esm-only', '--exclude-entrypoints', './styles.css']));
  console.log('Packed @tag-ontology/ui tarball checks passed.');
} finally {
  rmSync(temp, { recursive: true, force: true });
}
