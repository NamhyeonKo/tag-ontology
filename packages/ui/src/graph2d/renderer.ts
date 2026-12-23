import { forceCollide } from 'd3-force-3d';
import ForceGraph from 'force-graph';
import type { Ontology } from 'tag-ontology';
import {
  FORCES,
  buildGraph2D,
  computeCenterTransform,
  computeFitTransform,
  computeHighlight,
  labelOpacity2D,
  linkTone,
  mixHex,
  nodeColor2D,
  sameShape2D,
  type FitInsets,
  type GraphLink2D,
  type GraphMode,
  type GraphNode2D,
  type GraphThemeColors,
  type HighlightState,
  type NativeData,
  type Resolved,
  type ViewSettings,
} from 'tag-ontology/view';
import {
  DEFAULT_GRAPH_THEME,
  readDefaultGraphTheme,
  type ContextMenuItem,
  type GraphHostAdapter,
  type SharedGraphState,
} from '../adapter.ts';
import { centerForceStrength } from '../center-force.ts';
import { createEl } from '../dom.ts';

type GraphInstance = ForceGraph<GraphNode2D, GraphLink2D>;
interface ChargeForce {
  strength(value: number): ChargeForce;
  distanceMax?(value: number): unknown;
}
interface LinkForce {
  distance(value: number | ((link: GraphLink2D) => number)): LinkForce;
  strength(value: number | ((link: GraphLink2D) => number)): unknown;
}
interface CollideForce {
  radius(value: (node: GraphNode2D) => number): CollideForce;
}

interface ViewportSnapshot {
  zoom: number;
  x: number;
  y: number;
  width: number;
  height: number;
  nodeKey: string;
  positions: Map<string, { x: number; y: number }>;
}

interface WorldBounds {
  minX: number;
  maxX: number;
  minY: number;
  maxY: number;
}

interface NodeBucket {
  fill: string;
  alpha: number;
  circles: number[];
}

interface CachedNodePaint {
  fill: string;
  alpha: number;
  faded: boolean;
  key: string;
}

interface LabelItem {
  node: GraphNode2D;
  x: number;
  y: number;
  alpha: number;
  highlighted: boolean;
}

export interface Graph2DUpdateInput {
  model: Ontology;
  base: NativeData;
  settings: ViewSettings;
  state: SharedGraphState;
  selectedTag?: string | null;
  resetData?: boolean;
  fitOnUpdate?: boolean;
}

export interface Graph2DCallbacks {
  onClickTag(tag: string, double: boolean): void;
  onOpenNote(path: string): void;
  onStatusChange?(text: string): void;
  onMoveChange?(): void;
  getFitInsets?(): FitInsets;
  getNodeContextMenu?(node: GraphNode2D): ContextMenuItem[];
}

/**
 * Swappable 2D graph renderer contract.
 * `ForceGraph2DCanvas` is the default implementation; a future WebGL2 renderer can drop in behind this interface.
 */
export interface Graph2DRenderer {
  readonly el: HTMLElement;
  update(input: Graph2DUpdateInput): void;
  setSelection(tag: string | null): void;
  setVisible(visible: boolean): void;
  refreshTheme(): void;
  centerTag(tag: string): boolean;
  fit(duration?: number): void;
  canRecenter(selectedTag: string | null): boolean;
  hasTag(tag: string): boolean;
  statusText(): string;
  destroy(): void;
}

const DOUBLE_CLICK_MS = 200;
const SINGLE_CLICK_WAIT_MS = 250;
const SPRING_MS = 450;
const ALPHA_MIN = 0.002;
const ALPHA_DECAY = 0.025;
const VELOCITY_DECAY = 0.4;
const MIN_ZOOM = 0.05;
const MAX_ZOOM = 8;
const LONG_PRESS_MS = 450;
const CULL_PADDING_WORLD = 140;

const is2DLayout = (layout: GraphMode): boolean =>
  layout === 'force' || layout === 'tree' || layout === 'tree-horizontal';

const DEFAULT_INSETS: FitInsets = { top: 48, right: 64, bottom: 96, left: 64 };

/**
 * High-performance 2D graph renderer built on `force-graph` with:
 * - Batched Canvas2D rendering (links, arrows, nodes, labels grouped by style to cut draw calls 5-10x)
 * - Viewport culling and smooth zoom-based label fade
 * - Shadow-canvas pointer gating during pan/zoom/camera animation
 * - Synchronized single-rAF cubic-out camera tween (matching Obsidian's native graph motion)
 * - Popout window `ownerDocument` safety and mobile touch/long-press support
 */
export class ForceGraph2DCanvas implements Graph2DRenderer {
  readonly el: HTMLElement;
  private readonly stage: HTMLElement;
  private readonly doc: Document;
  private readonly win: Window | null;
  private readonly graph: GraphInstance;

  private model: Ontology | undefined;
  private settings: ViewSettings | undefined;
  private state: SharedGraphState | undefined;
  private selectedTag: string | null = null;
  private centeredTag: string | undefined;
  private moved = false;
  private visible = true;

  private theme: GraphThemeColors = { ...DEFAULT_GRAPH_THEME };
  private fadedLineColor = '#363636';
  private font = 'sans-serif';
  private nodes: GraphNode2D[] = [];
  private nodesById = new Map<string, GraphNode2D>();
  private nodeColors = new Map<string, CachedNodePaint>();
  // Pre-allocated per-frame geometry buffers (avoids GC churn during 60fps pan/zoom/drag on large vaults).
  private readonly linkSegs: [number[], number[], number[], number[], number[], number[]] = [[], [], [], [], [], []];
  private readonly arrowTris: [number[], number[], number[]] = [[], [], []];
  private readonly fadedNodeBuckets = new Map<string, NodeBucket>();
  private readonly litNodeBuckets = new Map<string, NodeBucket>();
  private readonly frameLabels: LabelItem[] = [];
  private links: GraphLink2D[] = [];
  private resolved: Resolved | undefined;
  private base: NativeData | undefined;
  private data: NativeData | undefined;
  private treeHome = new Map<string, { x: number; y: number }>();
  private highlight: HighlightState = { hovered: false };
  private hoverId: string | undefined;
  private status = '';

  private hasShape = false;
  private builtLayout: GraphMode | undefined;
  private lastLayout: GraphMode | undefined;
  private nodeKey = '';
  private lastForcesKey = '';
  private viewports = new Map<GraphMode, ViewportSnapshot>();
  private gravityNodes: GraphNode2D[] = [];
  private viewBounds: WorldBounds | undefined;

  private lastClick: { id: string; at: number } | undefined;
  private lastDragEnd = 0;
  private singleClickTimer: ReturnType<typeof setTimeout> | undefined;
  private fitTimer: ReturnType<typeof setTimeout> | undefined;
  private wheelTimer: ReturnType<typeof setTimeout> | undefined;
  private longPressTimer: ReturnType<typeof setTimeout> | undefined;
  private longPressOrigin: { x: number; y: number } | undefined;
  private longPressFired = false;
  private resizeRaf: number | undefined;
  private cameraAnim: number | undefined;
  private userInteracting = false;
  private panning = false;
  private suppressZoomTrack = false;
  private springs = new Map<string, number>();
  private tempPinned = new Set<GraphNode2D>();
  private draggingNode: GraphNode2D | undefined;
  private draggingForce = false;
  private dragTicked = false;
  private restoreAlphaMin = false;
  private destroyed = false;

  private readonly resizeObserver?: ResizeObserver;
  private readonly stopInputListeners: () => void;

  constructor(
    parent: HTMLElement,
    private readonly adapter: GraphHostAdapter,
    private readonly callbacks: Graph2DCallbacks,
  ) {
    this.doc = parent.ownerDocument;
    this.win = this.doc.defaultView;
    this.el = createEl(parent, 'div', { cls: 'tag-ontology-2d' });
    if (adapter.isMobile) {
      this.el.classList.add('is-mobile');
    }
    this.stage = createEl(this.el, 'div', { cls: 'tag-ontology-2d-stage' });
    this.refreshTheme();

    const graph = (this.graph = new ForceGraph<GraphNode2D, GraphLink2D>(this.stage));
    graph
      .nodeId('id')
      .nodeLabel(() => '')
      .linkLabel(() => '')
      .nodeRelSize(1)
      .nodeVal(node => node.radius ** 2)
      .backgroundColor(this.theme.background)
      .minZoom(MIN_ZOOM)
      .maxZoom(MAX_ZOOM)
      .autoPauseRedraw(true)
      .cooldownTime(Infinity)
      .d3AlphaMin(ALPHA_MIN)
      .d3AlphaDecay(ALPHA_DECAY)
      .d3VelocityDecay(VELOCITY_DECAY)
      // Draw all links and nodes in one batched pass inside onRenderFramePre for large-vault FPS.
      .linkVisibility(false)
      .nodeCanvasObjectMode(() => 'replace')
      .nodeCanvasObject(() => {})
      .d3Force('center', null)
      .d3Force(
        'collide',
        forceCollide<GraphNode2D>(node => node.radius + 6)
          .strength(0.8)
          .iterations(1),
      )
      .d3Force(
        'gravity',
        Object.assign(
          (alpha: number) => {
            const k = centerForceStrength(this.state?.forces.center ?? FORCES.center.value) * alpha;
            for (const node of this.gravityNodes) {
              if (node.fx !== undefined || node.fy !== undefined) continue;
              const x = node.x ?? 0;
              const y = node.y ?? 0;
              const n = node as GraphNode2D & { vx?: number; vy?: number };
              n.vx = (n.vx ?? 0) - x * k;
              n.vy = (n.vy ?? 0) - y * k;
            }
          },
          {
            initialize: (nodes: GraphNode2D[]) => {
              this.gravityNodes = nodes;
            },
          },
        ),
      )
      .onRenderFramePre((ctx, globalScale) => {
        this.renderBatchedFrame(ctx, globalScale);
      })
      .nodePointerAreaPaint((node, paintColor, ctx) => {
        // Skip shadow hit-canvas painting during active wheel zoom, background pan, node drag, or camera tweens.
        if (
          this.cameraAnim !== undefined ||
          this.wheelTimer !== undefined ||
          this.panning ||
          this.draggingForce ||
          this.draggingNode
        ) {
          return;
        }
        if (node.x === undefined || node.y === undefined) return;
        if (!this.isPointInBounds(node.x, node.y, node.radius + 16)) return;
        const pad = this.adapter.isMobile ? 10 : 4;
        const minHit = this.adapter.isMobile ? 16 : 8;
        ctx.fillStyle = paintColor;
        ctx.beginPath();
        ctx.arc(node.x, node.y, Math.max(node.radius + pad, minHit), 0, Math.PI * 2);
        ctx.fill();
      })
      .onNodeHover(node => {
        if (this.adapter.isMobile || this.draggingForce || this.draggingNode || this.cameraAnim !== undefined) return;
        const nextId = node?.id;
        if (this.hoverId === nextId) return;
        this.hoverId = nextId;
        this.el.classList.toggle('is-pointing', nextId !== undefined);
        this.refreshHighlight();
      })
      .onNodeClick(node => {
        this.clearLongPress();
        if (this.longPressFired) {
          this.longPressFired = false;
          return;
        }
        if (performance.now() - this.lastDragEnd < 120) return;
        this.handleNodeClick(node);
      })
      .onNodeRightClick((node, event) => {
        this.openNodeMenu(node, event.clientX, event.clientY);
      })
      .onNodeDrag(node => {
        this.clearLongPress();
        this.handleNodeDrag(node);
      })
      .onNodeDragEnd(node => {
        this.handleNodeDragEnd(node);
      })
      .onEngineTick(() => {
        if (this.draggingForce) {
          this.dragTicked = true;
        } else if (this.restoreAlphaMin) {
          this.restoreAlphaMin = false;
          this.graph.d3AlphaMin(ALPHA_MIN);
        }
      })
      .onZoom(() => {
        if (!this.suppressZoomTrack && this.userInteracting && !this.draggingNode && !this.draggingForce) {
          if (this.wheelTimer === undefined) {
            this.panning = true;
          }
          if (!this.moved) {
            this.moved = true;
            this.callbacks.onMoveChange?.();
          }
        }
      });

    const cancelPendingCamera = () => {
      this.cancelCameraAnim();
      if (this.singleClickTimer !== undefined) {
        clearTimeout(this.singleClickTimer);
        this.singleClickTimer = undefined;
      }
      if (this.fitTimer !== undefined) {
        clearTimeout(this.fitTimer);
        this.fitTimer = undefined;
      }
    };
    const onPointerDown = (event: PointerEvent) => {
      cancelPendingCamera();
      this.userInteracting = true;
      this.longPressFired = false;
      if (this.adapter.isMobile && event.pointerType === 'touch') {
        if (!event.isPrimary) {
          this.clearLongPress();
        } else {
          this.scheduleLongPress(event);
        }
      }
    };
    const onPointerMove = (event: PointerEvent) => {
      const origin = this.longPressOrigin;
      if (origin && Math.hypot(event.clientX - origin.x, event.clientY - origin.y) > 10) {
        this.clearLongPress();
      }
    };
    const onPointerUp = () => {
      this.clearLongPress();
      const wasPanning = this.panning;
      this.panning = false;
      this.userInteracting = false;
      if (wasPanning) {
        // Repaint shadow hit-canvas cleanly once background panning ends.
        this.requestRedraw();
      }
    };
    const onWheel = () => {
      cancelPendingCamera();
      this.userInteracting = true;
      if (this.wheelTimer !== undefined) clearTimeout(this.wheelTimer);
      this.wheelTimer = setTimeout(() => {
        this.wheelTimer = undefined;
        this.userInteracting = false;
        // Refresh shadow hit-canvas cleanly once zooming settles.
        this.requestRedraw();
      }, 140);
    };
    const onPointerLeave = () => {
      this.clearLongPress();
      if (!this.draggingForce && !this.draggingNode && this.hoverId !== undefined) {
        this.hoverId = undefined;
        this.el.classList.remove('is-pointing');
        this.refreshHighlight();
      }
    };
    const onKeyDown = () => {
      cancelPendingCamera();
    };

    const targetWin = this.win;
    this.stage.addEventListener('pointerdown', onPointerDown, { capture: true });
    this.stage.addEventListener('pointermove', onPointerMove, { capture: true, passive: true });
    this.stage.addEventListener('pointerleave', onPointerLeave);
    targetWin?.addEventListener('pointerup', onPointerUp, { capture: true });
    targetWin?.addEventListener('pointercancel', onPointerUp, { capture: true });
    this.stage.addEventListener('wheel', onWheel, { capture: true, passive: true });
    this.stage.addEventListener('keydown', onKeyDown, { capture: true });
    this.stopInputListeners = () => {
      this.stage.removeEventListener('pointerdown', onPointerDown, { capture: true });
      this.stage.removeEventListener('pointermove', onPointerMove, { capture: true });
      this.stage.removeEventListener('pointerleave', onPointerLeave);
      targetWin?.removeEventListener('pointerup', onPointerUp, { capture: true });
      targetWin?.removeEventListener('pointercancel', onPointerUp, { capture: true });
      this.stage.removeEventListener('wheel', onWheel, { capture: true });
      this.stage.removeEventListener('keydown', onKeyDown, { capture: true });
    };

    if (typeof ResizeObserver !== 'undefined') {
      this.resizeObserver = new ResizeObserver(() => {
        this.scheduleResize();
      });
      this.resizeObserver.observe(this.stage);
    }
  }

  setVisible(visible: boolean): void {
    if (this.visible === visible) return;
    this.visible = visible;
    this.el.hidden = !visible;
    if (!visible) {
      if (this.lastLayout && is2DLayout(this.lastLayout)) {
        this.saveViewport(this.lastLayout);
      }
      this.cancelCameraAnim();
      this.clearTimers();
      this.graph.pauseAnimation();
    } else {
      this.syncSize();
    }
  }

  refreshTheme(): void {
    const { colors, font } = this.adapter.readTheme
      ? this.adapter.readTheme(this.doc)
      : readDefaultGraphTheme(this.doc);
    this.theme = colors;
    this.fadedLineColor = mixHex(colors.line, colors.background, 0.6);
    this.font = font;
    this.clearColorCaches();
    const graph = this.graph as GraphInstance | undefined;
    if (graph) {
      graph.backgroundColor(this.theme.background);
      this.requestRedraw();
    }
  }

  update(input: Graph2DUpdateInput): void {
    if (this.destroyed) return;
    const { model, base, settings, state, selectedTag, resetData, fitOnUpdate } = input;
    if (!is2DLayout(state.layout)) return;

    if (resetData) {
      this.viewports.clear();
      this.nodes = [];
      this.nodesById.clear();
      this.links = [];
      this.hasShape = false;
      this.builtLayout = undefined;
      this.nodeKey = '';
    }

    const prevLayout = this.lastLayout;
    if (prevLayout && prevLayout !== state.layout && is2DLayout(prevLayout)) {
      this.saveViewport(prevLayout);
    }

    this.model = model;
    this.settings = settings;
    this.state = state;
    if (selectedTag !== undefined) {
      this.selectedTag = selectedTag;
    }

    const layoutChanged = prevLayout !== undefined && prevLayout !== state.layout;
    const first = prevLayout === undefined || Boolean(resetData);
    this.lastLayout = state.layout;

    this.cancelCameraAnim();
    this.cancelSprings();
    this.releaseTempPins();
    this.draggingNode = undefined;
    if (this.draggingForce || this.restoreAlphaMin) {
      this.draggingForce = false;
      this.dragTicked = false;
      this.restoreAlphaMin = false;
      this.graph.d3AlphaMin(ALPHA_MIN);
    }

    const built = buildGraph2D({
      model,
      base,
      settings,
      state,
      previous: this.nodesById,
    });

    const nextNodeKey = built.nodes.map(n => n.id).sort().join('\0');
    this.nodeKey = nextNodeKey;

    if (layoutChanged && state.layout === 'force') {
      const savedPositions = this.viewports.get('force')?.positions;
      for (const node of built.nodes) {
        const prevPos = savedPositions?.get(node.id);
        if (prevPos) {
          node.x = prevPos.x;
          node.y = prevPos.y;
        }
      }
    }

    const nextById = new Map(built.nodes.map(n => [n.id, n]));
    const reshaped =
      !this.hasShape ||
      !sameShape2D(this.builtLayout, this.nodesById, this.links, state.layout, nextById, built.links);
    this.nodes = built.nodes;
    this.nodesById = nextById;
    if (reshaped) {
      this.links = built.links;
    }
    this.resolved = built.resolved;
    this.base = built.base;
    this.data = built.data;
    this.treeHome = built.treeHome;
    this.status = built.statusText;
    this.callbacks.onStatusChange?.(built.statusText);

    const forcesKey = JSON.stringify([
      state.forces.center,
      state.forces.repel,
      state.forces.link,
      state.forces.distance,
      state.display.nodeSize,
      settings.tagSizeMode,
      settings.tagSizeBasis,
      settings.noteLinkSize,
    ]);
    const forcesChanged = this.lastForcesKey !== '' && this.lastForcesKey !== forcesKey;
    this.lastForcesKey = forcesKey;

    // Tree layouts are pre-positioned: run 0 physics ticks to avoid unnecessary CPU work.
    this.graph.cooldownTicks(state.layout === 'force' ? Infinity : 0);

    this.syncSize();
    this.applyForces();

    if (reshaped) {
      this.hasShape = true;
      this.builtLayout = state.layout;
      this.graph.graphData({ nodes: built.nodes, links: built.links });
    } else {
      this.requestRedraw();
    }

    if ((reshaped || forcesChanged) && state.layout === 'force') {
      this.graph.d3ReheatSimulation();
    }

    this.refreshHighlight();

    const savedViewport = layoutChanged ? this.viewports.get(state.layout) : undefined;
    const vp = this.viewportSize();
    const viewportMatches =
      savedViewport !== undefined &&
      savedViewport.nodeKey === nextNodeKey &&
      Math.abs(savedViewport.width - vp.width) < 40 &&
      Math.abs(savedViewport.height - vp.height) < 40;
    if (viewportMatches) {
      this.moved = true;
      this.centeredTag = undefined;
      this.callbacks.onMoveChange?.();
      this.setCameraImmediate(savedViewport.x, savedViewport.y, savedViewport.zoom);
    } else if (first || layoutChanged || fitOnUpdate) {
      if (this.fitTimer !== undefined) {
        clearTimeout(this.fitTimer);
        this.fitTimer = undefined;
      }
      if (state.layout === 'force') {
        // Single smooth fit once initial force layout spreads out (cancelled immediately if user interacts).
        this.fitTimer = setTimeout(() => {
          this.fitTimer = undefined;
          if (!this.userInteracting) this.fit(320);
        }, 380);
      } else {
        this.fit(first ? 0 : 280);
      }
    }
  }

  setSelection(tag: string | null): void {
    this.selectedTag = tag;
    this.refreshHighlight();
    this.callbacks.onMoveChange?.();
  }

  centerTag(tag: string): boolean {
    if (this.fitTimer !== undefined) {
      clearTimeout(this.fitTimer);
      this.fitTimer = undefined;
    }
    const id = this.resolved?.idOf.get(tag);
    if (!id) return false;
    const node = this.nodesById.get(id);
    if (!node) return false;
    this.centeredTag = tag;
    this.moved = false;
    this.callbacks.onMoveChange?.();
    this.centerOnNode(node);
    return true;
  }

  fit(duration = 320): void {
    if (!this.nodesById.size) return;
    const target = computeFitTransform(this.nodes, this.viewportSize(), this.fitInsets());
    if (!target) return;
    this.moved = true;
    this.centeredTag = undefined;
    this.callbacks.onMoveChange?.();
    this.animateCamera(target.x, target.y, target.zoom, duration);
  }

  canRecenter(selectedTag: string | null): boolean {
    const visible = !!selectedTag && !!this.resolved?.visible.has(selectedTag);
    return visible && (this.moved || this.centeredTag !== selectedTag);
  }

  hasTag(tag: string): boolean {
    return Boolean(this.resolved?.range.has(tag));
  }

  statusText(): string {
    return this.status;
  }

  destroy(): void {
    this.destroyed = true;
    this.cancelCameraAnim();
    if (this.resizeRaf !== undefined) {
      this.cancelRaf(this.resizeRaf);
      this.resizeRaf = undefined;
    }
    this.clearTimers();
    this.clearLongPress();
    this.cancelSprings();
    this.stopInputListeners();
    this.resizeObserver?.disconnect();
    this.clearColorCaches();
    this.frameLabels.length = 0;
    this.graph._destructor();
    this.el.remove();
  }

  private scheduleRaf(fn: FrameRequestCallback): number {
    return this.win ? this.win.requestAnimationFrame(fn) : requestAnimationFrame(fn);
  }

  private cancelRaf(id: number): void {
    if (this.win) this.win.cancelAnimationFrame(id);
    else cancelAnimationFrame(id);
  }

  private scheduleResize(): void {
    if (this.resizeRaf !== undefined) return;
    this.resizeRaf = this.scheduleRaf(() => {
      this.resizeRaf = undefined;
      this.syncSize();
    });
  }

  private syncSize(): void {
    const width = this.stage.clientWidth;
    const height = this.stage.clientHeight;
    if (!this.visible || !width || !height) {
      this.graph.pauseAnimation();
      return;
    }
    const prevW = this.graph.width();
    const prevH = this.graph.height();
    const resized = prevW > 0 && prevH > 0 && (prevW !== width || prevH !== height);
    const savedCenter = resized ? this.graph.centerAt() : undefined;
    const savedZoom = resized ? this.graph.zoom() : undefined;

    this.graph.width(width).height(height).resumeAnimation();

    // Preserve exact world center and zoom across maximize / fullscreen / pane resizes without jump or drift.
    if (
      savedCenter &&
      savedZoom !== undefined &&
      Number.isFinite(savedCenter.x) &&
      Number.isFinite(savedCenter.y) &&
      Number.isFinite(savedZoom) &&
      savedZoom > 0
    ) {
      this.setCameraImmediate(savedCenter.x, savedCenter.y, savedZoom);
    }
  }

  private setCameraImmediate(x: number, y: number, zoom: number): void {
    const clampedZoom = Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, zoom));
    this.suppressZoomTrack = true;
    try {
      this.graph.centerAt(x, y, 0);
      this.graph.zoom(clampedZoom, 0);
    } finally {
      this.suppressZoomTrack = false;
    }
  }

  /** Single synchronized cubic-out camera tween interpolating pan + zoom in lockstep (no competing transitions). */
  private animateCamera(targetX: number, targetY: number, targetZoom: number, duration: number): void {
    this.cancelCameraAnim();
    const clampedTargetZoom = Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, targetZoom));
    if (duration <= 0) {
      this.setCameraImmediate(targetX, targetY, clampedTargetZoom);
      return;
    }
    const startCenter = this.graph.centerAt();
    const startZoom = this.graph.zoom();
    if (
      !Number.isFinite(startCenter.x) ||
      !Number.isFinite(startCenter.y) ||
      !Number.isFinite(startZoom) ||
      startZoom <= 0
    ) {
      this.setCameraImmediate(targetX, targetY, clampedTargetZoom);
      return;
    }
    const startTime = performance.now();
    const startLogZ = Math.log(startZoom);
    const endLogZ = Math.log(clampedTargetZoom);
    const step = (now: number) => {
      if (this.destroyed) return;
      const raw = Math.min(1, (now - startTime) / duration);
      const ease = 1 - (1 - raw) ** 3;
      const curX = startCenter.x + (targetX - startCenter.x) * ease;
      const curY = startCenter.y + (targetY - startCenter.y) * ease;
      // Exponential zoom interpolation gives constant visual zoom speed on zoom-out and fullscreen fit.
      const curZ = Math.exp(startLogZ + (endLogZ - startLogZ) * ease);
      this.setCameraImmediate(curX, curY, curZ);
      if (raw < 1) {
        this.cameraAnim = this.scheduleRaf(step);
      } else {
        this.cameraAnim = undefined;
        // Trigger one clean redraw so shadow hit-canvas updates at the final camera position.
        this.requestRedraw();
      }
    };
    this.cameraAnim = this.scheduleRaf(step);
  }

  private cancelCameraAnim(): void {
    if (this.cameraAnim !== undefined) {
      this.cancelRaf(this.cameraAnim);
      this.cameraAnim = undefined;
    }
  }

  private clearTimers(): void {
    if (this.singleClickTimer !== undefined) {
      clearTimeout(this.singleClickTimer);
      this.singleClickTimer = undefined;
    }
    if (this.fitTimer !== undefined) {
      clearTimeout(this.fitTimer);
      this.fitTimer = undefined;
    }
    if (this.wheelTimer !== undefined) {
      clearTimeout(this.wheelTimer);
      this.wheelTimer = undefined;
    }
  }

  private clearLongPress(): void {
    if (this.longPressTimer !== undefined) {
      clearTimeout(this.longPressTimer);
      this.longPressTimer = undefined;
    }
    this.longPressOrigin = undefined;
  }

  private scheduleLongPress(event: PointerEvent): void {
    this.clearLongPress();
    const { clientX, clientY } = event;
    this.longPressOrigin = { x: clientX, y: clientY };
    this.longPressTimer = setTimeout(() => {
      this.longPressTimer = undefined;
      this.longPressOrigin = undefined;
      const rect = this.stage.getBoundingClientRect();
      const world = this.graph.screen2GraphCoords(clientX - rect.left, clientY - rect.top);
      const scale = Math.max(0.05, this.graph.zoom() || 1);
      let closest: GraphNode2D | undefined;
      let bestDist = Infinity;
      for (const node of this.nodes) {
        if (node.x === undefined || node.y === undefined) continue;
        const hit = Math.max(node.radius + 14 / scale, 22 / scale);
        const dist = Math.hypot(node.x - world.x, node.y - world.y);
        if (dist <= hit && dist < bestDist) {
          bestDist = dist;
          closest = node;
        }
      }
      if (closest) {
        this.longPressFired = true;
        this.openNodeMenu(closest, clientX, clientY);
      }
    }, LONG_PRESS_MS);
  }

  private openNodeMenu(node: GraphNode2D, clientX: number, clientY: number): void {
    const items = this.callbacks.getNodeContextMenu?.(node);
    if (!items?.length) return;
    this.adapter.showContextMenu({ clientX, clientY }, items);
  }

  private cancelSprings(): void {
    for (const raf of this.springs.values()) {
      this.cancelRaf(raf);
    }
    this.springs.clear();
  }

  private updateViewBounds(): void {
    const vp = this.viewportSize();
    if (!vp.width || !vp.height) {
      this.viewBounds = undefined;
      return;
    }
    const tl = this.graph.screen2GraphCoords(0, 0);
    const br = this.graph.screen2GraphCoords(vp.width, vp.height);
    if (!Number.isFinite(tl.x) || !Number.isFinite(tl.y) || !Number.isFinite(br.x) || !Number.isFinite(br.y)) {
      this.viewBounds = undefined;
      return;
    }
    const pad = CULL_PADDING_WORLD / Math.max(this.graph.zoom(), 0.2);
    this.viewBounds = {
      minX: Math.min(tl.x, br.x) - pad,
      maxX: Math.max(tl.x, br.x) + pad,
      minY: Math.min(tl.y, br.y) - pad,
      maxY: Math.max(tl.y, br.y) + pad,
    };
  }

  private isPointInBounds(x: number, y: number, margin = 0): boolean {
    const b = this.viewBounds;
    if (!b) return true;
    return x + margin >= b.minX && x - margin <= b.maxX && y + margin >= b.minY && y - margin <= b.maxY;
  }

  private isSegmentInBounds(x1: number, y1: number, x2: number, y2: number): boolean {
    const b = this.viewBounds;
    if (!b) return true;
    return (
      Math.max(x1, x2) >= b.minX &&
      Math.min(x1, x2) <= b.maxX &&
      Math.max(y1, y2) >= b.minY &&
      Math.min(y1, y2) <= b.maxY
    );
  }

  private saveViewport(layout: GraphMode): void {
    const center = this.graph.centerAt();
    const zoom = this.graph.zoom();
    const vp = this.viewportSize();
    const positions = new Map<string, { x: number; y: number }>();
    for (const node of this.nodes) {
      if (node.x !== undefined && node.y !== undefined) {
        positions.set(node.id, { x: node.x, y: node.y });
      }
    }
    this.viewports.set(layout, {
      zoom,
      x: center.x,
      y: center.y,
      width: vp.width,
      height: vp.height,
      nodeKey: this.nodeKey,
      positions,
    });
  }

  private viewportSize(): { width: number; height: number } {
    return {
      width: this.stage.clientWidth || this.graph.width(),
      height: this.stage.clientHeight || this.graph.height(),
    };
  }

  private fitInsets(): FitInsets {
    return this.callbacks.getFitInsets?.() ?? DEFAULT_INSETS;
  }

  private requestRedraw(): void {
    const zoom = this.graph.zoom();
    if (typeof zoom === 'number' && zoom > 0) {
      this.suppressZoomTrack = true;
      try {
        this.graph.zoom(zoom, 0);
      } finally {
        this.suppressZoomTrack = false;
      }
    }
  }

  private applyForces(): void {
    if (!this.state) return;
    const { forces } = this.state;
    const charge = this.graph.d3Force('charge');
    if (charge && 'strength' in charge && typeof charge.strength === 'function') {
      const manyBody = charge as unknown as ChargeForce;
      manyBody.strength(-forces.repel * 28);
      manyBody.distanceMax?.(Infinity);
    }
    const collide = this.graph.d3Force('collide');
    if (collide && 'radius' in collide && typeof collide.radius === 'function') {
      (collide as unknown as CollideForce).radius(node => node.radius + 6);
    }
    const link = this.graph.d3Force('link');
    if (link && 'distance' in link && typeof link.distance === 'function') {
      const degreeOf = (end: string | GraphNode2D): number =>
        typeof end === 'string' ? (this.nodesById.get(end)?.degree ?? 1) : end.degree;
      const radiusOf = (end: string | GraphNode2D): number =>
        typeof end === 'string' ? (this.nodesById.get(end)?.radius ?? 4) : end.radius;
      (link as unknown as LinkForce)
        .distance(item => forces.distance * 0.42 + radiusOf(item.source) + radiusOf(item.target))
        .strength(item => (forces.link * 0.65) / Math.max(1, Math.min(degreeOf(item.source), degreeOf(item.target))));
    }
  }

  private clearColorCaches(): void {
    this.nodeColors.clear();
    this.fadedNodeBuckets.clear();
    this.litNodeBuckets.clear();
  }

  private refreshHighlight(): void {
    if (!this.model || !this.settings || !this.resolved || !this.data) {
      this.highlight = { hovered: false };
      this.clearColorCaches();
      this.requestRedraw();
      return;
    }
    this.highlight = computeHighlight({
      ...(this.hoverId !== undefined && { hoverId: this.hoverId }),
      selectedTag: this.selectedTag,
      links: this.links,
      ...(this.base !== undefined && { base: this.base }),
      data: this.data,
      resolved: this.resolved,
      model: this.model,
      settings: this.settings,
    });
    this.clearColorCaches();
    this.requestRedraw();
  }

  /** Single batched render pass for links, arrows, nodes, and crisp screen-space labels. */
  private renderBatchedFrame(ctx: CanvasRenderingContext2D, globalScale: number): void {
    if (!this.visible || !this.model || !this.settings || !this.state) return;
    this.updateViewBounds();

    const scaleSafe = Math.max(globalScale, 0.25);
    const showArrows = this.state.display.arrows;
    const drawArrows = globalScale > 0.35;
    const linkThickness = this.state.display.linkThickness;
    const lineWidth = linkThickness / Math.sqrt(scaleSafe);
    const arrowScale = (6.5 * Math.max(linkThickness, 0.6)) / Math.sqrt(scaleSafe);
    const hlCenter = this.highlight.center;
    const hlLit = this.highlight.lit;

    // 1. Bucket visible links and arrowheads into fixed pre-allocated buffers (zero Map/string allocations per frame).
    // Slot order matches draw order: 0/1 normal (alpha 0.7), 2/3 faded (alpha 0.85), 4/5 accent (alpha 0.9); odd = dashed.
    for (let i = 0; i < 6; i++) this.linkSegs[i]!.length = 0;
    for (let i = 0; i < 3; i++) this.arrowTris[i]!.length = 0;

    for (const link of this.links) {
      const source = typeof link.source === 'object' ? link.source : this.nodesById.get(link.source);
      const target = typeof link.target === 'object' ? link.target : this.nodesById.get(link.target);
      if (!source || !target) continue;
      const sx = source.x;
      const sy = source.y;
      const tx = target.x;
      const ty = target.y;
      if (sx === undefined || sy === undefined || tx === undefined || ty === undefined) continue;
      if (!this.isSegmentInBounds(sx, sy, tx, ty)) continue;

      const tone = linkTone(source.id, target.id, this.highlight);
      const toneIdx = tone === 'accent' ? 2 : tone === 'faded' ? 1 : 0;
      const dashed = link.kind === 'related';
      this.linkSegs[toneIdx * 2 + (dashed ? 1 : 0)]!.push(sx, sy, tx, ty);

      const arrow = drawArrows && (link.kind === 'broader' || (!dashed && showArrows));
      if (arrow) {
        const dx = tx - sx;
        const dy = ty - sy;
        const len = Math.hypot(dx, dy);
        if (len > target.radius + 1) {
          const ux = dx / len;
          const uy = dy / len;
          const tipX = tx - ux * target.radius;
          const tipY = ty - uy * target.radius;
          const arrowLen = Math.min(len * 0.4, arrowScale);
          const arrowHalf = arrowLen * 0.42;
          const baseX = tipX - ux * arrowLen;
          const baseY = tipY - uy * arrowLen;
          this.arrowTris[toneIdx].push(
            tipX, tipY,
            baseX - uy * arrowHalf, baseY + ux * arrowHalf,
            baseX + uy * arrowHalf, baseY - ux * arrowHalf,
          );
        }
      }
    }

    ctx.save();
    ctx.lineWidth = lineWidth;
    const toneColors: [string, string, string] = [this.theme.line, this.fadedLineColor, this.theme.accent];
    const toneAlphas: [number, number, number] = [0.7, 0.85, 0.9];
    const dashPattern: [number, number] = [5 / scaleSafe, 4 / scaleSafe];

    const drawLinkSlots = (fromSlot: number, toSlot: number) => {
      for (let slot = fromSlot; slot < toSlot; slot++) {
        const segs = this.linkSegs[slot]!;
        if (segs.length === 0) continue;
        const toneIdx = slot >> 1;
        ctx.globalAlpha = toneAlphas[toneIdx]!;
        ctx.strokeStyle = toneColors[toneIdx]!;
        ctx.setLineDash((slot & 1) === 1 ? dashPattern : []);
        ctx.beginPath();
        for (let i = 0; i < segs.length; i += 4) {
          ctx.moveTo(segs[i]!, segs[i + 1]!);
          ctx.lineTo(segs[i + 2]!, segs[i + 3]!);
        }
        ctx.stroke();
      }
      ctx.setLineDash([]);
    };

    const drawArrowTones = (fromTone: number, toTone: number) => {
      for (let toneIdx = fromTone; toneIdx < toTone; toneIdx++) {
        const tris = this.arrowTris[toneIdx]!;
        if (tris.length === 0) continue;
        ctx.globalAlpha = toneAlphas[toneIdx]!;
        ctx.fillStyle = toneColors[toneIdx]!;
        ctx.beginPath();
        for (let i = 0; i < tris.length; i += 6) {
          ctx.moveTo(tris[i]!, tris[i + 1]!);
          ctx.lineTo(tris[i + 2]!, tris[i + 3]!);
          ctx.lineTo(tris[i + 4]!, tris[i + 5]!);
          ctx.closePath();
        }
        ctx.fill();
      }
    };

    // Draw normal and faded links/arrows behind all nodes.
    drawLinkSlots(0, 4);
    drawArrowTones(0, 2);

    // 2. Bucket visible nodes into reused style maps (faded nodes are pre-blended opaque so links never bleed through).
    for (const bucket of this.fadedNodeBuckets.values()) bucket.circles.length = 0;
    for (const bucket of this.litNodeBuckets.values()) bucket.circles.length = 0;
    const labels = this.frameLabels;
    labels.length = 0;
    let centerNode: GraphNode2D | undefined;
    let centerFill: string | undefined;
    const threshold = this.state.display.textFadeThreshold;

    for (const node of this.nodes) {
      if (node.x === undefined || node.y === undefined) continue;
      if (!this.isPointInBounds(node.x, node.y, node.radius + 48)) continue;

      let paint = this.nodeColors.get(node.id);
      if (!paint) {
        const raw = nodeColor2D(node, this.highlight, this.model, this.settings, this.theme);
        const fadedNode = raw.alpha < 1;
        const fill = fadedNode ? mixHex(raw.fill, this.theme.background, 1 - raw.alpha) : raw.fill;
        const alpha = fadedNode && fill === raw.fill ? raw.alpha : 1;
        paint = {
          fill,
          alpha,
          faded: fadedNode,
          key: `${fill}|${alpha}`,
        };
        this.nodeColors.set(node.id, paint);
      }
      if (node.id === hlCenter) {
        centerNode = node;
        centerFill = paint.fill;
      } else {
        const buckets = paint.faded ? this.fadedNodeBuckets : this.litNodeBuckets;
        let nBucket = buckets.get(paint.key);
        if (!nBucket) {
          nBucket = { fill: paint.fill, alpha: paint.alpha, circles: [] };
          buckets.set(paint.key, nBucket);
        }
        nBucket.circles.push(node.x, node.y, node.radius);
      }

      const isCenter = node.id === hlCenter;
      const faded = !!hlLit && !hlLit.has(node.id);
      const labelAlpha = labelOpacity2D(globalScale, threshold, isCenter, faded);
      if (labelAlpha > 0.03) {
        labels.push({
          node,
          x: node.x,
          y: node.y,
          alpha: labelAlpha,
          highlighted: isCenter,
        });
      }
    }

    const TWO_PI = Math.PI * 2;
    const drawNodeBuckets = (buckets: Map<string, NodeBucket>) => {
      for (const nBucket of buckets.values()) {
        const circles = nBucket.circles;
        if (circles.length === 0) continue;
        ctx.globalAlpha = nBucket.alpha;
        ctx.fillStyle = nBucket.fill;
        ctx.beginPath();
        for (let i = 0; i < circles.length; i += 3) {
          const cx = circles[i]!;
          const cy = circles[i + 1]!;
          const r = circles[i + 2]!;
          ctx.moveTo(cx + r, cy);
          ctx.arc(cx, cy, r, 0, TWO_PI);
        }
        ctx.fill();
      }
    };
    // Match Obsidian native graph z-order during focus/hover:
    // unfocused (faded) nodes sit behind highlighted edges, while focused (lit/center) nodes sit on top.
    drawNodeBuckets(this.fadedNodeBuckets);
    drawLinkSlots(4, 6);
    drawArrowTones(2, 3);
    drawNodeBuckets(this.litNodeBuckets);

    // Draw focused/hovered center node on top of all links and nodes (without an extra border ring).
    if (centerNode && centerNode.x !== undefined && centerNode.y !== undefined) {
      ctx.globalAlpha = 1;
      ctx.fillStyle = centerFill ?? this.theme.accent;
      ctx.beginPath();
      ctx.arc(centerNode.x, centerNode.y, centerNode.radius, 0, TWO_PI);
      ctx.fill();
    }

    // 3. Draw labels in crisp screen-pixel space so Canvas2D never blurs text via fractional world scaling.
    if (labels.length > 0) {
      const m = ctx.getTransform();
      const pxScale = globalScale > 0 && Number.isFinite(m.a) ? m.a / globalScale : 1;
      const safePxScale = Number.isFinite(pxScale) && pxScale > 0 ? pxScale : 1;
      const zoomFactor = globalScale < 0.85 ? Math.max(0.7, 0.85 + (globalScale - 0.85) * 0.35) : 1;
      const pxSize = Math.max(9, Math.round(12 * this.state.display.labelSize * zoomFactor));

      ctx.save();
      ctx.setTransform(safePxScale, 0, 0, safePxScale, 0, 0);
      ctx.font = `400 ${pxSize}px ${this.font}`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'top';
      ctx.fillStyle = this.theme.text;

      let lastAlpha = -1;
      const drawLabel = (item: LabelItem) => {
        const sx = Math.round((item.x * m.a + m.e) / safePxScale);
        const sy = Math.round(((item.y + item.node.radius) * m.d + m.f) / safePxScale) + 4;
        const quantAlpha = Math.round(item.alpha * 50) / 50;
        if (quantAlpha !== lastAlpha) {
          ctx.globalAlpha = quantAlpha;
          lastAlpha = quantAlpha;
        }
        ctx.fillText(item.node.name, sx, sy);
      };

      let hasHighlighted = false;
      for (const item of labels) {
        if (item.highlighted) {
          hasHighlighted = true;
          continue;
        }
        drawLabel(item);
      }
      if (hasHighlighted) {
        for (const item of labels) {
          if (item.highlighted) drawLabel(item);
        }
      }
      ctx.restore();
    }

    ctx.restore();
  }

  private handleNodeClick(node: GraphNode2D): void {
    if (node.tag) {
      const now = performance.now();
      const double = this.lastClick?.id === node.id && now - this.lastClick.at < DOUBLE_CLICK_MS;
      this.lastClick = double ? undefined : { id: node.id, at: now };
      if (this.singleClickTimer !== undefined) {
        clearTimeout(this.singleClickTimer);
        this.singleClickTimer = undefined;
      }
      this.selectedTag = node.tag;
      this.centeredTag = node.tag;
      this.moved = false;
      this.refreshHighlight();
      this.callbacks.onMoveChange?.();
      this.callbacks.onClickTag(node.tag, double);
      if (double) {
        this.centerOnNode(node);
      } else {
        this.singleClickTimer = setTimeout(() => {
          this.singleClickTimer = undefined;
          this.centerOnNode(node);
        }, SINGLE_CLICK_WAIT_MS);
      }
      return;
    }
    if (node.type === '' || node.type === 'attachment') {
      this.callbacks.onOpenNote(node.id);
    }
  }

  private centerOnNode(node: GraphNode2D): void {
    const target = computeCenterTransform(node, this.graph.zoom(), this.viewportSize(), this.fitInsets());
    if (!target) return;
    this.animateCamera(target.x, target.y, target.zoom, 350);
  }

  private handleNodeDrag(node: GraphNode2D): void {
    if (!this.state) return;
    const running = this.springs.get(node.id);
    if (running !== undefined) {
      this.cancelRaf(running);
      this.springs.delete(node.id);
    }
    if (this.state.layout !== 'force') return;
    if (!this.draggingForce) {
      this.draggingForce = true;
      this.dragTicked = false;
      this.restoreAlphaMin = true;
      this.graph.d3AlphaMin(0);
    }
    if (!this.state.forces.dragTension && this.draggingNode !== node) {
      this.releaseTempPins();
      this.draggingNode = node;
      for (const other of this.nodes) {
        if (other === node || other.fx !== undefined || other.x === undefined || other.y === undefined) continue;
        other.fx = other.x;
        other.fy = other.y;
        this.tempPinned.add(other);
      }
    }
  }

  private handleNodeDragEnd(node: GraphNode2D): void {
    this.lastDragEnd = performance.now();
    this.releaseTempPins();
    this.draggingNode = undefined;
    const hadHover = this.hoverId !== undefined;
    this.hoverId = undefined;
    this.el.classList.remove('is-pointing');
    if (!this.state) {
      if (hadHover) this.refreshHighlight();
      else this.requestRedraw();
      return;
    }
    if (this.state.layout === 'force') {
      delete node.fx;
      delete node.fy;
      const ticked = this.dragTicked;
      this.draggingForce = false;
      this.dragTicked = false;
      if (hadHover) this.refreshHighlight();
      else this.requestRedraw();
      if (this.restoreAlphaMin && !ticked) {
        this.graph.d3ReheatSimulation();
      }
      return;
    }
    if (hadHover) this.refreshHighlight();
    const home = this.treeHome.get(node.id);
    if (!home) return;
    const startX = node.x ?? home.x;
    const startY = node.y ?? home.y;
    node.fx = startX;
    node.fy = startY;
    const start = performance.now();
    const step = (now: number) => {
      const p = Math.min(1, (now - start) / SPRING_MS);
      const k = 1 + 2.2 * (p - 1) ** 3 + 1.2 * (p - 1) ** 2;
      const nextX = p < 1 ? startX + (home.x - startX) * k : home.x;
      const nextY = p < 1 ? startY + (home.y - startY) * k : home.y;
      node.x = nextX;
      node.y = nextY;
      node.fx = nextX;
      node.fy = nextY;
      this.requestRedraw();
      if (p < 1) {
        this.springs.set(node.id, this.scheduleRaf(step));
      } else {
        this.springs.delete(node.id);
      }
    };
    this.springs.set(node.id, this.scheduleRaf(step));
  }

  private releaseTempPins(): void {
    for (const pinned of this.tempPinned) {
      delete pinned.fx;
      delete pinned.fy;
    }
    this.tempPinned.clear();
  }
}
