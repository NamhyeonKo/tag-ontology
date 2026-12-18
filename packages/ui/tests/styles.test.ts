import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';

const css = readFileSync(new URL('../src/styles.css', import.meta.url), 'utf8');

test('shared styles hide header reset/close buttons when controls panel is closed', () => {
  assert.match(
    css,
    /\.tag-ontology-graph-controls\.is-close\s+\.graph-controls-button\.mod-reset[\s\S]*?display:\s*none/,
  );
  assert.match(
    css,
    /\.tag-ontology-graph-controls\.is-close\s+\.graph-controls-button\.mod-close[\s\S]*?display:\s*none/,
  );
});

test('shared styles set touch-action: none on all four graph stages for mobile gestures', () => {
  for (const stage of [
    '.tag-ontology-2d-stage',
    '.tag-ontology-3d-stage',
    '.tag-ontology-mindmap-stage',
    '.tag-ontology-explorer-stage',
  ]) {
    const pattern = new RegExp(`\\${stage}\\s*\\{[^}]*touch-action:\\s*none`, 'm');
    assert.match(css, pattern, `${stage} must declare touch-action: none`);
  }
});

test('shared styles include section header reset icon and drop legacy full-width 3d reset rules', () => {
  assert.match(css, /\.tag-ontology-graph-controls\s+\.tag-ontology-section-reset\s*\{/);
  assert.doesNotMatch(css, /\.tag-ontology-3d-reset\b/);
});

test('shared styles remain CSP-safe with no external URLs or :has() selectors', () => {
  assert.doesNotMatch(css, /url\(\s*['"]?https?:/i);
  assert.doesNotMatch(css, /:has\(/);
});
