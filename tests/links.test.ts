import assert from 'node:assert/strict';
import test from 'node:test';
import { resolveLink } from '../src/vault/index.ts';

const paths = ['A.md', 'docs/A.md', 'docs/sub/B.md', 'notes/B.md', 'x/y/B.md', 'docs/Note.md', 'z/b.md'];

test('an exact vault path wins, with or without .md', () => {
  assert.equal(resolveLink(paths, 'docs/sub/B.md', 'docs/A.md'), 'docs/A.md');
  assert.equal(resolveLink(paths, 'docs/sub/B.md', 'docs/A'), 'docs/A.md');
});

test('a path relative to the linking note is tried next, and only it for ./ and ../', () => {
  assert.equal(resolveLink(paths, 'docs/sub/B.md', '../Note.md'), 'docs/Note.md');
  assert.equal(resolveLink(paths, 'docs/x.md', 'sub/B.md'), 'docs/sub/B.md');
  assert.equal(resolveLink(paths, 'docs/x.md', './A.md'), 'docs/A.md');
  assert.equal(resolveLink(paths, 'x.md', './docs/A'), 'docs/A.md');
  assert.equal(resolveLink(paths, 'q.md', './Note'), null);
});

test('otherwise the shortest path with that name, ties in sort order, ignoring case', () => {
  assert.equal(resolveLink(paths, 'q.md', 'B'), 'z/b.md'); // z/b.md (6) < notes/B.md (10)
  assert.equal(resolveLink(paths, 'q.md', 'sub/B'), 'docs/sub/B.md');
  assert.equal(resolveLink(paths, 'q.md', 'Note'), 'docs/Note.md');
  assert.equal(resolveLink(['b/Same.md', 'a/Same.md'], 'q.md', 'Same'), 'a/Same.md');
});

test('no match, an empty target or a path above the root gives null', () => {
  assert.equal(resolveLink(paths, 'q.md', 'Missing'), null);
  assert.equal(resolveLink(paths, 'q.md', ''), null);
  assert.equal(resolveLink(paths, 'docs/q.md', '../../A.md'), null);
  assert.equal(resolveLink(paths, 'q.md', 'pic.png'), null);
  assert.equal(resolveLink(paths, 'docs/q.md', '/A.md'), null);
});
