import assert from 'node:assert/strict';
import { test } from 'node:test';
import { DEFAULT_GRAPH_THEME, readDefaultGraphTheme } from '../src/adapter.ts';

test('readDefaultGraphTheme falls back cleanly without a browser window', () => {
  const result = readDefaultGraphTheme({} as Document);
  assert.deepEqual(result.colors, DEFAULT_GRAPH_THEME);
  assert.equal(result.font, 'sans-serif');
});
