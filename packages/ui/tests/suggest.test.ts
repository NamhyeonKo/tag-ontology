import assert from 'node:assert/strict';
import { test } from 'node:test';
import { isSubmitKey, nextIndex } from '../src/controls/suggest.ts';

test('isSubmitKey accepts non-composing Enter and rejects IME composition', () => {
  assert.equal(isSubmitKey({ key: 'Enter', isComposing: false }), true);
  assert.equal(isSubmitKey({ key: 'Enter', isComposing: true }), false);
  assert.equal(isSubmitKey({ key: 'Escape', isComposing: false }), false);
});

test('nextIndex wraps cleanly with ArrowDown/ArrowUp and handles empty lists', () => {
  assert.equal(nextIndex(-1, 3, 'ArrowDown'), 0);
  assert.equal(nextIndex(2, 3, 'ArrowDown'), 0);
  assert.equal(nextIndex(-1, 3, 'ArrowUp'), 2);
  assert.equal(nextIndex(0, 3, 'ArrowUp'), 2);
  assert.equal(nextIndex(1, 3, 'Enter'), 1);
  assert.equal(nextIndex(0, 0, 'ArrowDown'), -1);
});
