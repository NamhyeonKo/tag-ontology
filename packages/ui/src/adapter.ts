import type { Suggestion } from 'tag-ontology';
import {
  cssColorToHex,
  type FocusMode,
  type Forces,
  type GraphDisplay2D,
  type GraphFilters2D,
  type GraphMode,
  type GraphThemeColors,
  type TagSizeBasis,
  type TagSizeMode,
} from 'tag-ontology/view';

export type UiIconName =
  | 'file-text'
  | 'link'
  | 'book-open-check'
  | 'share-2'
  | 'brain-circuit'
  | 'network'
  | 'list-tree'
  | 'box'
  | 'waypoints'
  | 'chevrons-down-up'
  | 'chevrons-up-down'
  | 'scan'
  | 'home'
  | 'locate-fixed'
  | 'settings'
  | 'rotate-ccw'
  | 'x'
  | 'plus'
  | 'minus'
  | 'save'
  | 'chevron-right'
  | 'chevron-down'
  | 'external-link'
  | 'eye'
  | 'trash-2'
  | 'search'
  | 'palette'
  | 'bookmark-plus'
  | 'git-branch'
  | 'arrow-up-circle'
  | 'arrow-down-to-line';

export interface ContextMenuItem {
  label: string;
  icon?: UiIconName;
  danger?: boolean;
  checked?: boolean;
  separatorBefore?: boolean;
  action: () => void | Promise<void>;
}

export interface ContextMenuTrigger {
  clientX: number;
  clientY: number;
  anchor?: HTMLElement;
}

export type TooltipPlacement = 'top' | 'right' | 'bottom' | 'left';

export interface ResolvedTheme {
  colors: GraphThemeColors;
  font: string;
}

export interface GraphFiltersState extends GraphFilters2D {
  attachments?: boolean;
  existingOnly?: boolean;
}

export interface GraphDisplayState extends GraphDisplay2D {
  perspectiveLabels: boolean;
  labelSize: number;
}

export interface GraphForcesState extends Forces {
  dragTension: boolean;
}

export interface SharedGraphState {
  layout: GraphMode;
  expanded: string[];
  showNotes: boolean;
  showRelated: boolean;
  filters: GraphFiltersState;
  display: GraphDisplayState;
  forces: GraphForcesState;
}

export interface SharedGraphStatePatch {
  layout?: GraphMode;
  expanded?: string[];
  showNotes?: boolean;
  showRelated?: boolean;
  filters?: Partial<GraphFiltersState>;
  display?: Partial<GraphDisplayState>;
  forces?: Partial<GraphForcesState>;
}

export interface SharedGraphSettingsPatch {
  tagSizeMode?: TagSizeMode;
  tagSizeBasis?: TagSizeBasis;
  noteLinkSize?: boolean;
  focusMode?: FocusMode;
}

export const DEFAULT_GRAPH_THEME: GraphThemeColors = {
  background: '#1e1e1e',
  note: '#b8b8b8',
  tag: '#55c26a',
  attachment: '#b8b8b8',
  unresolved: '#888888',
  line: '#5a5a5a',
  text: '#dadada',
  accent: '#8b6cef',
};

export const LIGHT_GRAPH_THEME: GraphThemeColors = {
  background: '#ffffff',
  note: '#666666',
  tag: '#388e3c',
  attachment: '#666666',
  unresolved: '#999999',
  line: '#d4d4d4',
  text: '#222222',
  accent: '#7c3aed',
};

/** True when the host document explicitly signals a light theme (Obsidian or VS Code). */
export function isLightDocument(doc: Document): boolean {
  const classList = (doc.body as { classList?: { contains?: (cls: string) => boolean } } | null | undefined)?.classList;
  const contains = classList?.contains;
  return typeof contains === 'function' && (contains.call(classList, 'theme-light') || contains.call(classList, 'vscode-light'));
}

/**
 * Create a CSS-variable color reader that resolves any CSS color expression
 * (`#fff`, `white`, `hsl(... calc(...))`, `oklch(...)`, `color-mix(...)`, `light-dark(...)`)
 * by falling back to a single temporary probe element when `cssColorToHex` cannot parse the raw token.
 */
export function readCssColors(
  doc: Document,
  container?: HTMLElement | null,
): { read: (names: readonly string[], fallback: string) => string; font: string; dispose: () => void } {
  const win = doc.defaultView;
  const isConnected = container ? (container as { isConnected?: boolean }).isConnected !== false : false;
  const target = (isConnected ? container : (doc.body as HTMLElement | null | undefined)) ?? undefined;
  if (!win || typeof win.getComputedStyle !== 'function' || !target) {
    return { read: (_names, fallback) => fallback, font: 'sans-serif', dispose: () => {} };
  }
  const style = win.getComputedStyle(target);
  let probe: HTMLElement | undefined;

  const resolveViaProbe = (name: string): string | undefined => {
    const create = (doc as unknown as { createElement?: (tag: string) => HTMLElement }).createElement;
    if (typeof create !== 'function' || typeof target.appendChild !== 'function') return undefined;
    if (!probe) {
      probe = create.call(doc, 'span');
      probe.style.display = 'none';
      target.appendChild(probe);
    }
    probe.style.color = '';
    probe.style.color = `var(${name})`;
    const computed = win.getComputedStyle(probe).color;
    return computed ? cssColorToHex(computed) : undefined;
  };

  const read = (names: readonly string[], fallback: string): string => {
    for (const name of names) {
      const raw = style.getPropertyValue(name).trim();
      if (!raw) continue;
      const parsed = cssColorToHex(raw) ?? resolveViaProbe(name);
      if (parsed) return parsed;
    }
    return fallback;
  };

  const font = style.fontFamily || (() => {
    const raw = style.getPropertyValue('--font-interface').trim();
    return raw && !raw.includes('var(') ? raw : 'sans-serif';
  })();

  const dispose = (): void => {
    if (probe && probe.parentNode) probe.parentNode.removeChild(probe);
    probe = undefined;
  };

  return { read, font, dispose };
}

/** Read standard `--to-graph-*` / Obsidian `--graph-*` CSS variables from a document body or container. */
export function readDefaultGraphTheme(doc: Document, container?: HTMLElement | null): ResolvedTheme {
  const fallback = isLightDocument(doc) ? LIGHT_GRAPH_THEME : DEFAULT_GRAPH_THEME;
  const reader = readCssColors(doc, container);
  try {
    return {
      colors: {
        background: reader.read(['--to-graph-bg', '--graph-bg', '--background-primary'], fallback.background),
        note: reader.read(['--to-graph-node', '--graph-node', '--text-muted'], fallback.note),
        tag: reader.read(['--to-graph-node-tag', '--graph-node-tag'], fallback.tag),
        attachment: reader.read(['--to-graph-node-attachment', '--graph-node-attachment', '--graph-node'], fallback.attachment!),
        unresolved: reader.read(['--to-graph-node-unresolved', '--graph-node-unresolved', '--text-faint'], fallback.unresolved!),
        line: reader.read(['--to-graph-line', '--graph-line', '--background-modifier-border'], fallback.line),
        text: reader.read(['--to-graph-text', '--graph-text', '--text-normal'], fallback.text),
        accent: reader.read(['--to-color-accent', '--color-accent', '--interactive-accent'], fallback.accent),
      },
      font: reader.font,
    };
  } finally {
    reader.dispose();
  }
}

/**
 * Narrow semantic bridge between shared `@tag-ontology/ui` views and a host environment
 * (Obsidian plugin, VS Code webview, or standalone/MCP web app).
 */
export interface GraphHostAdapter {
  /** True on touch/mobile form factors (enables touch hit areas, long-press menus, compact controls, and expansion guards). */
  readonly isMobile?: boolean;
  /** Render a host-provided icon inside `target` (Obsidian `setIcon`, VS Code SVG, etc.). */
  renderIcon(target: HTMLElement, name: UiIconName): void;
  /** Optional host tooltip attachment; defaults to setting `title` and `aria-label`. */
  setTooltip?(target: HTMLElement, text: string, placement?: TooltipPlacement): void;
  /** Show a context menu using host-native UI (Obsidian `Menu`, VS Code `PopupMenu`, or web menu). */
  showContextMenu(trigger: ContextMenuTrigger, items: readonly ContextMenuItem[]): void;
  /** Optional custom theme reader; defaults to `readDefaultGraphTheme(doc)`. */
  readTheme?(doc: Document): ResolvedTheme;
  /** Open a note by vault-relative path. */
  openNote(path: string): void | Promise<void>;
  /** Notify host when the user selects or clears a tag. */
  onSelectTag?(tag: string | null): void | Promise<void>;
  /** Notify host when the user double-clicks / toggles a tag's expansion. */
  onToggleExpand?(tag: string): void | Promise<void>;
  /** Notify host to open the dictionary check view. */
  onOpenCheck?(): void | Promise<void>;
  /** Notify host to open a graph mode in a new tab/panel. */
  onOpenInNewTab?(mode: GraphMode): void | Promise<void>;
  /** Notify host to show a transient notice/toast message (e.g. mobile large-expand warning). */
  notify?(message: string): void;
  /** Return autocomplete suggestions for a tag query (used by MindMap/Explorer start pickers). */
  suggestTags?(query: string): Suggestion[];
  /**
   * Optional host-native search autocomplete attachment (e.g. Obsidian `AbstractInputSuggest`).
   * Returns a cleanup function. When omitted, `@tag-ontology/ui` attaches its built-in pure-DOM popover.
   */
  attachSearchSuggest?(
    input: HTMLInputElement,
    source: (query: string) => Suggestion[],
    choose: (tag: string) => void,
  ): () => void;
}
