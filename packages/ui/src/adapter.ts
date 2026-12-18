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

/** Read standard `--to-graph-*` / Obsidian `--graph-*` CSS variables from a document body. */
export function readDefaultGraphTheme(doc: Document): ResolvedTheme {
  const win = doc.defaultView;
  const body = doc.body as HTMLElement | null | undefined;
  if (!win || typeof win.getComputedStyle !== 'function' || !body) {
    return { colors: { ...DEFAULT_GRAPH_THEME }, font: 'sans-serif' };
  }
  const style = win.getComputedStyle(body);
  const hex = (names: readonly string[], fallback: string): string => {
    for (const name of names) {
      const raw = style.getPropertyValue(name);
      const parsed = raw ? cssColorToHex(raw) : undefined;
      if (parsed) return parsed;
    }
    return fallback;
  };
  return {
    colors: {
      background: hex(['--to-graph-bg', '--graph-bg', '--background-primary'], DEFAULT_GRAPH_THEME.background),
      note: hex(['--to-graph-node', '--graph-node', '--text-muted'], DEFAULT_GRAPH_THEME.note),
      tag: hex(['--to-graph-node-tag', '--graph-node-tag'], DEFAULT_GRAPH_THEME.tag),
      attachment: hex(['--to-graph-node-attachment', '--graph-node-attachment', '--graph-node'], DEFAULT_GRAPH_THEME.attachment!),
      unresolved: hex(['--to-graph-node-unresolved', '--graph-node-unresolved', '--text-faint'], DEFAULT_GRAPH_THEME.unresolved!),
      line: hex(['--to-graph-line', '--graph-line', '--background-modifier-border'], DEFAULT_GRAPH_THEME.line),
      text: hex(['--to-graph-text', '--graph-text', '--text-normal'], DEFAULT_GRAPH_THEME.text),
      accent: hex(['--to-color-accent', '--color-accent', '--interactive-accent'], DEFAULT_GRAPH_THEME.accent),
    },
    font: style.fontFamily || (() => {
      const raw = style.getPropertyValue('--font-interface').trim();
      return raw && !raw.includes('var(') ? raw : 'sans-serif';
    })(),
  };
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
