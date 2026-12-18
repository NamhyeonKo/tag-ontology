import assert from 'node:assert/strict';
import { test } from 'node:test';
import { DEFAULT_VIEW_SETTINGS, setLocale } from 'tag-ontology/view';
import type { SharedGraphSettingsPatch, SharedGraphStatePatch } from '../src/adapter.ts';
import { GraphControls } from '../src/controls/controls.ts';
import { GraphLegend } from '../src/controls/legend.ts';

class FakeElement {
  readonly tagName: string;
  readonly ownerDocument: FakeDocument;
  readonly classes = new Set<string>();
  readonly attrs = new Map<string, string>();
  readonly listeners = new Map<string, ((event: FakeEvent) => void)[]>();
  readonly styleProps = new Map<string, string>();
  children: FakeElement[] = [];
  parent: FakeElement | null = null;
  textContent = '';
  title = '';
  value = '';
  type = '';
  checked = false;
  hidden = false;
  disabled = false;
  min = '';
  max = '';
  step = '';
  placeholder = '';

  readonly classList = {
    add: (...names: string[]) => {
      for (const name of names) {
        if (name) this.classes.add(name);
      }
    },
    remove: (...names: string[]) => {
      for (const name of names) {
        this.classes.delete(name);
      }
    },
    toggle: (name: string, force?: boolean) => {
      const next = force ?? !this.classes.has(name);
      if (next) this.classes.add(name);
      else this.classes.delete(name);
      return next;
    },
    contains: (name: string) => this.classes.has(name),
  };

  readonly style = {
    setProperty: (key: string, val: string) => {
      this.styleProps.set(key, val);
    },
    removeProperty: (key: string) => {
      this.styleProps.delete(key);
    },
  };

  constructor(tagName: string, doc: FakeDocument) {
    this.tagName = tagName.toUpperCase();
    this.ownerDocument = doc;
  }

  get className(): string {
    return [...this.classes].join(' ');
  }

  set className(cls: string) {
    this.classes.clear();
    for (const part of cls.split(/\s+/)) {
      if (part) this.classes.add(part);
    }
  }

  get firstChild(): FakeElement | null {
    return this.children[0] ?? null;
  }

  appendChild(child: FakeElement): FakeElement {
    child.remove();
    child.parent = this;
    this.children.push(child);
    return child;
  }

  removeChild(child: FakeElement): FakeElement {
    this.children = this.children.filter(c => c !== child);
    child.parent = null;
    return child;
  }

  remove(): void {
    if (this.parent) {
      this.parent.children = this.parent.children.filter(c => c !== this);
      this.parent = null;
    }
  }

  setAttribute(key: string, value: string): void {
    this.attrs.set(key, value);
    if (key === 'type') this.type = value;
    if (key === 'placeholder') this.placeholder = value;
  }

  getAttribute(key: string): string | null {
    return this.attrs.get(key) ?? null;
  }

  addEventListener(type: string, fn: (event: FakeEvent) => void): void {
    const list = this.listeners.get(type) ?? [];
    list.push(fn);
    this.listeners.set(type, list);
  }

  removeEventListener(type: string, fn: (event: FakeEvent) => void): void {
    const list = this.listeners.get(type);
    if (!list) return;
    this.listeners.set(
      type,
      list.filter(item => item !== fn),
    );
  }

  dispatch(type: string, extra: Partial<FakeEvent> = {}): FakeEvent {
    const event: FakeEvent = {
      type,
      key: extra.key ?? '',
      stopped: false,
      defaultPrevented: false,
      stopPropagation() {
        this.stopped = true;
      },
      preventDefault() {
        this.defaultPrevented = true;
      },
    };
    for (const fn of this.listeners.get(type) ?? []) {
      fn(event);
    }
    let current = this.parent;
    while (current && !event.stopped) {
      for (const fn of current.listeners.get(type) ?? []) {
        fn(event);
      }
      current = current.parent;
    }
    return event;
  }

  all(): FakeElement[] {
    return [this, ...this.children.flatMap(child => child.all())];
  }
}

interface FakeEvent {
  type: string;
  key: string;
  stopped: boolean;
  defaultPrevented: boolean;
  stopPropagation(): void;
  preventDefault(): void;
}

class FakeDocument {
  readonly defaultView = null;
  readonly body: FakeElement;

  constructor() {
    this.body = new FakeElement('body', this);
  }

  createElement(tag: string): FakeElement {
    return new FakeElement(tag, this);
  }
}

function makeAdapter(isMobile = false) {
  return {
    isMobile,
    renderIcon(target: HTMLElement, name: string) {
      target.setAttribute('data-icon', name);
    },
    setTooltip(target: HTMLElement, text: string) {
      target.setAttribute('aria-label', text);
    },
  };
}

test('GraphControls places section reset icons only on Display and Forces headers without collapsing sections', () => {
  setLocale('en');
  const doc = new FakeDocument();
  const root = doc.createElement('div');
  const patches: SharedGraphStatePatch[] = [];
  const settingsPatches: SharedGraphSettingsPatch[] = [];

  const controls = new GraphControls(
    root as unknown as HTMLElement,
    makeAdapter(false),
    {
      onPatch: patch => {
        patches.push(patch);
      },
      onSettingsPatch: patch => {
        settingsPatches.push(patch);
      },
    },
    { showVaultFilters: true },
  );

  const panel = root.children[0]!;
  assert.equal(panel.classList.contains('is-close'), true, 'panel starts closed');

  const sections = panel.all().filter(el => el.classList.contains('graph-control-section'));
  assert.equal(sections.length, 3, 'renders Filters, Display, and Forces sections');

  const sectionResets = sections.map(
    sec => sec.all().filter(el => el.classList.contains('tag-ontology-section-reset')).length,
  );
  assert.deepEqual(sectionResets, [0, 1, 1], 'only Display and Forces have section reset icons');

  // Clicking Display section reset triggers display + display settings defaults and does NOT collapse Display.
  const displaySection = sections[1]!;
  const displayHeader = displaySection.all().find(el => el.classList.contains('tree-item-self'))!;
  const displayReset = displaySection.all().find(el => el.classList.contains('tag-ontology-section-reset'))!;
  const event = displayReset.dispatch('click');
  assert.equal(event.stopped, true, 'reset click stops propagation');
  assert.equal(displayHeader.getAttribute('aria-expanded'), 'true', 'section stays expanded after reset click');
  assert.equal(patches.length, 1);
  assert.ok(patches[0]!.display, 'emits display defaults patch');
  assert.equal(patches[0]!.filters, undefined);
  assert.equal(patches[0]!.forces, undefined);
  assert.equal(settingsPatches.length, 1, 'emits display settings defaults patch');

  // Clicking Forces section reset triggers only forces defaults.
  const forcesReset = sections[2]!.all().find(el => el.classList.contains('tag-ontology-section-reset'))!;
  forcesReset.dispatch('click');
  assert.equal(patches.length, 2);
  assert.ok(patches[1]!.forces, 'emits forces defaults patch');
  assert.equal(patches[1]!.display, undefined);

  // Clicking top-level Restore all resets filters, display, forces, and settings.
  const topReset = panel.all().find(el => el.classList.contains('mod-reset'))!;
  topReset.dispatch('click');
  assert.equal(patches.length, 3);
  assert.ok(patches[2]!.filters && patches[2]!.display && patches[2]!.forces);
  assert.equal(settingsPatches.length, 2);

  controls.destroy();
  assert.equal(root.children.length, 0);
});

test('GraphControls applies mobile class, toggles open/close, and updates labels on refreshLocale', () => {
  setLocale('en');
  const doc = new FakeDocument();
  const root = doc.createElement('div');
  const controls = new GraphControls(
    root as unknown as HTMLElement,
    makeAdapter(true),
    { onPatch() {}, onSettingsPatch() {} },
  );

  const panel = root.children[0]!;
  assert.equal(panel.classList.contains('is-mobile'), true);
  assert.equal(panel.classList.contains('is-close'), true);

  panel.all().find(el => el.classList.contains('mod-open'))!.dispatch('click');
  assert.equal(panel.classList.contains('is-close'), false);

  panel.all().find(el => el.classList.contains('mod-close'))!.dispatch('click');
  assert.equal(panel.classList.contains('is-close'), true);

  const enResetLabel = panel.all().find(el => el.classList.contains('tag-ontology-section-reset'))!.getAttribute('aria-label');
  setLocale('ko');
  controls.refreshLocale();
  const koResetLabel = panel.all().find(el => el.classList.contains('tag-ontology-section-reset'))!.getAttribute('aria-label');
  assert.notEqual(koResetLabel, enResetLabel, 'refreshLocale updates section reset aria-label');
  setLocale('en');
  controls.destroy();
});

test('GraphLegend hides when custom hierarchy colors are off and renders swatches when enabled', () => {
  setLocale('en');
  const doc = new FakeDocument();
  const root = doc.createElement('div');
  const legend = new GraphLegend(
    root as unknown as HTMLElement,
    makeAdapter(false),
    { onColor() {}, onChoosePalette() {}, onSavePalette() {} },
  );

  legend.render({ ...DEFAULT_VIEW_SETTINGS, customColors: false, hierarchyColors: true });
  assert.equal(root.hidden, true, 'legend hidden when customColors is off');

  legend.render({
    ...DEFAULT_VIEW_SETTINGS,
    customColors: true,
    hierarchyColors: true,
    hierarchyPalette: ['#ff0000', '#00ff00', '#0000ff'],
  });
  assert.equal(root.hidden, false, 'legend visible when custom hierarchy colors are on');
  const swatches = root.all().filter(el => el.classList.contains('tag-ontology-legend-swatch'));
  assert.equal(swatches.length, 3);

  legend.render({ ...DEFAULT_VIEW_SETTINGS, customColors: false, hierarchyColors: true });
  assert.equal(root.hidden, true, 'turning customColors off hides legend again');
  legend.destroy();
});
