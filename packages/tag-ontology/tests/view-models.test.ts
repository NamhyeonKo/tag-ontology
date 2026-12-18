import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Ontology } from '../src/index.ts';
import {
  DEFAULT_VIEW_SETTINGS,
  buildGraph2D,
  buildGraph3D,
  buildMindMapData,
  computeCenterTransform,
  computeFitTransform,
  computeHighlight,
  explorerGroupCard,
  explorerNoteCard,
  explorerStatusLine,
  explorerTagCard,
  explorerTagMenuSpec,
  labelOpacity2D,
  linkColor3D,
  linkStyle2D,
  mindmapAncestorsToExpand,
  mixHex,
  nodeColor2D,
  sameShape2D,
  sameShape3D,
  vaultData,
  type GraphThemeColors,
} from '../src/view/index.ts';

const THEME: GraphThemeColors = {
  background: '#1e1e1e',
  note: '#b8b8b8',
  tag: '#55c26a',
  line: '#5a5a5a',
  text: '#dadada',
  accent: '#8b6cef',
};

const sampleModel = () => new Ontology({
  ai: { description: 'Artificial intelligence', broader: [], facet: 'domain' },
  ml: { description: 'Machine learning', broader: ['ai'], related: ['stats'] },
  dl: { description: 'Deep learning', broader: ['ml'] },
  stats: { description: 'Statistics', broader: [], facet: 'math' },
}, [
  { path: 'notes/Intro.md', tags: ['ai', 'ml'] },
  { path: 'notes/Deep.md', tags: ['dl'] },
]);

const sampleBase = () => vaultData([
  { path: 'notes/Intro.md', tags: ['ai', 'ml'], links: ['notes/Deep.md'] },
  { path: 'notes/Deep.md', tags: ['dl'], links: [] },
]);

test('buildGraph2D builds force and tree graphs and preserves node positions', () => {
  const model = sampleModel();
  const base = sampleBase();
  const force = buildGraph2D({
    model,
    base,
    settings: DEFAULT_VIEW_SETTINGS,
    state: {
      layout: 'force',
      expanded: ['ai'],
      showNotes: true,
      showRelated: true,
      filters: { search: '', orphans: true },
      display: DEFAULT_VIEW_SETTINGS.display3d,
    },
  });
  assert.ok(force.nodes.some(n => n.tag === 'ai'));
  assert.ok(force.nodes.some(n => n.tag === 'ml'));
  assert.ok(force.nodes.some(n => n.id === 'notes/Intro.md'));
  assert.ok(force.links.some(l => l.kind === 'broader'));

  const tree = buildGraph2D({
    model,
    base,
    settings: DEFAULT_VIEW_SETTINGS,
    state: {
      layout: 'tree',
      expanded: ['ai'],
      showNotes: true,
      showRelated: true,
      filters: { search: '', orphans: true },
      display: DEFAULT_VIEW_SETTINGS.display3d,
    },
  });
  assert.equal(tree.nodes.some(n => n.type !== 'tag'), false);
  assert.ok(tree.treeHome.size > 0);
  const byId = new Map(tree.nodes.map(n => [n.id, n]));
  assert.equal(sameShape2D('tree', byId, tree.links, 'tree', byId, tree.links), true);
  assert.equal(sameShape2D('tree', byId, tree.links, 'force', byId, tree.links), false);
});

test('computeFitTransform, computeCenterTransform, computeHighlight, colors and styles', () => {
  const fit = computeFitTransform(
    [{ x: -50, y: -30, radius: 8 }, { x: 50, y: 30, radius: 8 }],
    { width: 800, height: 600 },
    { top: 20, right: 20, bottom: 20, left: 20 },
  );
  assert.ok(fit && fit.zoom > 0);
  const center = computeCenterTransform(
    { x: 10, y: 20, radius: 8 },
    0.5,
    { width: 800, height: 600 },
    { top: 0, right: 0, bottom: 0, left: 0 },
  );
  assert.ok(center && center.zoom >= 1.15);
  assert.equal(mixHex('#000000', '#ffffff', 0.5), '#808080');
  assert.equal(labelOpacity2D(1, 0, true, false), 1);
  assert.equal(labelOpacity2D(0.2, 0, true, false), 1);
  assert.equal(labelOpacity2D(0.2, 0, false, true), 0);
  assert.equal(labelOpacity2D(1.5, 0, false, true), 0.15);

  const model = sampleModel();
  const built = buildGraph2D({
    model,
    base: sampleBase(),
    settings: { ...DEFAULT_VIEW_SETTINGS, focusMode: 'neighbors' },
    state: {
      layout: 'force',
      expanded: ['ai'],
      showNotes: false,
      showRelated: true,
      filters: { search: '', orphans: true },
      display: DEFAULT_VIEW_SETTINGS.display3d,
    },
  });
  const hl = computeHighlight({
    selectedTag: 'ai',
    links: built.links,
    base: built.base,
    data: built.data,
    resolved: built.resolved,
    model,
    settings: { ...DEFAULT_VIEW_SETTINGS, focusMode: 'neighbors' },
  });
  assert.equal(hl.center, '#ai');
  const aiNode = built.nodes.find(n => n.tag === 'ai')!;
  assert.equal(nodeColor2D(aiNode, hl, model, DEFAULT_VIEW_SETTINGS, THEME).fill, THEME.accent);
  const broaderLink = built.links.find(l => l.kind === 'broader')!;
  assert.equal(linkStyle2D(broaderLink, hl, false, 1, THEME).arrow, true);
});

test('buildGraph3D, buildMindMapData, and explorer card models work with NativeData', () => {
  const model = sampleModel();
  const base = sampleBase();
  const g3d = buildGraph3D({
    model,
    base,
    settings: DEFAULT_VIEW_SETTINGS,
    state: {
      expanded: ['ai'],
      showNotes: true,
      showRelated: true,
      filters: { search: '', orphans: true },
      display: DEFAULT_VIEW_SETTINGS.display3d,
    },
  });
  assert.ok(g3d.nodes.length >= 2);
  const map3d = new Map(g3d.nodes.map(n => [n.id, n]));
  assert.equal(sameShape3D(map3d, g3d.links, map3d, g3d.links), true);
  assert.equal(linkColor3D(g3d.links[0]!, { hovered: false }, THEME), THEME.line);

  const mm = buildMindMapData({
    model,
    base,
    settings: DEFAULT_VIEW_SETTINGS,
    root: 'ai',
    expanded: ['ai'],
    showRelated: true,
    selectedTag: 'ml',
  });
  assert.equal(mm.root, 'ai');
  assert.ok(mm.nodes.some(n => n.tag === 'ml'));
  assert.deepEqual(mindmapAncestorsToExpand(model, [], 'ai', 'dl').sort(), ['ai', 'ml']);

  const colors = { tag: '#55c26a', muted: '#999999', line: '#555555', card: '#222222', border: '#333333', text: '#eeeeee', accent: '#8b6cef' };
  const tagCard = explorerTagCard({ model, tag: 'ai', settings: DEFAULT_VIEW_SETTINGS, colors });
  assert.equal(tagCard.title, '#ai');
  const noteCard = explorerNoteCard('notes/Intro.md', 0, colors, 1000);
  assert.equal(noteCard.title, 'Intro');
  const groupCard = explorerGroupCard('ai', [{ path: 'notes/Intro.md', mtime: 0 }], colors, 1000);
  assert.equal(groupCard.stacked, true);
  const on = { tags: new Set(['ai']), notes: new Set<string>(), groups: new Set<string>() };
  assert.ok(explorerTagMenuSpec(model, 'ai', on).expansions.some(item => item.kind === 'children'));
  assert.ok(explorerStatusLine(on).length > 0);
});
