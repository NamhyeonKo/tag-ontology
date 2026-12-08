import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import { OverlayError, overlayIssues, readOverlay } from '../src/vault/index.ts';

function tempRoot(t: { after: (fn: () => void) => void }): string {
  const root = mkdtempSync(join(tmpdir(), 'tag-ontology-overlay-'));
  t.after(() => { rmSync(root, { recursive: true, force: true }); });
  return root;
}

test('readOverlay merges files in order, normalizes tags and strips one leading ./', t => {
  const root = tempRoot(t);
  writeFileSync(join(root, 'a.json'), JSON.stringify({ 'docs/A.md': { tags: ['#rag', ' rag '] } }));
  writeFileSync(join(root, 'b.json'), JSON.stringify({ './docs/A.md': { tags: ['ai'] } }));
  assert.deepEqual([...readOverlay(root, ['a.json', 'b.json'])], [['docs/A.md', ['rag', 'ai']]]);
});

test('readOverlay throws OverlayError, not a CLI error, for invalid JSON, shapes and paths', t => {
  const root = tempRoot(t);
  let n = 0;
  const write = (body: string) => {
    const file = join(root, `bad-${n++}.json`);
    writeFileSync(file, body);
    return file;
  };
  for (const body of ['{', '[]', '{"../x.md":{"tags":[]}}', '{"/abs.md":{"tags":[]}}', '{"a.md":{"tags":"x"}}']) {
    assert.throws(
      () => readOverlay(root, [write(body)]),
      (e: unknown) => e instanceof OverlayError && e.constructor === OverlayError,
    );
  }
});

test('readOverlay lets a missing file fail with its system error', t => {
  const root = tempRoot(t);
  assert.throws(
    () => readOverlay(root, ['absent.json']),
    (e: unknown) => !(e instanceof OverlayError) && (e as NodeJS.ErrnoException).code === 'ENOENT',
  );
});

test('overlayIssues warns only for keys whose exact-case file is missing', t => {
  const root = tempRoot(t);
  mkdirSync(join(root, 'docs'));
  writeFileSync(join(root, 'docs/A.md'), '');
  const overlay = new Map<string, string[]>([['docs/A.md', []], ['docs/a.md', []], ['docs/Gone.md', []]]);
  assert.deepEqual(overlayIssues(root, overlay, new Set()).map(i => i.path), ['docs/a.md', 'docs/Gone.md']);
});
