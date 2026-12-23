import assert from 'node:assert/strict';
import test from 'node:test';
import { DICTIONARY_LOCATIONS } from '../src/index.ts';
import { AUTOMATIC_DICTIONARIES, DEFAULT_VIEW_SETTINGS, LEGACY_DICTIONARY, TOW_DICTIONARY, TOW_FOLDER_DICTIONARY, cssColorToHex, isHiddenPath, isValidDictionaryPath, sanitizeViewSettings } from '../src/view/settings.ts';

test('defaults to tow/ and shares automatic dictionary locations with core', () => {
  assert.equal(DEFAULT_VIEW_SETTINGS.dictionaryPath, 'tow/tag-dictionary.json');
  assert.equal(LEGACY_DICTIONARY, 'Tag-Dictionary.json');
  assert.deepEqual(AUTOMATIC_DICTIONARIES, DICTIONARY_LOCATIONS);
  assert.equal(TOW_FOLDER_DICTIONARY, 'tow/tag-dictionary.json');
  assert.equal(TOW_DICTIONARY, '.tow/tag-dictionary.json');
});

test('view settings carry no Obsidian-only fields', () => {
  const settings = sanitizeViewSettings({ dictionaryPathExplicit: true, locationNoticeShown: true }, '.obsidian');
  assert.equal('dictionaryPathExplicit' in settings, false);
  assert.equal('locationNoticeShown' in settings, false);
  assert.deepEqual(sanitizeViewSettings({}, '.vscode'), DEFAULT_VIEW_SETTINGS);
});

test('sanitizes saved settings to the supported fields', () => {
  assert.deepEqual(sanitizeViewSettings({ dictionaryPath: '03_Resources/tags.json', layout: 'tree', expanded: ['a', 'a', 3, 'b'],
    showNotes: false, showRelated: 'x', notes: ['private'] }, '.obsidian'), {
    dictionaryPath: '03_Resources/tags.json', layout: 'tree', expanded: ['a', 'b'], showNotes: false, showRelated: true,
    customColors: false, hierarchyColors: false, hierarchyPalette: [...DEFAULT_VIEW_SETTINGS.hierarchyPalette], customHierarchyPalette: [], hierarchyPalettePreset: '', savedHierarchyPalettes: [], workingPaletteSource: '', tagColor: '', titleAccent: true, tagListStyle: 'chips', focus: false, focusDescendants: true, focusNotes: true, focusMode: 'off', tagSizeMode: 'cumulative', tagSizeBasis: 'tag', noteLinkSize: true, enable3d: true,
    perspectiveLabels: true, labelSize: 1, kebabNames: false, enableExplorer: true, enableTree: true, enableTreeHorizontal: true,
    forces3d: { center: 0.518713248970312, repel: 10, link: 1, distance: 250 }, dragTension3d: true, language: 'auto',
    filters3d: { search: '', attachments: false, existingOnly: true, orphans: true },
    display3d: { arrows: false, textFadeThreshold: 0, nodeSize: 1, linkThickness: 1 },
  });
  // 0.7.6 highlight settings are gone; a file that still has them loads without them.
  assert.deepEqual(sanitizeViewSettings({ highlightColor: '#000000', highlightSelected: false, highlightDescendants: true, highlightConnected: 'yes' }, '.obsidian'), DEFAULT_VIEW_SETTINGS);
  assert.equal(sanitizeViewSettings({ titleAccent: false }, '.obsidian').titleAccent, false);
  assert.equal(sanitizeViewSettings({ tagListStyle: 'list' }, '.obsidian').tagListStyle, 'list');
  assert.equal(sanitizeViewSettings({ tagListStyle: 'grid' }, '.obsidian').tagListStyle, 'chips');
  assert.equal(sanitizeViewSettings({ focus: true }, '.obsidian').focus, true);
  assert.equal(sanitizeViewSettings({ focus: true }, '.obsidian').focusMode, 'branch+notes');
  assert.deepEqual(sanitizeViewSettings({ focusDescendants: false, focusNotes: 'x', focusAncestors: true }, '.obsidian'), { ...DEFAULT_VIEW_SETTINGS, focusDescendants: false });
  assert.deepEqual(sanitizeViewSettings({ customColors: true, tagColor: '#12AB3c' }, '.obsidian'), { ...DEFAULT_VIEW_SETTINGS, customColors: true, tagColor: '#12AB3c' });
  // An empty tag color follows the accent color. In a file from 0.7.6 or earlier (the ones with highlightColor), the old default is
  // what everyone who never picked a color has saved, so it follows too; picked now, the same color stays.
  assert.equal(DEFAULT_VIEW_SETTINGS.tagColor, '');
  assert.equal(sanitizeViewSettings({ tagColor: '#8b6cef', highlightColor: '#6d47eb' }, '.obsidian').tagColor, '');
  assert.equal(sanitizeViewSettings({ tagColor: '#8b6cef' }, '.obsidian').tagColor, '#8b6cef');
  assert.equal(sanitizeViewSettings({ tagColor: 'red' }, '.obsidian').tagColor, '');
  for (const raw of [null, [], 'text', { dictionaryPath: '../tags.json', layout: 'invalid', expanded: 'cs' }]) {
    assert.deepEqual(sanitizeViewSettings(raw, '.obsidian'), DEFAULT_VIEW_SETTINGS);
  }
  assert.equal(sanitizeViewSettings({ layout: 'radial' }, '.obsidian').layout, 'tree', 'Radial is gone; it opens as the vertical tree');
  assert.equal(sanitizeViewSettings({ layout: 'tree-horizontal' }, '.obsidian').layout, 'tree-horizontal');
});

test('detects a hidden path segment', () => {
  for (const path of ['.tow/tags.json', 'folder/.private/tags.json']) assert.equal(isHiddenPath(path), true, path);
  for (const path of ['tags.json', 'folder/tags.json']) assert.equal(isHiddenPath(path), false, path);
});

test('rejects dictionary paths outside the allowed vault scope', () => {
  for (const path of ['Tag-Dictionary.json', '03_Resources/tags.json', '00_Inbox/tags.json']) {
    assert.equal(isValidDictionaryPath(path, '.obsidian'), true, path);
  }
  for (const path of [
    '', '/tmp/tags.json', '../tags.json', '03_Resources/../tags.json', './tags.json',
    '.obsidian/tags.json', 'Tag-Dictionary.md',
    '03_Resources//tags.json', 'C:\\tags.json', 'tags.json\n',
  ]) assert.equal(isValidDictionaryPath(path, '.obsidian'), false, path);
});

test('rejects paths inside a custom config folder', () => {
  assert.equal(isValidDictionaryPath('.config/tags.json', '.config'), false);
  assert.equal(isValidDictionaryPath('.obsidian/tags.json', '.config'), true);
  assert.equal(isValidDictionaryPath('.configs/tags.json', '.config'), true);
});

test('reads the CSS colors a theme gives back as hex', () => {
  assert.equal(cssColorToHex('rgb(138, 92, 245)'), '#8a5cf5');
  assert.equal(cssColorToHex('rgba(1, 2, 3, 0.5)'), '#010203');
  assert.equal(cssColorToHex('#ABCDEF'), '#abcdef');
  assert.equal(cssColorToHex('#fff'), '#ffffff');
  assert.equal(cssColorToHex('#abc8'), '#aabbcc');
  assert.equal(cssColorToHex('#11223380'), '#112233');
  assert.equal(cssColorToHex('color(srgb 1 0.5 0)'), '#ff8000');
  // Obsidian's --color-accent holds an hsl() expression: its default accent, as the browser shows it.
  assert.equal(cssColorToHex('hsl(258, 88%, 66%)'), '#8a5cf5');
  assert.equal(cssColorToHex(' hsl(0, 100%, 50%) '), '#ff0000');
  for (const css of ['', 'red', 'color-mix(in srgb, red, blue)']) assert.equal(cssColorToHex(css), undefined, css);
});

test('the explorer is on by default and only a saved false turns it off', () => {
  assert.equal(DEFAULT_VIEW_SETTINGS.enableExplorer, true);
  assert.equal(sanitizeViewSettings({ enableExplorer: false }, '.obsidian').enableExplorer, false);
  for (const enableExplorer of ['no', 0, undefined]) assert.equal(sanitizeViewSettings({ enableExplorer }, '.obsidian').enableExplorer, true);
});

test('tree modes are on by default and a turned-off tree layout falls back to force', () => {
  assert.equal(DEFAULT_VIEW_SETTINGS.enableTree, true); assert.equal(DEFAULT_VIEW_SETTINGS.enableTreeHorizontal, true);
  assert.equal(sanitizeViewSettings({ enableTree: false, layout: 'tree' }, '.obsidian').layout, 'force');
  assert.equal(sanitizeViewSettings({ enableTree: false, layout: 'radial' }, '.obsidian').layout, 'force');
  assert.equal(sanitizeViewSettings({ enableTreeHorizontal: false, layout: 'tree-horizontal' }, '.obsidian').layout, 'force');
  assert.equal(sanitizeViewSettings({ enableTreeHorizontal: false, layout: 'tree' }, '.obsidian').layout, 'tree');
});

test('the 3D view is on by default and only a saved false turns it off', () => {
  assert.equal(DEFAULT_VIEW_SETTINGS.enable3d, true);
  assert.equal(sanitizeViewSettings({ enable3d: false }, '.obsidian').enable3d, false);
  for (const enable3d of ['no', 0, undefined]) assert.equal(sanitizeViewSettings({ enable3d }, '.obsidian').enable3d, true);
  // Up to 0.8.2 a Layout setting picked which graph the ribbon opened; it opens the 2D graph now, so the key is dropped.
  assert.equal(Object.hasOwn(sanitizeViewSettings({ view: '3d' }, '.obsidian'), 'view'), false);
});

test('3D drag tension defaults to on and validates saved flags', () => {
  assert.equal(DEFAULT_VIEW_SETTINGS.dragTension3d, true);
  assert.equal(sanitizeViewSettings({ dragTension3d: false }, '.obsidian').dragTension3d, false);
  for (const dragTension3d of ['no', 0, undefined]) assert.equal(sanitizeViewSettings({ dragTension3d }, '.obsidian').dragTension3d, true);
});

test('kebab-case names are off by default and only a saved true turns them on', () => {
  assert.equal(DEFAULT_VIEW_SETTINGS.kebabNames, false);
  assert.equal(sanitizeViewSettings({ kebabNames: true }, '.obsidian').kebabNames, true);
  for (const kebabNames of ['yes', 1, undefined]) assert.equal(sanitizeViewSettings({ kebabNames }, '.obsidian').kebabNames, false);
});

test('3D forces keep each valid value and fall back per field', () => {
  assert.deepEqual(sanitizeViewSettings({ forces3d: { center: 0.1, repel: 25, link: 'x', distance: 80 } }, '.obsidian').forces3d,
    { center: 0.1, repel: 10, link: 1, distance: 80 });
  assert.deepEqual(sanitizeViewSettings({ forces3d: 'strong' }, '.obsidian').forces3d, DEFAULT_VIEW_SETTINGS.forces3d);
});

test('label settings default to perspective on and size 1, and keep only valid values', () => {
  assert.equal(DEFAULT_VIEW_SETTINGS.perspectiveLabels, true); assert.equal(DEFAULT_VIEW_SETTINGS.labelSize, 1);
  const kept = sanitizeViewSettings({ labelSize: 1.5, perspectiveLabels: false }, '.obsidian');
  assert.equal(kept.labelSize, 1.5); assert.equal(kept.perspectiveLabels, false);
  for (const labelSize of [3, 0.2, 'big', Number.NaN]) assert.equal(sanitizeViewSettings({ labelSize }, '.obsidian').labelSize, 1);
  assert.equal(sanitizeViewSettings({ perspectiveLabels: 'no' }, '.obsidian').perspectiveLabels, true);
});

test('depth coloring is opt-in and validates saved flags', () => {
  assert.equal(DEFAULT_VIEW_SETTINGS.hierarchyColors, false);
  assert.equal(sanitizeViewSettings({ hierarchyColors: true }, '.obsidian').hierarchyColors, true);
  assert.equal(sanitizeViewSettings({ hierarchyColors: 'true' }, '.obsidian').hierarchyColors, false);
});

test('palette settings preserve nonempty variable-length palettes and reject invalid colors as a whole', () => {
  const palette = ['#123456', '#ABCDEF', '#112233', '#445566', '#778899', '#aabbcc', '#123abc', '#abcdef'];
  assert.deepEqual(sanitizeViewSettings({ hierarchyPalette: palette }, '.obsidian').hierarchyPalette, palette);
  for (const valid of [['#123456'], [...palette, '#000000']]) {
    assert.deepEqual(sanitizeViewSettings({ hierarchyPalette: valid }, '.obsidian').hierarchyPalette, valid);
  }
  for (const invalid of [[], palette.map((c, i) => i ? c : 'red'), 'bad']) {
    assert.deepEqual(sanitizeViewSettings({ hierarchyPalette: invalid }, '.obsidian').hierarchyPalette, DEFAULT_VIEW_SETTINGS.hierarchyPalette);
  }
  const saved = sanitizeViewSettings({}, '.obsidian');
  assert.notEqual(saved.hierarchyPalette, DEFAULT_VIEW_SETTINGS.hierarchyPalette, 'no shared mutable defaults');
});

test('the fourth mind map layout is restored from saved settings', () => {
  assert.equal(sanitizeViewSettings({ layout: 'mindmap' }, '.obsidian').layout, 'mindmap');
});

test('saved custom palettes and their explicit selection are validated independently of the active preset', () => {
  const settings = sanitizeViewSettings({ hierarchyPalettePreset: 'rainbow', customHierarchyPalette: ['#123456'] }, '.obsidian');
  assert.equal(settings.hierarchyPalettePreset, 'rainbow');
  assert.deepEqual(settings.customHierarchyPalette, ['#123456']);
  assert.equal(sanitizeViewSettings({ hierarchyPalettePreset: 'missing' }, '.obsidian').hierarchyPalettePreset, '');
  assert.deepEqual(sanitizeViewSettings({ customHierarchyPalette: ['bad'] }, '.obsidian').customHierarchyPalette, []);
  assert.deepEqual(sanitizeViewSettings({ hierarchyPalette: Array(2) }, '.obsidian').hierarchyPalette, DEFAULT_VIEW_SETTINGS.hierarchyPalette);
});

test('sanitizes language setting to auto or a supported locale', () => {
  assert.equal(DEFAULT_VIEW_SETTINGS.language, 'auto');
  assert.equal(sanitizeViewSettings({}, '.obsidian').language, 'auto');
  assert.equal(sanitizeViewSettings({ language: 'ko' }, '.obsidian').language, 'ko');
  assert.equal(sanitizeViewSettings({ language: 'zh-TW' }, '.obsidian').language, 'zh-TW');
  assert.equal(sanitizeViewSettings({ language: 'pt-BR' }, '.obsidian').language, 'pt-BR');
  assert.equal(sanitizeViewSettings({ language: 'klingon' }, '.obsidian').language, 'auto');
  assert.equal(sanitizeViewSettings({ language: 123 }, '.obsidian').language, 'auto');
});

test('sanitizes 3D filters and display settings with bounds and backwards compatibility', () => {
  assert.deepEqual(DEFAULT_VIEW_SETTINGS.filters3d, { search: '', attachments: false, existingOnly: true, orphans: true });
  assert.deepEqual(DEFAULT_VIEW_SETTINGS.display3d, { arrows: false, textFadeThreshold: 0, nodeSize: 1, linkThickness: 1 });
  assert.deepEqual(
    sanitizeViewSettings({
      filters3d: { search: 'path:notes -draft', attachments: true, existingOnly: false, orphans: false },
      display3d: { arrows: true, textFadeThreshold: -2.5, nodeSize: 2.2, linkThickness: 3.5 },
    }, '.obsidian'),
    {
      ...DEFAULT_VIEW_SETTINGS,
      filters3d: { search: 'path:notes -draft', attachments: true, existingOnly: false, orphans: false },
      display3d: { arrows: true, textFadeThreshold: -2.5, nodeSize: 2.2, linkThickness: 3.5 },
    },
  );
  // Out-of-range and wrong-type values fall back to defaults per field.
  const clamped = sanitizeViewSettings({
    filters3d: { search: 42, attachments: 'yes', existingOnly: null, orphans: 0 },
    display3d: { arrows: 'yes', textFadeThreshold: 99, nodeSize: 0, linkThickness: -1 },
  }, '.obsidian');
  assert.deepEqual(clamped.filters3d, DEFAULT_VIEW_SETTINGS.filters3d);
  assert.deepEqual(clamped.display3d, DEFAULT_VIEW_SETTINGS.display3d);
  // Missing or malformed objects (null, arrays, NaN) also fall back safely, and search truncates at 500 chars.
  const malformed = sanitizeViewSettings({ filters3d: ['bad'], display3d: { textFadeThreshold: Number.NaN } }, '.obsidian');
  assert.deepEqual(malformed.filters3d, DEFAULT_VIEW_SETTINGS.filters3d);
  assert.deepEqual(malformed.display3d, DEFAULT_VIEW_SETTINGS.display3d);
  assert.equal(sanitizeViewSettings({ filters3d: { search: 'a'.repeat(700) } }, '.obsidian').filters3d.search.length, 500);
});

test('sanitizes tagSizeMode, tagSizeBasis, noteLinkSize, and migrates/syncs focusMode', () => {
  assert.equal(DEFAULT_VIEW_SETTINGS.tagSizeMode, 'cumulative');
  assert.equal(DEFAULT_VIEW_SETTINGS.tagSizeBasis, 'tag');
  assert.equal(DEFAULT_VIEW_SETTINGS.noteLinkSize, true);
  assert.equal(DEFAULT_VIEW_SETTINGS.focusMode, 'off');

  assert.equal(sanitizeViewSettings({ tagSizeMode: 'visible' }, '.obsidian').tagSizeMode, 'visible');
  assert.equal(sanitizeViewSettings({ tagSizeMode: 'expanded' }, '.obsidian').tagSizeMode, 'expanded');
  assert.equal(sanitizeViewSettings({ tagSizeMode: 'invalid' }, '.obsidian').tagSizeMode, 'cumulative');

  assert.equal(sanitizeViewSettings({ tagSizeBasis: 'tag+link' }, '.obsidian').tagSizeBasis, 'tag+link');
  assert.equal(sanitizeViewSettings({ tagSizeBasis: 'link' }, '.obsidian').tagSizeBasis, 'link');
  assert.equal(sanitizeViewSettings({ tagSizeBasis: 'invalid' }, '.obsidian').tagSizeBasis, 'tag');

  assert.equal(sanitizeViewSettings({ noteLinkSize: false }, '.obsidian').noteLinkSize, false);
  assert.equal(sanitizeViewSettings({ noteLinkSize: 'no' }, '.obsidian').noteLinkSize, true);

  // Legacy 3-boolean flags migrate when focusMode is absent.
  assert.equal(sanitizeViewSettings({ focus: true, focusDescendants: false, focusNotes: false }, '.obsidian').focusMode, 'neighbors');
  assert.equal(sanitizeViewSettings({ focus: true, focusDescendants: true, focusNotes: false }, '.obsidian').focusMode, 'branch');
  assert.equal(sanitizeViewSettings({ focus: true, focusDescendants: false, focusNotes: true }, '.obsidian').focusMode, 'direct+notes');
  assert.equal(sanitizeViewSettings({ focus: true, focusDescendants: true, focusNotes: true }, '.obsidian').focusMode, 'branch+notes');

  // Explicit focusMode overrides legacy flags and keeps them in sync.
  const synced = sanitizeViewSettings({ focusMode: 'direct+notes', focus: false, focusDescendants: true, focusNotes: false }, '.obsidian');
  assert.equal(synced.focusMode, 'direct+notes');
  assert.equal(synced.focus, true);
  assert.equal(synced.focusDescendants, false);
  assert.equal(synced.focusNotes, true);

  // Explicit focusMode: 'off' forces focus=false while preserving focusDescendants/focusNotes.
  const offSynced = sanitizeViewSettings({ focusMode: 'off', focus: true, focusDescendants: false, focusNotes: false }, '.obsidian');
  assert.equal(offSynced.focusMode, 'off');
  assert.equal(offSynced.focus, false);
  assert.equal(offSynced.focusDescendants, false);
  assert.equal(offSynced.focusNotes, false);

  // Invalid focusMode falls back to legacy migration.
  const fallback = sanitizeViewSettings({ focusMode: 'unknown', focus: true, focusDescendants: false, focusNotes: false }, '.obsidian');
  assert.equal(fallback.focusMode, 'neighbors');
  assert.equal(fallback.focus, true);
});
