import {
  DEFAULT_VIEW_SETTINGS,
  FOCUS_MODES,
  FORCES,
  LABEL_SIZE,
  LINK_THICKNESS,
  NODE_SIZE,
  TAG_SIZE_BASES,
  TAG_SIZE_MODES,
  TEXT_FADE,
  t,
  type FocusMode,
  type Forces,
  type StringMessageKey,
  type TagSizeBasis,
  type TagSizeMode,
  type ViewSettings,
} from 'tag-ontology/view';
import type {
  GraphHostAdapter,
  SharedGraphSettingsPatch,
  SharedGraphState,
  SharedGraphStatePatch,
} from '../adapter.ts';
import { applyTooltip, clearEl, createEl } from '../dom.ts';

export interface GraphControlsCallbacks {
  onPatch(patch: SharedGraphStatePatch): void;
  onSettingsPatch(patch: SharedGraphSettingsPatch): void;
}

export interface GraphControlsOptions {
  /** Show Attachments and Existing files only toggles (Obsidian vault filters). */
  showVaultFilters?: boolean;
}

type SectionKey = 'filters' | 'display' | 'forces';
type DisplaySettingsState = Pick<ViewSettings, 'tagSizeMode' | 'tagSizeBasis' | 'noteLinkSize' | 'focusMode'>;

const FORCE_LABELS: Record<keyof Forces, StringMessageKey> = {
  center: 'controls3d.centerForce',
  repel: 'controls3d.repelForce',
  link: 'controls3d.linkForce',
  distance: 'controls3d.linkDistance',
};

const TAG_SIZE_MODE_LABELS: Record<TagSizeMode, StringMessageKey> = {
  visible: 'settings.graph.tagSizeMode.visible',
  cumulative: 'settings.graph.tagSizeMode.cumulative',
  expanded: 'settings.graph.tagSizeMode.expanded',
};

const TAG_SIZE_BASIS_LABELS: Record<TagSizeBasis, StringMessageKey> = {
  tag: 'settings.graph.tagSizeBasis.tag',
  link: 'settings.graph.tagSizeBasis.link',
  'tag+link': 'settings.graph.tagSizeBasis.tagLink',
};

const FOCUS_MODE_LABELS: Record<FocusMode, StringMessageKey> = {
  off: 'settings.focus.mode.off',
  neighbors: 'settings.focus.mode.neighbors',
  'direct+notes': 'settings.focus.mode.directNotes',
  branch: 'settings.focus.mode.branch',
  'branch+direct-notes': 'settings.focus.mode.branchDirectNotes',
  'branch+notes': 'settings.focus.mode.branchNotes',
};

const defaultFilters = (showVaultFilters: boolean) => ({
  search: '',
  orphans: DEFAULT_VIEW_SETTINGS.filters3d.orphans,
  ...(showVaultFilters && {
    attachments: DEFAULT_VIEW_SETTINGS.filters3d.attachments,
    existingOnly: DEFAULT_VIEW_SETTINGS.filters3d.existingOnly,
  }),
});

const defaultDisplay = () => ({
  ...DEFAULT_VIEW_SETTINGS.display3d,
  perspectiveLabels: DEFAULT_VIEW_SETTINGS.perspectiveLabels,
  labelSize: DEFAULT_VIEW_SETTINGS.labelSize,
});

const defaultDisplaySettings = (): DisplaySettingsState => ({
  tagSizeMode: DEFAULT_VIEW_SETTINGS.tagSizeMode,
  tagSizeBasis: DEFAULT_VIEW_SETTINGS.tagSizeBasis,
  noteLinkSize: DEFAULT_VIEW_SETTINGS.noteLinkSize,
  focusMode: DEFAULT_VIEW_SETTINGS.focusMode,
});

const defaultForces = () => ({ ...DEFAULT_VIEW_SETTINGS.forces3d, dragTension: DEFAULT_VIEW_SETTINGS.dragTension3d });

/**
 * Collapsible Obsidian-style gear settings panel (Filters, Display, Forces).
 * Uses Obsidian's exact `.graph-controls` / `.tree-item` / `.setting-item` / `.checkbox-container` / `.slider` / `.dropdown`
 * DOM structure so it inherits Obsidian's native graph theme automatically and matches that same clean style in VS Code & Web.
 */
export class GraphControls {
  private readonly panel: HTMLElement;
  private readonly adapter: Pick<GraphHostAdapter, 'isMobile' | 'renderIcon' | 'setTooltip'>;
  private readonly callbacks: GraphControlsCallbacks;
  private readonly collapsed = new Set<SectionKey>();
  private readonly showVaultFilters: boolean;
  private state: SharedGraphState;
  private viewSettings: DisplaySettingsState = defaultDisplaySettings();
  private searchTimer: ReturnType<typeof setTimeout> | undefined;
  private sliderTimer: ReturnType<typeof setTimeout> | undefined;
  private syncs: (() => void)[] = [];
  private isOpen = false;

  constructor(
    root: HTMLElement,
    adapter: Pick<GraphHostAdapter, 'isMobile' | 'renderIcon' | 'setTooltip'>,
    callbacks: GraphControlsCallbacks,
    options?: GraphControlsOptions,
  ) {
    this.adapter = adapter;
    this.callbacks = callbacks;
    this.showVaultFilters = Boolean(options?.showVaultFilters);
    this.state = {
      layout: 'force',
      expanded: [],
      showNotes: DEFAULT_VIEW_SETTINGS.showNotes,
      showRelated: DEFAULT_VIEW_SETTINGS.showRelated,
      filters: defaultFilters(this.showVaultFilters),
      display: defaultDisplay(),
      forces: defaultForces(),
    };
    this.panel = createEl(root, 'div', {
      cls: adapter.isMobile
        ? 'graph-controls is-close tag-ontology-3d-controls tag-ontology-graph-controls is-mobile'
        : 'graph-controls is-close tag-ontology-3d-controls tag-ontology-graph-controls',
    });
    this.render();
  }

  sync(state: SharedGraphState): void {
    this.state = state;
    for (const fn of this.syncs) fn();
  }

  syncSettings(settings: ViewSettings): void {
    this.viewSettings = {
      tagSizeMode: settings.tagSizeMode,
      tagSizeBasis: settings.tagSizeBasis,
      noteLinkSize: settings.noteLinkSize,
      focusMode: settings.focusMode,
    };
    for (const fn of this.syncs) fn();
  }

  refreshLocale(): void {
    this.render();
  }

  setHidden(hidden: boolean): void {
    this.panel.hidden = hidden;
  }

  destroy(): void {
    if (this.searchTimer !== undefined) {
      clearTimeout(this.searchTimer);
      this.searchTimer = undefined;
    }
    if (this.sliderTimer !== undefined) {
      clearTimeout(this.sliderTimer);
      this.sliderTimer = undefined;
    }
    this.panel.remove();
  }

  private emitDebouncedSlider(patch: SharedGraphStatePatch): void {
    if (this.sliderTimer !== undefined) clearTimeout(this.sliderTimer);
    this.sliderTimer = setTimeout(() => {
      this.sliderTimer = undefined;
      this.callbacks.onPatch(patch);
    }, 60);
  }

  private flushSlider(patch: SharedGraphStatePatch): void {
    if (this.sliderTimer !== undefined) {
      clearTimeout(this.sliderTimer);
      this.sliderTimer = undefined;
    }
    this.callbacks.onPatch(patch);
  }

  private resetDefaults(section: SectionKey | 'all'): void {
    if ((section === 'filters' || section === 'all') && this.searchTimer !== undefined) {
      clearTimeout(this.searchTimer);
      this.searchTimer = undefined;
    }
    if (this.sliderTimer !== undefined && (section === 'display' || section === 'forces' || section === 'all')) {
      clearTimeout(this.sliderTimer);
      this.sliderTimer = undefined;
    }
    const patch: SharedGraphStatePatch = {};
    if (section === 'filters' || section === 'all') patch.filters = defaultFilters(this.showVaultFilters);
    if (section === 'display' || section === 'all') patch.display = defaultDisplay();
    if (section === 'forces' || section === 'all') patch.forces = defaultForces();
    const settingsPatch: SharedGraphSettingsPatch | undefined =
      section === 'display' || section === 'all' ? defaultDisplaySettings() : undefined;
    this.state = {
      ...this.state,
      ...(patch.filters && { filters: { ...this.state.filters, ...patch.filters } }),
      ...(patch.display && { display: { ...this.state.display, ...patch.display } }),
      ...(patch.forces && { forces: { ...this.state.forces, ...patch.forces } }),
    };
    if (settingsPatch) {
      this.viewSettings = { ...this.viewSettings, ...settingsPatch };
    }
    this.sync(this.state);
    this.callbacks.onPatch(patch);
    if (settingsPatch) {
      this.callbacks.onSettingsPatch(settingsPatch);
    }
  }

  private render(): void {
    clearEl(this.panel);
    this.panel.classList.toggle('is-close', !this.isOpen);
    this.syncs = [];

    const makeHeaderBtn = (modCls: string, icon: 'rotate-ccw' | 'x' | 'settings', label: string, onClick: () => void) => {
      const btn = createEl(this.panel, 'button', {
        cls: `clickable-icon graph-controls-button ${modCls}`,
        attrs: { type: 'button' },
      });
      this.adapter.renderIcon(btn, icon);
      applyTooltip(this.adapter, btn, label, 'left');
      btn.addEventListener('click', onClick);
      return btn;
    };

    makeHeaderBtn('mod-reset', 'rotate-ccw', t('controls3d.restoreAll'), () => {
      this.resetDefaults('all');
    });
    makeHeaderBtn('mod-close', 'x', t('controls3d.close'), () => {
      this.isOpen = false;
      this.panel.classList.add('is-close');
    });
    makeHeaderBtn('mod-open', 'settings', t('controls3d.openSettings'), () => {
      this.isOpen = true;
      this.sync(this.state);
      this.panel.classList.remove('is-close');
    });

    const section = (key: SectionKey, title: string, onReset?: () => void): HTMLElement => {
      const box = createEl(this.panel, 'div', { cls: 'tree-item graph-control-section' });
      const heading = createEl(box, 'div', {
        cls: 'tree-item-self mod-collapsible',
        attrs: { role: 'button', tabindex: '0', 'aria-expanded': String(!this.collapsed.has(key)) },
      });
      const icon = createEl(heading, 'div', { cls: 'tree-item-icon collapse-icon' });
      this.adapter.renderIcon(icon, 'chevron-down');
      const inner = createEl(heading, 'div', { cls: 'tree-item-inner' });
      createEl(inner, 'header', { cls: 'graph-control-section-header', text: title });
      if (onReset) {
        const resetLabel = `${title}: ${t('common.restoreDefaults')}`;
        const resetBtn = createEl(heading, 'button', {
          cls: 'clickable-icon tag-ontology-section-reset',
          attrs: { type: 'button', 'aria-label': resetLabel },
        });
        this.adapter.renderIcon(resetBtn, 'rotate-ccw');
        applyTooltip(this.adapter, resetBtn, resetLabel, 'left');
        resetBtn.addEventListener('click', event => {
          event.stopPropagation();
          onReset();
        });
        resetBtn.addEventListener('keydown', event => {
          if (event.key === 'Enter' || event.key === ' ') {
            event.stopPropagation();
          }
        });
      }
      const body = createEl(box, 'div', { cls: 'tree-item-children' });
      const apply = (collapsed: boolean) => {
        box.classList.toggle('is-collapsed', collapsed);
        icon.classList.toggle('is-collapsed', collapsed);
        body.hidden = collapsed;
        heading.setAttribute('aria-expanded', String(!collapsed));
      };
      apply(this.collapsed.has(key));
      const toggle = () => {
        const next = !this.collapsed.has(key);
        if (next) this.collapsed.add(key);
        else this.collapsed.delete(key);
        apply(next);
      };
      heading.addEventListener('click', toggle);
      heading.addEventListener('keydown', event => {
        if (event.key === 'Enter' || event.key === ' ') {
          event.preventDefault();
          toggle();
        }
      });
      return body;
    };

    const addToggle = (
      parent: HTMLElement,
      nameKey: StringMessageKey,
      tooltipKey: StringMessageKey,
      get: () => boolean,
      set: (value: boolean) => void,
    ): HTMLElement => {
      const row = createEl(parent, 'div', { cls: 'setting-item mod-toggle' });
      const info = createEl(row, 'div', { cls: 'setting-item-info' });
      const nameEl = createEl(info, 'div', { cls: 'setting-item-name', text: t(nameKey) });
      applyTooltip(this.adapter, nameEl, t(tooltipKey), 'left');
      const control = createEl(row, 'div', { cls: 'setting-item-control' });
      const toggleEl = createEl(control, 'div', { cls: 'checkbox-container' });
      const input = createEl(toggleEl, 'input', { attrs: { type: 'checkbox', tabindex: '0', 'aria-label': t(nameKey) } });
      const applyChecked = (val: boolean) => {
        input.checked = val;
        toggleEl.classList.toggle('is-enabled', val);
      };
      applyChecked(get());
      toggleEl.addEventListener('click', event => {
        if (event.target === input) return;
        const next = !get();
        applyChecked(next);
        set(next);
      });
      input.addEventListener('change', () => {
        const next = input.checked;
        applyChecked(next);
        if (next !== get()) set(next);
      });
      this.syncs.push(() => {
        applyChecked(get());
      });
      return row;
    };

    const addSlider = (
      parent: HTMLElement,
      nameKey: StringMessageKey,
      range: { min: number; max: number; step: number },
      get: () => number,
      onInput: (value: number) => void,
      onCommit: (value: number) => void,
    ) => {
      const row = createEl(parent, 'div', { cls: 'setting-item mod-slider' });
      const info = createEl(row, 'div', { cls: 'setting-item-info' });
      createEl(info, 'div', { cls: 'setting-item-name', text: t(nameKey) });
      const control = createEl(row, 'div', { cls: 'setting-item-control' });
      const valueEl = createEl(control, 'span', { cls: 'tag-ontology-slider-value' });
      const input = createEl(control, 'input', {
        cls: 'slider',
        attrs: {
          type: 'range',
          min: String(range.min),
          max: String(range.max),
          step: String(range.step),
          'aria-label': t(nameKey),
        },
      });
      const formatValue = (val: number) => (range.step >= 1 ? String(Math.round(val)) : val.toFixed(2));
      const syncProgress = () => {
        const val = Number(input.value);
        const span = range.max - range.min;
        const pct = span > 0 ? Math.min(100, Math.max(0, ((val - range.min) / span) * 100)) : 0;
        input.style.setProperty('--slider-pct', `${pct}%`);
        valueEl.textContent = formatValue(val);
      };
      input.value = String(get());
      syncProgress();
      input.addEventListener('input', () => {
        syncProgress();
        onInput(Number(input.value));
      });
      input.addEventListener('change', () => {
        syncProgress();
        onCommit(Number(input.value));
      });
      this.syncs.push(() => {
        input.value = String(get());
        syncProgress();
      });
    };

    const addSelect = <T extends string>(
      parent: HTMLElement,
      nameKey: StringMessageKey,
      tooltipKey: StringMessageKey,
      choices: readonly T[],
      labelFor: (choice: T) => StringMessageKey,
      get: () => T,
      set: (value: T) => void,
    ) => {
      const row = createEl(parent, 'div', { cls: 'setting-item mod-dropdown' });
      const info = createEl(row, 'div', { cls: 'setting-item-info' });
      const nameEl = createEl(info, 'div', { cls: 'setting-item-name', text: t(nameKey) });
      applyTooltip(this.adapter, nameEl, t(tooltipKey), 'left');
      const control = createEl(row, 'div', { cls: 'setting-item-control' });
      const select = createEl(control, 'select', { cls: 'dropdown', attrs: { 'aria-label': t(nameKey) } });
      for (const choice of choices) {
        createEl(select, 'option', { text: t(labelFor(choice)), attrs: { value: choice } });
      }
      select.value = get();
      select.addEventListener('change', () => {
        const next = select.value as T;
        if (next !== get()) set(next);
      });
      this.syncs.push(() => {
        select.value = get();
      });
    };

    // Filters section (uses the panel's existing top-right reset button)
    const filters = section('filters', t('controls3d.filtersSection'));
    const searchRow = createEl(filters, 'div', { cls: 'setting-item mod-search-setting' });
    const searchControl = createEl(searchRow, 'div', { cls: 'setting-item-control' });
    const searchContainer = createEl(searchControl, 'div', { cls: 'search-input-container' });
    const searchInput = createEl(searchContainer, 'input', {
      attrs: {
        type: 'search',
        enterkeyhint: 'search',
        placeholder: t('controls3d.searchPlaceholder'),
        'aria-label': t('controls3d.searchPlaceholder'),
      },
    });
    const clearBtn = createEl(searchContainer, 'div', {
      cls: 'search-input-clear-button',
      attrs: { role: 'button', 'aria-label': t('controls3d.close') },
    });
    const syncClear = () => {
      clearBtn.hidden = !searchInput.value;
    };
    searchInput.value = this.state.filters.search;
    syncClear();
    const updateSearch = (raw: string, immediate = false) => {
      const next = raw.slice(0, 500);
      syncClear();
      if (next === this.state.filters.search) return;
      this.state = { ...this.state, filters: { ...this.state.filters, search: next } };
      if (this.searchTimer !== undefined) {
        clearTimeout(this.searchTimer);
        this.searchTimer = undefined;
      }
      if (immediate) {
        this.callbacks.onPatch({ filters: { search: next } });
      } else {
        this.searchTimer = setTimeout(() => {
          this.searchTimer = undefined;
          this.callbacks.onPatch({ filters: { search: next } });
        }, 150);
      }
    };
    searchInput.addEventListener('input', () => {
      updateSearch(searchInput.value);
    });
    clearBtn.addEventListener('click', () => {
      searchInput.value = '';
      updateSearch('', true);
      searchInput.focus();
    });
    this.syncs.push(() => {
      if (searchInput.value !== this.state.filters.search) {
        searchInput.value = this.state.filters.search;
      }
      syncClear();
    });

    if (this.showVaultFilters) {
      addToggle(
        filters,
        'controls3d.attachments',
        'controls3d.attachmentsTooltip',
        () => Boolean(this.state.filters.attachments),
        value => {
          this.state = { ...this.state, filters: { ...this.state.filters, attachments: value } };
          this.callbacks.onPatch({ filters: { attachments: value } });
        },
      );
      addToggle(
        filters,
        'controls3d.existingOnly',
        'controls3d.existingOnlyTooltip',
        () => this.state.filters.existingOnly !== false,
        value => {
          this.state = { ...this.state, filters: { ...this.state.filters, existingOnly: value } };
          this.callbacks.onPatch({ filters: { existingOnly: value } });
        },
      );
    }
    addToggle(
      filters,
      'controls3d.orphans',
      'controls3d.orphansTooltip',
      () => this.state.filters.orphans,
      value => {
        this.state = { ...this.state, filters: { ...this.state.filters, orphans: value } };
        this.callbacks.onPatch({ filters: { orphans: value } });
      },
    );
    // Display section
    const display = section('display', t('controls3d.displaySection'), () => {
      this.resetDefaults('display');
    });
    addToggle(
      display,
      'controls3d.arrows',
      'controls3d.arrowsTooltip',
      () => this.state.display.arrows,
      value => {
        this.state = { ...this.state, display: { ...this.state.display, arrows: value } };
        this.callbacks.onPatch({ display: { arrows: value } });
      },
    );
    const bindDisplaySlider = (
      key: 'textFadeThreshold' | 'nodeSize' | 'linkThickness' | 'labelSize',
      nameKey: StringMessageKey,
      range: { min: number; max: number; step: number },
    ) => {
      addSlider(
        display,
        nameKey,
        range,
        () => this.state.display[key],
        value => {
          this.state = { ...this.state, display: { ...this.state.display, [key]: value } };
          this.emitDebouncedSlider({ display: { [key]: value } });
        },
        value => {
          this.state = { ...this.state, display: { ...this.state.display, [key]: value } };
          this.flushSlider({ display: { [key]: value } });
        },
      );
    };
    bindDisplaySlider('textFadeThreshold', 'controls3d.textFadeThreshold', TEXT_FADE);
    bindDisplaySlider('nodeSize', 'controls3d.nodeSize', NODE_SIZE);
    bindDisplaySlider('linkThickness', 'controls3d.linkThickness', LINK_THICKNESS);
    const perspectiveRow = addToggle(
      display,
      'controls3d.perspectiveLabels',
      'controls3d.perspectiveLabelsTooltip',
      () => this.state.display.perspectiveLabels,
      value => {
        this.state = { ...this.state, display: { ...this.state.display, perspectiveLabels: value } };
        this.callbacks.onPatch({ display: { perspectiveLabels: value } });
      },
    );
    perspectiveRow.hidden = this.state.layout !== '3d';
    this.syncs.push(() => {
      perspectiveRow.hidden = this.state.layout !== '3d';
    });
    bindDisplaySlider('labelSize', 'controls3d.labelSize', LABEL_SIZE);
    addSelect(
      display,
      'settings.graph.tagSizeMode.name',
      'settings.graph.tagSizeMode.desc',
      TAG_SIZE_MODES,
      choice => TAG_SIZE_MODE_LABELS[choice],
      () => this.viewSettings.tagSizeMode,
      value => {
        this.viewSettings = { ...this.viewSettings, tagSizeMode: value };
        this.callbacks.onSettingsPatch({ tagSizeMode: value });
      },
    );
    addSelect(
      display,
      'settings.graph.tagSizeBasis.name',
      'settings.graph.tagSizeBasis.desc',
      TAG_SIZE_BASES,
      choice => TAG_SIZE_BASIS_LABELS[choice],
      () => this.viewSettings.tagSizeBasis,
      value => {
        this.viewSettings = { ...this.viewSettings, tagSizeBasis: value };
        this.callbacks.onSettingsPatch({ tagSizeBasis: value });
      },
    );
    addToggle(
      display,
      'settings.graph.noteLinkSize.name',
      'settings.graph.noteLinkSize.desc',
      () => this.viewSettings.noteLinkSize,
      value => {
        this.viewSettings = { ...this.viewSettings, noteLinkSize: value };
        this.callbacks.onSettingsPatch({ noteLinkSize: value });
      },
    );
    addSelect(
      display,
      'settings.focus.mode.name',
      'settings.focus.mode.desc',
      FOCUS_MODES,
      choice => FOCUS_MODE_LABELS[choice],
      () => this.viewSettings.focusMode,
      value => {
        this.viewSettings = { ...this.viewSettings, focusMode: value };
        this.callbacks.onSettingsPatch({ focusMode: value });
      },
    );
    // Forces section
    const forces = section('forces', t('controls3d.forcesSection'), () => {
      this.resetDefaults('forces');
    });
    addToggle(
      forces,
      'controls3d.dragTension',
      'controls3d.dragTensionTooltip',
      () => this.state.forces.dragTension,
      value => {
        this.state = { ...this.state, forces: { ...this.state.forces, dragTension: value } };
        this.callbacks.onPatch({ forces: { dragTension: value } });
      },
    );
    for (const key of Object.keys(FORCES) as (keyof Forces)[]) {
      addSlider(
        forces,
        FORCE_LABELS[key],
        FORCES[key],
        () => this.state.forces[key],
        value => {
          this.state = { ...this.state, forces: { ...this.state.forces, [key]: value } };
          this.emitDebouncedSlider({ forces: { [key]: value } });
        },
        value => {
          this.state = { ...this.state, forces: { ...this.state.forces, [key]: value } };
          this.flushSlider({ forces: { [key]: value } });
        },
      );
    }
  }
}
