import { DICTIONARY_LOCATIONS } from '../core/locations.ts';
import { PALETTE, PALETTE_PRESETS, paletteFor, samePalette } from './colors.ts';
import { FOCUS_MODES, focusFlagsFromMode, focusModeFromLegacy, type FocusMode } from './focus-mode.ts';
import { isSupportedLocale } from './i18n/index.ts';
import type { LanguageSetting } from './i18n/types.ts';
import { TAG_SIZE_BASES, TAG_SIZE_MODES, type TagSizeBasis, type TagSizeMode } from './node-sizing.ts';

export interface SavedPalette { name: string; colors: string[] }

export interface ViewSettings {
  dictionaryPath: string; layout: 'force' | 'tree' | 'tree-horizontal' | 'mindmap';
  expanded: string[]; showNotes: boolean; showRelated: boolean;
  // Custom colors use the hierarchy palette when enabled, otherwise tagColor (or the theme accent).
  customColors: boolean; hierarchyColors: boolean; hierarchyPalette: string[]; customHierarchyPalette: string[]; hierarchyPalettePreset: string; tagColor: string;
  savedHierarchyPalettes: SavedPalette[]; workingPaletteSource: string;
  // With customColors on, the selected tag's title in the sidebar takes the tag color too.
  titleAccent: boolean;
  // How the sidebar shows lists of tags: wrapped chips or one tag per line.
  tagListStyle: 'chips' | 'list';
  // With focus on, the selected tag and the tags next to it stay bright and the rest fades; the focus flags add every tag below
  // it and the notes on the selected tag (and on its descendants, with those on).
  focus: boolean; focusDescendants: boolean; focusNotes: boolean;
  focusMode: FocusMode;
  tagSizeMode: TagSizeMode;
  tagSizeBasis: TagSizeBasis;
  noteLinkSize: boolean;
  // Enables the 3D mode button and command; modes share a graph tab by default.
  enable3d: boolean;
  // Enables the ontology explorer mode button and command.
  enableExplorer: boolean;
  // Enable the vertical and horizontal tree mode buttons; a graph in a turned-off tree goes back to force.
  enableTree: boolean; enableTreeHorizontal: boolean;
  // With kebabNames on, the edit form accepts a new or renamed tag only as lowercase letters and digits joined by hyphens,
  // the rule TOW checks with --names kebab. Existing names are kept.
  kebabNames: boolean;
  // 3D labels: with perspective they grow as the camera comes closer, between 12 and 24 px times labelSize; without, they
  // stay 12 px times labelSize.
  perspectiveLabels: boolean; labelSize: number;
  // 3D forces, in the units and ranges of the 2D graph's Forces sliders; the 3D view scales them to its own space.
  forces3d: Forces;
  // When on, dragging a 3D node keeps the simulation active so linked nodes follow; when off, only the grabbed node moves.
  dragTension3d: boolean;
  // Active UI language ('auto' follows Obsidian's configured language).
  language: LanguageSetting;
  // 3D gear panel Filters & Display settings (stored separately from Obsidian's 2D graph.json).
  filters3d: Filters3D;
  display3d: Display3D;
}
export interface Filters3D { search: string; attachments: boolean; existingOnly: boolean; orphans: boolean }
export interface Display3D { arrows: boolean; textFadeThreshold: number; nodeSize: number; linkThickness: number }
export interface Forces { center: number; repel: number; link: number; distance: number }
export const LABEL_SIZE = { min: 0.5, max: 2, step: 0.1 };
export const TEXT_FADE = { min: -3, max: 3, step: 0.1, value: 0 } as const;
export const NODE_SIZE = { min: 0.1, max: 5, step: 0.1, value: 1 } as const;
export const LINK_THICKNESS = { min: 0.1, max: 5, step: 0.1, value: 1 } as const;
export const FORCES: Record<keyof Forces, { min: number; max: number; step: number; value: number }> = {
  // Obsidian's default slider position maps to an effective center force of 0.1.
  center: { min: 0, max: 1, step: 0.01, value: 0.518713248970312 },
  repel: { min: 0, max: 20, step: 0.1, value: 10 },
  link: { min: 0, max: 1, step: 0.01, value: 1 },
  distance: { min: 30, max: 500, step: 1, value: 250 },
};
export const TOW_FOLDER_DICTIONARY = DICTIONARY_LOCATIONS[0];
export const TOW_DICTIONARY = DICTIONARY_LOCATIONS[1];
export const LEGACY_DICTIONARY = DICTIONARY_LOCATIONS[2];
export const AUTOMATIC_DICTIONARIES: readonly string[] = DICTIONARY_LOCATIONS;
export function isHiddenPath(path: string): boolean {
  return path.split('/').some(segment => segment.startsWith('.'));
}
export const DEFAULT_VIEW_SETTINGS: ViewSettings = {
  dictionaryPath: TOW_FOLDER_DICTIONARY, layout: 'force', expanded: [], showNotes: true, showRelated: true,
  customColors: false, hierarchyColors: false, hierarchyPalette: [...PALETTE], customHierarchyPalette: [], hierarchyPalettePreset: '', tagColor: '', titleAccent: true, tagListStyle: 'chips', focus: false, focusDescendants: true, focusNotes: true, focusMode: 'off', tagSizeMode: 'cumulative', tagSizeBasis: 'tag', noteLinkSize: true, enable3d: true,
  savedHierarchyPalettes: [], workingPaletteSource: '',
  perspectiveLabels: true, labelSize: 1, kebabNames: false, enableExplorer: true, enableTree: true, enableTreeHorizontal: true,
  forces3d: { center: FORCES.center.value, repel: FORCES.repel.value, link: FORCES.link.value, distance: FORCES.distance.value },
  dragTension3d: true,
  language: 'auto',
  filters3d: { search: '', attachments: false, existingOnly: true, orphans: true },
  display3d: { arrows: false, textFadeThreshold: TEXT_FADE.value, nodeSize: NODE_SIZE.value, linkThickness: LINK_THICKNESS.value },
};

function hasControlChar(text: string, allowDel = false): boolean {
  for (let i = 0; i < text.length; i++) {
    const code = text.charCodeAt(i);
    if (code < 0x20 || (!allowDel && code === 0x7f)) return true;
  }
  return false;
}

export function isValidDictionaryPath(path: string, configDir: string): boolean {
  const parts = path.split('/');
  return path.endsWith('.json') && !path.includes('\\') && !path.includes(':') && !hasControlChar(path, true)
    && !parts.some((part) => part === '' || part === '.' || part === '..')
    && !path.startsWith(`${configDir}/`) && parts[0] !== '.git';
}

function paletteOr(value: unknown, fallback: readonly string[]): string[] {
  const values: unknown[] = Array.isArray(value) ? value : [];
  const colors = [...values];
  return colors.length > 0 && colors.every((color): color is string => typeof color === 'string' && /^#[0-9a-f]{6}$/i.test(color)) ? colors : [...fallback];
}

export function isPaletteName(value: unknown): value is string {
  return typeof value === 'string' && value.trim().length > 0 && value.trim().length <= 80 && !hasControlChar(value);
}

const recordOf = (raw: unknown): Record<string, unknown> =>
  raw !== null && typeof raw === 'object' && !Array.isArray(raw) ? raw as Record<string, unknown> : {};

const oneOf = <T extends string>(value: unknown, choices: readonly T[], fallback: T): T =>
  typeof value === 'string' && choices.includes(value as T) ? value as T : fallback;

const numberIn = (n: unknown, { min, max }: { min: number; max: number }, fallback: number): number =>
  typeof n === 'number' && n >= min && n <= max ? n : fallback;

function forces(raw: unknown): Forces {
  const value = recordOf(raw);
  const out = { ...DEFAULT_VIEW_SETTINGS.forces3d };
  for (const key of Object.keys(FORCES) as (keyof Forces)[]) {
    out[key] = numberIn(value[key], FORCES[key], out[key]);
  }
  return out;
}

function sanitizeFilters3d(raw: unknown): Filters3D {
  const value = recordOf(raw), defaults = DEFAULT_VIEW_SETTINGS.filters3d;
  return {
    search: typeof value.search === 'string' ? value.search.slice(0, 500) : defaults.search,
    attachments: typeof value.attachments === 'boolean' ? value.attachments : defaults.attachments,
    existingOnly: typeof value.existingOnly === 'boolean' ? value.existingOnly : defaults.existingOnly,
    orphans: typeof value.orphans === 'boolean' ? value.orphans : defaults.orphans,
  };
}

function sanitizeDisplay3d(raw: unknown): Display3D {
  const value = recordOf(raw), defaults = DEFAULT_VIEW_SETTINGS.display3d;
  return {
    arrows: typeof value.arrows === 'boolean' ? value.arrows : defaults.arrows,
    textFadeThreshold: numberIn(value.textFadeThreshold, TEXT_FADE, defaults.textFadeThreshold),
    nodeSize: numberIn(value.nodeSize, NODE_SIZE, defaults.nodeSize),
    linkThickness: numberIn(value.linkThickness, LINK_THICKNESS, defaults.linkThickness),
  };
}

export function sanitizeViewSettings(raw: unknown, configDir: string): ViewSettings {
  const value = recordOf(raw);
  const flag = (key: 'showNotes' | 'showRelated' | 'customColors' | 'hierarchyColors' | 'titleAccent' | 'focus' | 'focusDescendants' | 'focusNotes' | 'noteLinkSize' | 'enable3d' | 'enableExplorer' | 'enableTree' | 'enableTreeHorizontal' | 'perspectiveLabels' | 'kebabNames' | 'dragTension3d') => typeof value[key] === 'boolean' ? value[key] : DEFAULT_VIEW_SETTINGS[key];
  const legacyFocus = {
    focus: flag('focus'),
    focusDescendants: flag('focusDescendants'),
    focusNotes: flag('focusNotes'),
  };
  const legacyMode = focusModeFromLegacy(legacyFocus);
  const focusMode = Object.hasOwn(value, 'focusMode')
    ? oneOf(value.focusMode, FOCUS_MODES, legacyMode)
    : legacyMode;
  const focusFlags = focusMode === 'off'
    ? { ...legacyFocus, focus: false }
    : focusFlagsFromMode(focusMode);
  // Up to 0.7.6 the tag color started as Obsidian's default accent, #8b6cef, so in a file from then (every one has highlightColor,
  // which came in the same release) that value follows the accent now. Picked later, the same color stays.
  const legacy = Object.hasOwn(value, 'highlightColor') && value.tagColor === '#8b6cef';
  const tagColor = typeof value.tagColor === 'string' && /^#[0-9a-f]{6}$/i.test(value.tagColor) && !legacy ? value.tagColor : '';
  const savedHierarchyPalettes: SavedPalette[] = [];
  const names = new Set<string>();
  const savedEntries: unknown[] = Array.isArray(value.savedHierarchyPalettes) ? value.savedHierarchyPalettes : [];
  for (const entry of savedEntries) {
    if (!entry || typeof entry !== 'object' || !('name' in entry) || !('colors' in entry) || !isPaletteName(entry.name)) continue;
    const name = entry.name.trim(), colors = paletteOr(entry.colors, []), key = name.toLowerCase();
    if (!colors.length || names.has(key)) continue;
    names.add(key); savedHierarchyPalettes.push({ name, colors });
  }
  let customHierarchyPalette = paletteOr(value.customHierarchyPalette, []);
  // Keep the old Custom slot before an old Default/Pastel becomes a working copy.
  if (!Object.hasOwn(value, 'savedHierarchyPalettes') && customHierarchyPalette.length) savedHierarchyPalettes.push({ name: 'My colors', colors: [...customHierarchyPalette] });
  let hierarchyPalettePreset = typeof value.hierarchyPalettePreset === 'string' && (value.hierarchyPalettePreset === 'custom'
    || Object.hasOwn(PALETTE_PRESETS, value.hierarchyPalettePreset) || savedHierarchyPalettes.some(palette => 'saved:' + palette.name === value.hierarchyPalettePreset)) ? value.hierarchyPalettePreset : '';
  const supplied = paletteOr(value.hierarchyPalette, []);
  const preset = PALETTE_PRESETS[hierarchyPalettePreset];
  const hierarchyPalette = supplied.length ? supplied : preset ? paletteFor(preset, PALETTE.length) : [...PALETTE];
  let workingPaletteSource = isPaletteName(value.workingPaletteSource) ? value.workingPaletteSource.trim() : '';
  const snapshot = savedHierarchyPalettes.find(palette => 'saved:' + palette.name === hierarchyPalettePreset);
  const expected = preset ? paletteFor(preset, hierarchyPalette.length) : snapshot?.colors;
  if ((expected && !samePalette(hierarchyPalette, expected)) || (!hierarchyPalettePreset && supplied.length
    && !Object.values(PALETTE_PRESETS).some(example => samePalette(hierarchyPalette, paletteFor(example, hierarchyPalette.length))))) {
    workingPaletteSource = preset?.name ?? snapshot?.name ?? 'Previous colors';
    hierarchyPalettePreset = 'custom'; customHierarchyPalette = [...hierarchyPalette];
  }
  if (hierarchyPalettePreset === 'custom') customHierarchyPalette = [...hierarchyPalette];
  return {
    dictionaryPath: typeof value.dictionaryPath === 'string' && isValidDictionaryPath(value.dictionaryPath, configDir)
      ? value.dictionaryPath : DEFAULT_VIEW_SETTINGS.dictionaryPath,
    // Radial was removed in 0.6.0; it opens as the vertical tree. A turned-off tree opens as force.
    layout: value.layout === 'tree' && flag('enableTree') || value.layout === 'tree-horizontal' && flag('enableTreeHorizontal') || value.layout === 'mindmap' ? value.layout
      : value.layout === 'radial' && flag('enableTree') ? 'tree' : 'force',
    expanded: Array.isArray(value.expanded) ? [...new Set(value.expanded.filter((tag): tag is string => typeof tag === 'string'))] : [],
    showNotes: flag('showNotes'), showRelated: flag('showRelated'),
    customColors: flag('customColors'), hierarchyColors: flag('hierarchyColors'),
    hierarchyPalette, customHierarchyPalette, hierarchyPalettePreset, savedHierarchyPalettes, workingPaletteSource,
    tagColor, titleAccent: flag('titleAccent'), ...focusFlags, focusMode,
    tagListStyle: value.tagListStyle === 'list' ? 'list' : 'chips',
    tagSizeMode: oneOf(value.tagSizeMode, TAG_SIZE_MODES, DEFAULT_VIEW_SETTINGS.tagSizeMode),
    tagSizeBasis: oneOf(value.tagSizeBasis, TAG_SIZE_BASES, DEFAULT_VIEW_SETTINGS.tagSizeBasis),
    noteLinkSize: flag('noteLinkSize'),
    enable3d: flag('enable3d'),
    enableExplorer: flag('enableExplorer'), enableTree: flag('enableTree'), enableTreeHorizontal: flag('enableTreeHorizontal'),
    kebabNames: flag('kebabNames'),
    perspectiveLabels: flag('perspectiveLabels'),
    labelSize: numberIn(value.labelSize, LABEL_SIZE, DEFAULT_VIEW_SETTINGS.labelSize),
    forces3d: forces(value.forces3d),
    dragTension3d: flag('dragTension3d'),
    language: value.language === 'auto' || isSupportedLocale(value.language) ? value.language : DEFAULT_VIEW_SETTINGS.language,
    filters3d: sanitizeFilters3d(value.filters3d),
    display3d: sanitizeDisplay3d(value.display3d),
  };
}

// A theme color variable as hex: Obsidian's --color-accent holds hsl(), themes may set 3/4/6/8-digit hex, rgb(), or color(srgb ...).
export function cssColorToHex(css: string): string | undefined {
  const text = css.trim(), byte = (n: number) => Math.round(Math.min(255, Math.max(0, n))).toString(16).padStart(2, '0');
  const hex6 = /^#([0-9a-f]{6})(?:[0-9a-f]{2})?$/i.exec(text);
  if (hex6) return '#' + hex6[1]!.toLowerCase();
  const hex3 = /^#([0-9a-f])([0-9a-f])([0-9a-f])(?:[0-9a-f])?$/i.exec(text);
  if (hex3) return '#' + `${hex3[1]}${hex3[1]}${hex3[2]}${hex3[2]}${hex3[3]}${hex3[3]}`.toLowerCase();
  const rgb = /^rgba?\(\s*([\d.]+)[,\s]+([\d.]+)[,\s]+([\d.]+)/.exec(text);
  if (rgb) return '#' + rgb.slice(1, 4).map(n => byte(Number(n))).join('');
  const srgb = /^color\(\s*srgb\s+([\d.]+)\s+([\d.]+)\s+([\d.]+)/i.exec(text);
  if (srgb) return '#' + srgb.slice(1, 4).map(n => byte(Number(n) * 255)).join('');
  const hsl = /^hsla?\(\s*([\d.]+)(?:deg)?[,\s]+([\d.]+)%[,\s]+([\d.]+)%/.exec(text);
  if (!hsl) return undefined;
  // CSS Color 4's hsl-to-rgb: f(0), f(8) and f(4) are red, green and blue.
  const h = Number(hsl[1]) % 360, s = Number(hsl[2]) / 100, l = Number(hsl[3]) / 100, a = s * Math.min(l, 1 - l);
  const f = (n: number) => { const k = (n + h / 30) % 12; return l - a * Math.max(-1, Math.min(k - 3, 9 - k, 1)); };
  return '#' + [0, 8, 4].map(n => byte(f(n) * 255)).join('');
}
