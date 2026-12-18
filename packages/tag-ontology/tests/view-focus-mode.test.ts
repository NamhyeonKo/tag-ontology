import assert from 'node:assert/strict';
import test from 'node:test';
import { Ontology, type Note } from '../src/index.ts';
import { buildLayer, type NativeData } from '../src/view/layer.ts';
import { setLocale, t } from '../src/view/i18n/index.ts';
import { SUPPORTED_LOCALES } from '../src/view/i18n/types.ts';
import {
  FOCUS_MODES,
  focusFlagsFromMode,
  focusIdsForMode,
  focusLinkTone,
  focusModeFromLegacy,
} from '../src/view/focus-mode.ts';

function createFixture() {
  const raw = {
    ai: { description: 'AI', aliases: [], broader: [] },
    llm: { description: 'LLM', aliases: [], broader: ['ai'] },
    lora: { description: 'LoRA', aliases: [], broader: ['llm'] },
    ml: { description: 'ML', aliases: [], broader: [], related: ['ai'] },
    other: { description: 'Other', aliases: [], broader: [] },
  };
  const notes: Note[] = [
    { path: 'direct.md', tags: ['ai'] },
    { path: 'child.md', tags: ['llm'] },
    { path: 'grandchild.md', tags: ['lora'] },
    { path: 'ml.md', tags: ['ml'] },
    { path: 'other.md', tags: ['other'] },
  ];
  const model = new Ontology(raw, notes);
  const base: NativeData = {
    nodes: {
      'direct.md': { type: '', links: { '#ai': true } },
      'child.md': { type: '', links: { '#llm': true } },
      'grandchild.md': { type: '', links: { '#lora': true } },
      'ml.md': { type: '', links: { '#ml': true } },
      'other.md': { type: '', links: { '#other': true } },
      '#ai': { type: 'tag', links: {} },
      '#llm': { type: 'tag', links: {} },
      '#lora': { type: 'tag', links: {} },
      '#ml': { type: 'tag', links: {} },
      '#other': { type: 'tag', links: {} },
    },
    numLinks: 5,
  };
  return { model, base };
}

test('focusModeFromLegacy and focusFlagsFromMode map legacy flags and all 6 modes', () => {
  for (const mode of FOCUS_MODES) {
    const flags = focusFlagsFromMode(mode);
    const expected = mode === 'branch+direct-notes' ? 'branch+notes' : mode;
    assert.equal(focusModeFromLegacy(flags), expected);
  }
  assert.equal(focusModeFromLegacy({ focus: false, focusDescendants: true, focusNotes: true }), 'off');
  assert.equal(focusModeFromLegacy({ focus: true, focusDescendants: false, focusNotes: false }), 'neighbors');
  assert.equal(focusModeFromLegacy({ focus: true, focusDescendants: true, focusNotes: false }), 'branch');
  assert.equal(focusModeFromLegacy({ focus: true, focusDescendants: false, focusNotes: true }), 'direct+notes');
  assert.equal(focusModeFromLegacy({ focus: true, focusDescendants: true, focusNotes: true }), 'branch+notes');
});

test('focusIdsForMode handles off, neighbors, branch, direct+notes (no collapsed rollup leak), and branch+notes', () => {
  const { model, base } = createFixture();

  // Expanded ai + llm so #ai, #llm, #lora, #ml are visible.
  const expanded = new Set(['ai', 'llm']);
  const expandedLayer = buildLayer(base, model, { expanded, showNotes: true, showRelated: true });

  assert.equal(
    focusIdsForMode({ model, base, layered: expandedLayer.data, resolved: expandedLayer.resolved, tag: 'ai', mode: 'off' }),
    undefined,
  );

  // neighbors: #ai + direct child #llm + related #ml; excludes deeper #lora and all notes.
  assert.deepEqual(
    focusIdsForMode({ model, base, layered: expandedLayer.data, resolved: expandedLayer.resolved, tag: 'ai', mode: 'neighbors' }),
    new Set(['#ai', '#llm', '#ml']),
  );

  // branch: #ai + all visible descendants (#llm, #lora) + related #ml; excludes all notes.
  assert.deepEqual(
    focusIdsForMode({ model, base, layered: expandedLayer.data, resolved: expandedLayer.resolved, tag: 'ai', mode: 'branch' }),
    new Set(['#ai', '#llm', '#lora', '#ml']),
  );

  // direct+notes when expanded: neighbors + direct.md only.
  assert.deepEqual(
    focusIdsForMode({ model, base, layered: expandedLayer.data, resolved: expandedLayer.resolved, tag: 'ai', mode: 'direct+notes' }),
    new Set(['#ai', '#llm', '#ml', 'direct.md']),
  );

  // branch+direct-notes when expanded: branch (#ai, #llm, #lora, #ml) + direct.md only.
  assert.deepEqual(
    focusIdsForMode({ model, base, layered: expandedLayer.data, resolved: expandedLayer.resolved, tag: 'ai', mode: 'branch+direct-notes' }),
    new Set(['#ai', '#llm', '#lora', '#ml', 'direct.md']),
  );

  // branch+notes when expanded: branch + direct.md, child.md, grandchild.md.
  assert.deepEqual(
    focusIdsForMode({ model, base, layered: expandedLayer.data, resolved: expandedLayer.resolved, tag: 'ai', mode: 'branch+notes' }),
    new Set(['#ai', '#llm', '#lora', '#ml', 'direct.md', 'child.md', 'grandchild.md']),
  );

  // Collapsed #ai: child.md and grandchild.md roll up onto #ai in layered,
  // yet direct+notes and branch+direct-notes must ONLY include direct.md (no collapsed rollup leak!).
  const collapsedLayer = buildLayer(base, model, { expanded: new Set(), showNotes: true, showRelated: true });
  assert.deepEqual(
    focusIdsForMode({ model, base, layered: collapsedLayer.data, resolved: collapsedLayer.resolved, tag: 'ai', mode: 'neighbors' }),
    new Set(['#ai', '#ml']),
  );
  assert.deepEqual(
    focusIdsForMode({ model, base, layered: collapsedLayer.data, resolved: collapsedLayer.resolved, tag: 'ai', mode: 'direct+notes' }),
    new Set(['#ai', '#ml', 'direct.md']),
  );
  assert.deepEqual(
    focusIdsForMode({ model, base, layered: collapsedLayer.data, resolved: collapsedLayer.resolved, tag: 'ai', mode: 'branch+direct-notes' }),
    new Set(['#ai', '#ml', 'direct.md']),
  );
  assert.deepEqual(
    focusIdsForMode({ model, base, layered: collapsedLayer.data, resolved: collapsedLayer.resolved, tag: 'ai', mode: 'branch+notes' }),
    new Set(['#ai', '#ml', 'direct.md', 'child.md', 'grandchild.md']),
  );
});

test('focusIdsForMode supports tag -> note link direction in base and layered', () => {
  const raw = { ai: { description: 'AI', aliases: [], broader: [] } };
  const model = new Ontology(raw, [{ path: 'reverse.md', tags: ['ai'] }]);
  const base: NativeData = {
    nodes: {
      'reverse.md': { type: '', links: {} },
      '#ai': { type: 'tag', links: { 'reverse.md': true } },
    },
    numLinks: 1,
  };
  const layer = buildLayer(base, model, { expanded: new Set(), showNotes: true, showRelated: false });
  assert.deepEqual(
    focusIdsForMode({ model, base, layered: layer.data, resolved: layer.resolved, tag: 'ai', mode: 'direct+notes' }),
    new Set(['#ai', 'reverse.md']),
  );
  assert.deepEqual(
    focusIdsForMode({ model, base, layered: layer.data, resolved: layer.resolved, tag: 'ai', mode: 'branch+notes' }),
    new Set(['#ai', 'reverse.md']),
  );
});

test('focusLinkTone fades edges whose unfocused endpoint is not in lit even when touching center', () => {
  const lit = new Set(['#ai', '#ml']);

  // Regression: note.md -> #ai when notes are NOT in lit must be faded, NOT accented.
  assert.equal(focusLinkTone('note.md', '#ai', { center: '#ai', lit, hovered: false }), 'faded');
  assert.equal(focusLinkTone('#ai', 'note.md', { center: '#ai', lit, hovered: false }), 'faded');

  // Both endpoints in lit -> accent (even when not directly touching center).
  assert.equal(focusLinkTone('#ai', '#ml', { center: '#ai', lit, hovered: false }), 'accent');
  assert.equal(focusLinkTone('#llm', '#ml', { center: '#ai', lit: new Set(['#ai', '#llm', '#ml']), hovered: false }), 'accent');

  // Hovered mode highlights all edges touching hovered center, fading others.
  assert.equal(focusLinkTone('note.md', '#ai', { center: '#ai', lit, hovered: true }), 'accent');
  assert.equal(focusLinkTone('#llm', '#ml', { center: '#ai', lit, hovered: true }), 'faded');

  // No lit set -> normal.
  assert.equal(focusLinkTone('note.md', '#ai', { hovered: false }), 'normal');
});

test('focus mode i18n keys are localized in all 11 locales', () => {
  try {
    const keys = [
      'settings.focus.mode.name',
      'settings.focus.mode.desc',
      'settings.focus.mode.off',
      'settings.focus.mode.neighbors',
      'settings.focus.mode.directNotes',
      'settings.focus.mode.branch',
      'settings.focus.mode.branchDirectNotes',
      'settings.focus.mode.branchNotes',
    ] as const;
    for (const locale of SUPPORTED_LOCALES) {
      setLocale(locale);
      for (const key of keys) {
        assert.ok(t(key).length > 0, `${locale}.${key}`);
      }
    }
    setLocale('ko');
    assert.equal(t('settings.focus.mode.off'), '끔');
    assert.equal(t('settings.focus.mode.neighbors'), '인접 태그');
    assert.equal(t('settings.focus.mode.directNotes'), '인접 태그 + 인접 노트');
    assert.equal(t('settings.focus.mode.branch'), '하위 태그');
    assert.equal(t('settings.focus.mode.branchDirectNotes'), '하위 태그 + 인접 노트');
    assert.equal(t('settings.focus.mode.branchNotes'), '하위 태그 + 하위 노트');
  } finally {
    setLocale('en');
  }
});
