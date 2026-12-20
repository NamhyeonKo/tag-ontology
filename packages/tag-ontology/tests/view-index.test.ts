import assert from 'node:assert/strict';
import { test } from 'node:test';
import * as view from '../src/view/index.ts';

test('tag-ontology/view exports the shared view functions by their plugin names', () => {
  for (const name of ['hierarchyDepths', 'hierarchyColor', 'paletteFor', 'samePalette', 'treePositions', 'mindmapPositions',
    'arrowAt', 'fitView', 'cardImage', 'cardHeight', 'fit', 'groupNonCanonical', 'groupRedundant',
    't', 'tPlural', 'setLocale', 'getLocale', 'resolveLocale', 'formatRelativeTime', 'sanitizeViewSettings',
    'cssColorToHex', 'isValidDictionaryPath', 'isHiddenPath', 'choosePalette', 'savePalette',
    'buildLayer', 'resolveTags', 'focusIds', 'linkTone', 'edgeKey', 'parseFilterQuery', 'applySearchFilter',
    'removeOrphans', 'vaultData', 'canvasEdges', 'searchAround', 'pruneCanvas', 'relativeTime',
    'computeTagWeights', 'isDefaultTagSizing', 'focusModeFromLegacy', 'focusFlagsFromMode', 'focusIdsForMode', 'focusLinkTone',
    'findBodyTagSpans', 'rewriteNoteTag'])
    assert.equal(typeof (view as Record<string, unknown>)[name], 'function', name);
  assert.ok(Array.isArray(view.PALETTE));
  assert.ok(Array.isArray(view.TAG_SIZE_MODES));
  assert.ok(Array.isArray(view.TAG_SIZE_BASES));
  assert.ok(Array.isArray(view.FOCUS_MODES));
  assert.equal(view.SUPPORTED_LOCALES.length, 11);
});
