import cytoscape, { type Core } from 'cytoscape';
import type { Suggestion } from 'tag-ontology';
import { t, type MindMapNode } from 'tag-ontology/view';
import type { GraphHostAdapter } from '../adapter.ts';
import { attachSuggest, isSubmitKey } from '../controls/suggest.ts';
import { clearEl, createEl } from '../dom.ts';

const SVG_NS = 'http://www.w3.org/2000/svg';
const LARGE_MINDMAP_NODES = 100;
const CULL_THRESHOLD_NODES = 80;
const CARD_HALF_W = 104;
const CARD_HALF_H = 16;
const CULL_PAD_PX = 240;

export interface MindMapRenderData {
  root?: string | undefined;
  roots?: readonly string[] | undefined;
  startFrom?: string | undefined;
  nodes: readonly MindMapNode[];
  edges: readonly { source: string; target: string; related: boolean }[];
  selectedId?: string | undefined;
  anchor?: string | undefined;
  bright?: ReadonlySet<string> | undefined;
}

export interface MindMapCanvasCallbacks {
  select(tag: string): void;
  toggle(tag: string): void;
  choose(tag?: string): void;
  suggest(query: string): Suggestion[];
  color(tag: string): string | undefined;
  onMove?(): void;
}

interface Card {
  el: HTMLElement;
  name: HTMLButtonElement;
  toggle: HTMLButtonElement;
  tag?: string;
  x: number;
  y: number;
}

interface EdgePathItem {
  el: SVGPathElement;
  minX: number;
  maxX: number;
  minY: number;
  maxY: number;
}

/**
 * Shared Cytoscape pan/zoom mind map canvas with keyboard-accessible DOM branch cards and SVG Bezier links.
 * Safe in Obsidian popout windows (`ownerDocument`) and strict VS Code Webview CSP (zero `innerHTML`).
 */
export class MindMapCanvas {
  readonly el: HTMLElement;
  private readonly doc: Document;
  private cy: Core | undefined;
  private data: MindMapRenderData | undefined;
  private bright: ReadonlySet<string> | undefined;
  private closed = false;
  private pendingFit = true;
  private centering = false;
  private cards = new Map<string, Card>();
  private edgePaths: EdgePathItem[] = [];
  private transformRaf: number | undefined;
  private readonly layer: HTMLElement;
  private readonly lines: SVGSVGElement;
  private readonly resize: ResizeObserver | undefined;
  private settle: ReturnType<typeof setTimeout> | undefined;
  private readonly start: HTMLElement;
  private readonly startHeading: HTMLElement;
  private readonly startHint: HTMLElement;
  private readonly startSearch: HTMLInputElement;
  private readonly continueChoices: HTMLElement;
  private readonly startRoots: HTMLElement;
  private readonly choices: HTMLElement;
  private errorEl: HTMLElement | undefined;
  private readonly stopSuggest: () => void;
  private readonly stopElListeners: () => void;

  constructor(
    parent: HTMLElement,
    private readonly callbacks: MindMapCanvasCallbacks,
    adapter?: Pick<GraphHostAdapter, 'attachSearchSuggest'>,
  ) {
    this.doc = parent.ownerDocument;
    this.el = createEl(parent, 'div', { cls: 'tag-ontology-mindmap' });
    const stage = createEl(this.el, 'div', { cls: 'tag-ontology-mindmap-stage' });
    this.start = createEl(this.el, 'div', { cls: 'tag-ontology-explorer-start tag-ontology-mindmap-start' });
    this.startHeading = createEl(this.start, 'h3');
    this.startHint = createEl(this.start, 'p', { cls: 'tag-ontology-muted' });
    this.startSearch = createEl(this.start, 'input', { attrs: { type: 'search' } });

    const pickTag = (tag: string) => {
      this.pendingFit = true;
      this.callbacks.choose(tag);
    };
    this.stopSuggest = adapter?.attachSearchSuggest
      ? adapter.attachSearchSuggest(this.startSearch, query => this.callbacks.suggest(query), pickTag)
      : attachSuggest(this.startSearch, query => this.callbacks.suggest(query), pickTag);

    const onSearchKey = (event: KeyboardEvent) => {
      if (!isSubmitKey(event) || !this.startSearch.value.trim()) return;
      const [first] = this.callbacks.suggest(this.startSearch.value);
      if (!first) return;
      this.startSearch.value = '';
      pickTag(first.tag);
    };
    this.startSearch.addEventListener('keydown', onSearchKey);

    this.continueChoices = createEl(this.start, 'div', { cls: 'tag-ontology-tags' });
    this.startRoots = createEl(this.start, 'div', { cls: 'tag-ontology-muted' });
    this.choices = createEl(this.start, 'div', { cls: 'tag-ontology-tags' });
    this.syncLocaleText();

    this.layer = createEl(this.el, 'div', { cls: 'tag-ontology-mindmap-layer' });
    this.lines = this.doc.createElementNS(SVG_NS, 'svg');
    this.lines.classList.add('tag-ontology-mindmap-lines');
    this.lines.setAttribute('aria-hidden', 'true');
    this.layer.appendChild(this.lines);

    if (typeof ResizeObserver !== 'undefined') {
      this.resize = new ResizeObserver(() => {
        this.cy?.resize();
        this.limitZoom();
        this.fitWhenReady();
        this.transform();
      });
      this.resize.observe(this.el);
    }

    const onInteract = () => {
      this.centering = false;
      this.refreshContainerPosition();
    };
    this.el.addEventListener('pointerdown', onInteract, { capture: true });
    this.el.addEventListener('mousedown', onInteract, { capture: true });
    this.el.addEventListener('touchstart', onInteract, { capture: true, passive: true });
    this.el.addEventListener('wheel', onInteract, { capture: true, passive: true });
    this.stopElListeners = () => {
      this.startSearch.removeEventListener('keydown', onSearchKey);
      this.el.removeEventListener('pointerdown', onInteract, { capture: true });
      this.el.removeEventListener('mousedown', onInteract, { capture: true });
      this.el.removeEventListener('touchstart', onInteract, { capture: true });
      this.el.removeEventListener('wheel', onInteract, { capture: true });
    };

    try {
      this.cy = cytoscape({
        container: stage,
        autoungrabify: true,
        minZoom: 0.000001,
        maxZoom: 2.5,
        style: [{ selector: 'node', style: { width: 208, height: 32, opacity: 0 } }],
      });
      stage.appendChild(this.layer);
      this.cy.on('pan zoom', () => {
        this.moving();
        if (this.cards.size > CULL_THRESHOLD_NODES) {
          this.scheduleTransform();
        } else {
          this.transform();
        }
        if (!this.centering) {
          this.callbacks.onMove?.();
        }
      });
      this.cy.on('resize', () => {
        this.transform();
      });
    } catch {
      this.errorEl = createEl(this.el, 'p', { cls: 'tag-ontology-mindmap-error', text: t('mindmap.loadFailed') });
    }
  }

  setVisible(visible: boolean): void {
    this.el.hidden = !visible;
    if (visible) this.refreshContainerPosition();
  }

  requestFit(): void {
    this.pendingFit = true;
  }

  refreshLocale(): void {
    this.syncLocaleText();
    this.renderStartChoices();
    for (const node of this.data?.nodes ?? []) {
      const card = this.cards.get(node.id);
      if (card) this.cardLabels(card, node);
    }
  }

  draw(data: MindMapRenderData, brightOverride?: ReadonlySet<string>): void {
    const bright = brightOverride ?? data.bright;
    this.data = data;
    this.bright = bright;
    this.start.hidden = !!data.root;
    this.renderStartChoices();

    const cy = this.cy;
    if (!cy || this.closed) return;

    this.refreshContainerPosition();
    this.layer.classList.toggle('is-large', data.nodes.length > LARGE_MINDMAP_NODES);

    const ids = new Set(data.nodes.map(n => n.id));
    const anchorId = data.anchor ?? data.selectedId;
    const selected = anchorId ? cy.getElementById(anchorId) : undefined;
    const anchor = selected?.nonempty() ? selected.renderedPosition() : undefined;

    cy.batch(() => {
      for (const node of cy.nodes()) {
        if (!ids.has(node.id())) node.remove();
      }
      for (const node of data.nodes) {
        const at = { x: node.x, y: node.y };
        const existing = cy.getElementById(node.id);
        if (existing.empty()) {
          cy.add({ data: { id: node.id }, position: at });
        } else {
          existing.position(at);
        }
      }
    });

    for (const [id, card] of this.cards) {
      if (!ids.has(id)) {
        card.el.remove();
        this.cards.delete(id);
      }
    }

    for (const node of data.nodes) {
      let card = this.cards.get(node.id);
      if (!card) {
        const cardEl = createEl(this.layer, 'div', { cls: 'tag-ontology-mindmap-node' });
        const name = createEl(cardEl, 'button', { cls: 'tag-ontology-mindmap-name', attrs: { type: 'button' } });
        const toggle = createEl(cardEl, 'button', { cls: 'tag-ontology-mindmap-toggle', attrs: { type: 'button' } });
        card = { el: cardEl, name, toggle, x: node.x, y: node.y };
        const current = card;
        name.addEventListener('click', () => {
          if (current.tag) this.callbacks.select(current.tag);
        });
        toggle.addEventListener('click', () => {
          if (current.tag) this.callbacks.toggle(current.tag);
        });
        this.cards.set(node.id, card);
      }
      card.x = node.x;
      card.y = node.y;
      if (node.tag !== undefined) card.tag = node.tag;
      else delete card.tag;
      card.name.textContent = node.name;
      card.name.disabled = !node.tag;
      card.name.setAttribute('title', node.name);
      card.el.style.setProperty('--mindmap-x', `${node.x}px`);
      card.el.style.setProperty('--mindmap-y', `${node.y}px`);
      card.el.style.setProperty('--mindmap-color', node.color ?? 'var(--graph-node-tag, var(--color-accent))');
      card.toggle.hidden = !node.expandable;
      card.toggle.textContent = node.expanded ? '‹' : '›';
      card.toggle.setAttribute('aria-expanded', String(node.expanded));
      this.cardLabels(card, node);
    }

    while (this.lines.firstChild) {
      this.lines.removeChild(this.lines.firstChild);
    }
    this.edgePaths = [];
    const byId = new Map(data.nodes.map(node => [node.id, node]));
    for (const edge of data.edges) {
      const a = byId.get(edge.source);
      const b = byId.get(edge.target);
      if (!a || !b) continue;
      const path = this.doc.createElementNS(SVG_NS, 'path');
      const start = a.x + CARD_HALF_W;
      const end = b.x - CARD_HALF_W;
      const middle = (start + end) / 2;
      path.setAttribute(
        'd',
        edge.related
          ? `M${a.x},${a.y} L${b.x},${b.y}`
          : `M${start},${a.y} C${middle},${a.y} ${middle},${b.y} ${end},${b.y}`,
      );
      path.classList.toggle('is-related', edge.related);
      path.classList.toggle('is-faded', !!bright && (!bright.has(a.id) || !bright.has(b.id)));
      this.lines.appendChild(path);
      this.edgePaths.push({
        el: path,
        minX: Math.min(a.x, b.x) - CARD_HALF_W,
        maxX: Math.max(a.x, b.x) + CARD_HALF_W,
        minY: Math.min(a.y, b.y) - CARD_HALF_H,
        maxY: Math.max(a.y, b.y) + CARD_HALF_H,
      });
    }

    this.paint(data.selectedId, bright);
    this.limitZoom();
    if (this.pendingFit) {
      this.fitWhenReady();
    } else if (anchor && anchorId && ids.has(anchorId)) {
      const at = cy.getElementById(anchorId).position();
      const zoom = cy.zoom();
      const hold = anchorId === data.selectedId;
      if (hold) this.centering = true;
      try {
        cy.pan({ x: anchor.x - at.x * zoom, y: anchor.y - at.y * zoom });
      } finally {
        if (hold) this.centering = false;
      }
    }
    this.transform();
  }

  paint(selectedId?: string, bright?: ReadonlySet<string>): void {
    this.bright = bright;
    if (this.data) {
      this.data = { ...this.data, selectedId, bright };
    }
    for (const [id, card] of this.cards) {
      card.el.classList.toggle('is-selected', id === selectedId);
      card.el.classList.toggle('is-faded', !!bright && !bright.has(id));
      card.name.setAttribute('aria-pressed', String(id === selectedId));
    }
    const edges = this.data?.edges ?? [];
    Array.from(this.lines.children).forEach((path, i) => {
      const edge = edges[i];
      path.classList.toggle('is-faded', !!bright && !!edge && (!bright.has(edge.source) || !bright.has(edge.target)));
    });
  }

  updateStartSelection(startFrom?: string): void {
    if (!this.data) return;
    this.data = { ...this.data, startFrom };
    if (!this.data.root) {
      this.renderStartChoices();
    }
  }

  fit(): void {
    this.centering = false;
    this.pendingFit = true;
    this.fitWhenReady();
    this.callbacks.onMove?.();
  }

  focusOn(id: string): void {
    const node = this.cy?.getElementById(id);
    if (!node?.nonempty()) return;
    this.centering = true;
    this.cy?.animate(
      { center: { eles: node } },
      {
        duration: 200,
        complete: () => {
          this.centering = false;
        },
      },
    );
  }

  destroy(): void {
    if (this.settle !== undefined) {
      clearTimeout(this.settle);
      this.settle = undefined;
    }
    if (this.transformRaf !== undefined) {
      (this.doc.defaultView ?? globalThis).cancelAnimationFrame(this.transformRaf);
      this.transformRaf = undefined;
    }
    this.closed = true;
    this.stopSuggest();
    this.stopElListeners();
    this.resize?.disconnect();
    this.cy?.destroy();
    this.cy = undefined;
    this.cards.clear();
    this.edgePaths = [];
    this.el.remove();
  }

  private syncLocaleText(): void {
    this.startHeading.textContent = t('graph.startHeading');
    this.startHint.textContent = t('graph.startHint');
    this.startSearch.placeholder = t('sidebar.searchPlaceholder');
    this.startSearch.setAttribute('aria-label', t('mindmap.searchLabel'));
    this.startRoots.textContent = t('graph.startRoots');
    if (this.errorEl) {
      this.errorEl.textContent = t('mindmap.loadFailed');
    }
  }

  private renderStartChoices(): void {
    clearEl(this.continueChoices);
    clearEl(this.choices);
    if (!this.data) return;
    if (this.data.startFrom) {
      this.choiceChip(this.continueChoices, this.data.startFrom, t('graph.continueFrom', { tag: this.data.startFrom }));
    }
    for (const tag of this.data.roots ?? []) {
      this.choiceChip(this.choices, tag, `#${tag}`);
    }
  }

  private choiceChip(parent: HTMLElement, tag: string, label: string): void {
    const chip = createEl(parent, 'a', { cls: 'tag', text: label, attrs: { href: '#' } });
    const color = this.callbacks.color(tag);
    if (color) {
      chip.style.setProperty('--tag-ontology-tags', color);
    }
    chip.addEventListener('click', event => {
      event.preventDefault();
      this.pendingFit = true;
      this.callbacks.choose(tag);
    });
  }

  private cardLabels(card: Card, node: MindMapNode): void {
    card.name.setAttribute('aria-label', node.tag ? t('mindmap.showDetails', { tag: node.tag }) : node.name);
    card.toggle.setAttribute(
      'aria-label',
      t(node.expanded ? 'mindmap.collapseTag' : 'mindmap.expandTag', { label: node.tag ?? node.name }),
    );
  }

  private ready(): boolean {
    return !!this.cy?.width() && !!this.cy.height() && !!this.data?.nodes.length;
  }

  private fitArea() {
    const cy = this.cy!;
    const pad = 64;
    const box = cy.elements().boundingBox();
    const width = Math.max(1, cy.width());
    const height = Math.max(1, cy.height());
    const zoom = Math.min(
      Math.max(1, width - 2 * pad) / Math.max(1, box.w),
      Math.max(1, height - 2 * pad) / Math.max(1, box.h),
    );
    return { width, height, box, zoom };
  }

  private limitZoom(): void {
    if (!this.ready()) return;
    this.cy!.minZoom(Math.min(this.cy!.zoom(), Math.min(1, this.fitArea().zoom) / 2));
  }

  private fitWhenReady(): void {
    if (!this.pendingFit || !this.ready()) return;
    const cy = this.cy!;
    const { width, height, box, zoom: fits } = this.fitArea();
    let zoom = Math.min(cy.maxZoom(), fits);
    if (this.data!.nodes.length === 1) zoom = Math.min(zoom, 1);
    cy.minZoom(Math.min(cy.minZoom(), zoom));
    cy.viewport({
      zoom,
      pan: { x: width / 2 - (box.x1 + box.w / 2) * zoom, y: height / 2 - (box.y1 + box.h / 2) * zoom },
    });
    this.pendingFit = false;
    this.limitZoom();
  }

  /**
   * Cytoscape caches the stage's page position and refreshes it only on resize, so a stage that moved without resizing
   * (Obsidian settles a new tab's layout after mount) zooms the first wheel around a stale point.
   */
  private refreshContainerPosition(): void {
    // ponytail: renderer() is Cytoscape's untyped internal API; falls back to a full resize if it ever disappears.
    const renderer = (this.cy as unknown as { renderer?: () => { invalidateContainerClientCoordsCache?: () => void } } | undefined)?.renderer?.();
    if (renderer?.invalidateContainerClientCoordsCache) renderer.invalidateContainerClientCoordsCache();
    else this.cy?.resize();
  }

  private scheduleTransform(): void {
    if (this.transformRaf !== undefined) return;
    const win = this.doc.defaultView ?? globalThis;
    if (typeof win.requestAnimationFrame !== 'function') {
      this.transform();
      return;
    }
    this.transformRaf = win.requestAnimationFrame(() => {
      this.transformRaf = undefined;
      if (!this.closed) this.transform();
    });
  }

  private moving(): void {
    this.layer.classList.add('is-moving');
    if (this.settle !== undefined) clearTimeout(this.settle);
    this.settle = setTimeout(() => {
      this.settle = undefined;
      this.layer.classList.remove('is-moving');
    }, 150);
  }

  private transform(): void {
    if (!this.cy) return;
    const pan = this.cy.pan();
    const zoom = this.cy.zoom();
    this.layer.style.transform = `translate(${pan.x}px, ${pan.y}px) scale(${zoom})`;
    this.cullViewport(pan.x, pan.y, zoom);
  }

  private cullViewport(panX: number, panY: number, zoom: number): void {
    const cy = this.cy;
    if (!cy) return;
    const width = cy.width();
    const height = cy.height();
    const shouldCull = this.cards.size > CULL_THRESHOLD_NODES && width > 0 && height > 0 && zoom > 0;
    if (!shouldCull) {
      for (const card of this.cards.values()) {
        if (card.el.hidden) card.el.hidden = false;
      }
      for (const edge of this.edgePaths) {
        if (edge.el.style.display === 'none') edge.el.style.display = '';
      }
      return;
    }
    const minX = (-panX - CULL_PAD_PX) / zoom;
    const maxX = (width - panX + CULL_PAD_PX) / zoom;
    const minY = (-panY - CULL_PAD_PX) / zoom;
    const maxY = (height - panY + CULL_PAD_PX) / zoom;
    for (const card of this.cards.values()) {
      const visible =
        card.x + CARD_HALF_W >= minX &&
        card.x - CARD_HALF_W <= maxX &&
        card.y + CARD_HALF_H >= minY &&
        card.y - CARD_HALF_H <= maxY;
      if (card.el.hidden === visible) {
        card.el.hidden = !visible;
      }
    }
    for (const edge of this.edgePaths) {
      const visible = edge.maxX >= minX && edge.minX <= maxX && edge.maxY >= minY && edge.minY <= maxY;
      const next = visible ? '' : 'none';
      if (edge.el.style.display !== next) {
        edge.el.style.display = next;
      }
    }
  }
}
