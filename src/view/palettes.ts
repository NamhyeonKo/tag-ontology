import { PALETTE_PRESETS, paletteFor, samePalette } from './colors.ts';
import { t, translatePaletteSource } from './i18n/index.ts';
import { isPaletteName, type ViewSettings } from './settings.ts';

export class PaletteValidationError extends Error {
  readonly code: 'invalid-name' | 'duplicate-name';
  constructor(code: 'invalid-name' | 'duplicate-name', message: string) {
    super(message);
    this.code = code;
  }
}

export function paletteSelection(settings: ViewSettings): string {
  return settings.hierarchyPalettePreset || Object.keys(PALETTE_PRESETS).find(key =>
    samePalette(settings.hierarchyPalette, paletteFor(PALETTE_PRESETS[key]!, settings.hierarchyPalette.length))) || 'custom';
}

export function paletteGroups(settings: ViewSettings): { label: string; options: { value: string; label: string }[] }[] {
  return [
    { label: t('palettes.examples'), options: Object.entries(PALETTE_PRESETS).map(([value, preset]) => ({ value, label: translatePaletteSource(preset.name) })) },
    { label: t('palettes.workingCopy'), options: settings.customHierarchyPalette.length || paletteSelection(settings) === 'custom'
      ? [{ value: 'custom', label: settings.workingPaletteSource
        ? t('palettes.workingCopyFrom', { source: translatePaletteSource(settings.workingPaletteSource) })
        : t('palettes.workingCopy') }] : [] },
    { label: t('palettes.myPalettes'), options: settings.savedHierarchyPalettes.map(palette => ({ value: 'saved:' + palette.name, label: palette.name })) },
  ];
}

export function choosePalette(settings: ViewSettings, key: string): Pick<ViewSettings, 'hierarchyPalette' | 'hierarchyPalettePreset'> | undefined {
  const preset = Object.hasOwn(PALETTE_PRESETS, key) ? PALETTE_PRESETS[key] : undefined;
  const saved = settings.savedHierarchyPalettes.find(palette => 'saved:' + palette.name === key);
  const colors = preset ? paletteFor(preset, settings.hierarchyPalette.length) : saved?.colors
    ?? (key === 'custom' ? settings.customHierarchyPalette.length ? settings.customHierarchyPalette : settings.hierarchyPalette : undefined);
  return colors ? { hierarchyPalette: [...colors], hierarchyPalettePreset: key } : undefined;
}

export function resizePalette(settings: ViewSettings, delta: 1 | -1): ReturnType<typeof editPalette> | ReturnType<typeof choosePalette> {
  const count = settings.hierarchyPalette.length + delta;
  if (count < 1) return;
  const key = paletteSelection(settings);
  if (Object.hasOwn(PALETTE_PRESETS, key)) return { hierarchyPalette: paletteFor(PALETTE_PRESETS[key]!, count), hierarchyPalettePreset: key };
  return editPalette(settings, delta > 0 ? [...settings.hierarchyPalette, settings.hierarchyPalette.at(-1)!] : settings.hierarchyPalette.slice(0, -1));
}

export function editPalette(settings: ViewSettings, colors: readonly string[]): Pick<ViewSettings, 'hierarchyPalette' | 'hierarchyPalettePreset' | 'customHierarchyPalette' | 'workingPaletteSource'> {
  const key = paletteSelection(settings);
  return { hierarchyPalette: [...colors], hierarchyPalettePreset: 'custom', customHierarchyPalette: [...colors],
    workingPaletteSource: key === 'custom' ? settings.workingPaletteSource : PALETTE_PRESETS[key]?.name
      ?? settings.savedHierarchyPalettes.find(palette => 'saved:' + palette.name === key)?.name ?? 'Palette' };
}

export function savePalette(settings: ViewSettings, input: string): Pick<ViewSettings, 'savedHierarchyPalettes' | 'hierarchyPalettePreset' | 'customHierarchyPalette' | 'workingPaletteSource'> {
  if (!isPaletteName(input)) throw new PaletteValidationError('invalid-name', 'Enter a palette name of 1–80 characters, without line breaks.');
  const name = input.trim();
  if (settings.savedHierarchyPalettes.some(palette => palette.name.toLowerCase() === name.toLowerCase())) throw new PaletteValidationError('duplicate-name', 'A palette with this name already exists. Choose another name.');
  const working = paletteSelection(settings) === 'custom';
  return { savedHierarchyPalettes: [...settings.savedHierarchyPalettes, { name, colors: [...settings.hierarchyPalette] }],
    hierarchyPalettePreset: 'saved:' + name, customHierarchyPalette: working ? [] : [...settings.customHierarchyPalette],
    workingPaletteSource: working ? '' : settings.workingPaletteSource };
}

export function deletePalette(settings: ViewSettings, name: string) {
  if (!settings.savedHierarchyPalettes.some(palette => palette.name === name)) return;
  return { savedHierarchyPalettes: settings.savedHierarchyPalettes.filter(palette => palette.name !== name),
    ...(paletteSelection(settings) === 'saved:' + name ? choosePalette(settings, 'default') : {}) };
}
