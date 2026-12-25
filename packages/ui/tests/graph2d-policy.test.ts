import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { DEFAULT_VIEW_SETTINGS, computeLabelOpacity3D, labelOpacity2D } from 'tag-ontology/view';
import { centerForceStrength } from '../src/center-force.ts';

const graph2dSrc = readFileSync(new URL('../src/graph2d/renderer.ts', import.meta.url), 'utf8');
const graph3dSrc = readFileSync(new URL('../src/graph3d/renderer.ts', import.meta.url), 'utf8');
const mindmapSrc = readFileSync(new URL('../src/mindmap/renderer.ts', import.meta.url), 'utf8');

test('center force follows the Obsidian slider curve', () => {
  assert.equal(centerForceStrength(0), 0);
  assert.ok(Math.abs(centerForceStrength(0.52) - 0.1007) < 0.0001);
  assert.ok(Math.abs(centerForceStrength(0.75) - 0.3093) < 0.0001);
  assert.equal(centerForceStrength(1), 1);
  assert.ok(Math.abs(centerForceStrength(DEFAULT_VIEW_SETTINGS.forces3d.center) - 0.1) < 1e-12);
});

test('labelOpacity2D shows zoomed-out label only for the focused/hovered center node', () => {
  const zoomedOutScale = 0.2;
  const threshold = 0;
  assert.equal(labelOpacity2D(zoomedOutScale, threshold, true, false), 1, 'center node stays visible when zoomed out');
  assert.equal(labelOpacity2D(zoomedOutScale, threshold, false, false), 0, 'lit neighbor follows zoom threshold');
  assert.equal(labelOpacity2D(zoomedOutScale, threshold, false, true), 0, 'faded node stays hidden when zoomed out');
});

test('ForceGraph2DCanvas passes only hlCenter as isCenter to labelOpacity2D', () => {
  assert.match(graph2dSrc, /const isCenter = node\.id === hlCenter;/);
  assert.match(graph2dSrc, /labelOpacity2D\(globalScale, threshold, isCenter, faded\)/);
});

test('ForceGraph2DCanvas guards mobile long-press with movement tolerance, multi-touch cancel, and click suppression', () => {
  assert.match(graph2dSrc, /if \(!event\.isPrimary\) \{\s*this\.clearLongPress\(\);/);
  assert.match(graph2dSrc, /Math\.hypot\(event\.clientX - origin\.x, event\.clientY - origin\.y\) > 10/);
  assert.match(graph2dSrc, /if \(this\.longPressFired\)/);
});

test('ForceGraph3DCanvas caps WebGL pixel ratio for mobile GPU safety', () => {
  assert.match(graph3dSrc, /setPixelRatio\?\.\(Math\.min\(this\.doc\.defaultView\?\.devicePixelRatio \?\? 1, 2\)\)/);
});

test('computeLabelOpacity3D keeps only the focused/hovered center label visible when zoomed far out', () => {
  assert.equal(
    computeLabelOpacity3D({ distance: 900, fadeThreshold: 0, lit: true, hasHighlight: true, isCenter: true }),
    1,
    'center node stays visible when zoomed far out',
  );
  assert.equal(
    computeLabelOpacity3D({ distance: 900, fadeThreshold: 0, lit: true, hasHighlight: false, isCenter: false }),
    0,
    'lit neighbor obeys distance fade threshold when zoomed far out',
  );
  assert.equal(
    computeLabelOpacity3D({ distance: 900, fadeThreshold: 0, lit: false, hasHighlight: false, isCenter: false }),
    0,
    'faded node stays hidden when zoomed far out',
  );
  assert.match(graph3dSrc, /const isCenter = this\.highlight\.center === item\.id;/);
  assert.match(graph3dSrc, /isCenter,/);
});

test('ForceGraph2DCanvas draws unfocused nodes behind highlighted edges and focused nodes on top', () => {
  const fadedNodesIdx = graph2dSrc.indexOf('drawNodeBuckets(this.fadedNodeBuckets);');
  const accentLinksIdx = graph2dSrc.indexOf('drawLinkSlots(4, 6);');
  const litNodesIdx = graph2dSrc.indexOf('drawNodeBuckets(this.litNodeBuckets);');
  assert.ok(fadedNodesIdx > 0 && accentLinksIdx > fadedNodesIdx && litNodesIdx > accentLinksIdx);
});

test('ForceGraph3DCanvas locks hover highlight onto the dragged node until release', () => {
  assert.match(graph3dSrc, /if \(this\.dragId !== undefined\) return;/);
  assert.match(graph3dSrc, /const activeHover = this\.dragId \?\? this\.hoverId;/);
  assert.match(graph3dSrc, /this\.dragId = item\.id;/);
});

test('MindMapCanvas guards large trees with viewport culling and avoids large GPU layer promotion', () => {
  assert.match(mindmapSrc, /CULL_THRESHOLD_NODES/);
  assert.match(mindmapSrc, /is-large/);
});
