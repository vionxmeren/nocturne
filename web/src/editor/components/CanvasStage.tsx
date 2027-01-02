import { Plus, Sparkles } from '@keyline-icons/react';
import { useCallback, useEffect, useMemo, useRef, useState, type DragEvent as ReactDragEvent, type MouseEvent as ReactMouseEvent, type PointerEvent as ReactPointerEvent } from 'react';
import { renderCard, type CardDoc, type Layer } from '@nocturne/core';
import { useI18n } from '@/i18n/provider';
import { playSound } from '@/lib/sound';
import { cn } from '@/lib/utils';
import { ContextMenu, ContextMenuContent, ContextMenuTrigger } from '@/components/ui/context-menu';
import { showUndoToast } from '../feedback';
import {
  computeMoveSnap,
  hitTestLayers,
  normalizeRect,
  pointInLayer,
  rectIntersects,
  rectOfLayer,
  selectionBounds,
  type Point,
  type Rect,
} from '../geometry';
import { inlineTextProp } from '../inline';
import { LAYER_TYPES, expandSelectionWithDescendants, layersTopDown } from '../layerDefaults';
import { timelineDurationOf } from '../motion';
import { projectData, projectThemeConfig } from '../project';
import {
  activeCardOf,
  activeProjectOf,
  beginGesture,
  cancelGesture,
  endGesture,
  updateGesture,
  useEditorStore,
  visibleLayers,
  type Guide,
} from '../store';
import { useBreakpoint, useIsCoarsePointer } from '../hooks/useMediaQuery';
import { SelectionOverlay } from './SelectionOverlay';
import { PAN_HINT_DURATION_MS, StagePanHint, StageToolRail, StageZoomHud } from '../stage/StageChrome';
import { SelectionToolbar } from '../stage/SelectionToolbar';
import { InlineTextEditor } from '../stage/InlineTextEditor';
import {
  STAGE_CONTEXT_MENU_CLASS,
  StageContextMenuItems,
  type StageReorderAction,
} from '../stage/StageContextMenu';
import { clamp, contextMenuRegion, panForResizedStage, type Bounds } from '../stage/layout';

const BLOCK_MIME = 'application/x-nocturne-block';
const EMPTY_LAYER_STATE: Record<string, { locked?: boolean; hidden?: boolean }> = {};

type HoverOutline = { id: string; rect: Rect; rotate: number };

function getCssAnimations(svg: SVGSVGElement): Animation[] {
  if (typeof svg.getAnimations !== 'function') return [];
  try {
    return svg.getAnimations({ subtree: true }) as Animation[];
  } catch {
    return [];
  }
}

/**
 * Drives count-up SMIL frames from the editor playhead without relying on the
 * browser's SVG timeline clock, so scrubbing and looping stay deterministic.
 */
function applyCountUpFrames(svg: SVGSVGElement, time: number): void {
  try {
    (svg as SVGSVGElement & { pauseAnimations?: () => void }).pauseAnimations?.();
  } catch {
    // SVG SMIL APIs are not available everywhere.
  }
  const texts = Array.from(svg.querySelectorAll('text[opacity="0"]'));
  for (const text of texts) {
    const sets = Array.from(text.children).filter(
      (child) => child.tagName.toLowerCase() === 'set' && (child.getAttribute('attributeName') ?? '') === 'opacity',
    );
    if (sets.length === 0) continue;
    let visible = false;
    for (const set of sets) {
      const begin = Number.parseFloat(set.getAttribute('begin') ?? '0') || 0;
      if (time + 0.0005 >= begin) visible = set.getAttribute('to') === '1';
    }
    (text as SVGElement).style.opacity = visible ? '1' : '0';
  }
}

/** Two-pointer touch session: moving together pans, changing distance zooms around the midpoint. */
type TwoPointerSession = {
  pointerIds: [number, number];
  startDist: number;
  startZoom: number;
  startPan: { x: number; y: number };
  world: Point;
};

type TouchLead = {
  selection: string[];
  editingLayerId: string | null;
};

function capturePointer(target: EventTarget | null, pointerId: number): void {
  try {
    (target as Element | null)?.setPointerCapture?.(pointerId);
  } catch {
    // Synthetic pointers and some browsers reject capture; dragging still works without it.
  }
}

function releaseCapturedPointer(target: EventTarget | null, pointerId: number): void {
  try {
    const element = target as Element | null;
    if (element?.hasPointerCapture?.(pointerId)) element.releasePointerCapture(pointerId);
  } catch {
    // Ignore capture release failures.
  }
}

type MoveInteraction = {
  kind: 'move';
  pointerId: number;
  startClient: Point;
  startCanvas: Point;
  baseLayers: Array<{ id: string; x: number; y: number }>;
  startBounds: Rect;
  moved: boolean;
};

type MarqueeInteraction = {
  kind: 'marquee';
  pointerId: number;
  start: Point;
  current: Point;
  additive: boolean;
  moved: boolean;
  startClient: Point;
};

type PanInteraction = {
  kind: 'pan';
  pointerId: number;
  startClient: Point;
  startPan: { x: number; y: number };
};

type Interaction = MoveInteraction | MarqueeInteraction | PanInteraction;

function isTypingTarget(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  const tag = target.tagName;
  return tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || target.isContentEditable;
}

function elementBounds(element: Element | null): Bounds | null {
  if (!element) return null;
  const rect = element.getBoundingClientRect();
  if (rect.width <= 0 || rect.height <= 0) return null;
  return { left: rect.left, top: rect.top, right: rect.right, bottom: rect.bottom };
}

export function CanvasStage() {
  const { t } = useI18n();
  const breakpoint = useBreakpoint();
  const viewportRef = useRef<HTMLDivElement>(null);
  const project = useEditorStore(activeProjectOf);
  const card = useEditorStore(activeCardOf);
  const selectedIds = useEditorStore((state) => state.selectedLayerIds);
  const zoom = useEditorStore((state) => state.zoom);
  const pan = useEditorStore((state) => state.pan);
  const previewTheme = useEditorStore((state) => state.previewTheme);
  const snapEnabled = useEditorStore((state) => state.snapEnabled);
  const guides = useEditorStore((state) => state.guides);
  const editingLayerId = useEditorStore((state) => state.editingLayerId);
  const replayNonce = useEditorStore((state) => state.replayNonce);
  const staticPreview = useEditorStore((state) => state.staticPreview);
  const playhead = useEditorStore((state) => state.playhead);
  const playing = useEditorStore((state) => state.playing);
  const cardSvgRef = useRef<HTMLDivElement>(null);
  const handTool = useEditorStore((state) => state.handTool);
  const setHandTool = useEditorStore((state) => state.setHandTool);
  const zoomBy = useEditorStore((state) => state.zoomBy);
  const resetZoom = useEditorStore((state) => state.resetZoom);
  const fitStage = useEditorStore((state) => state.fitStage);
  const zoomToSelection = useEditorStore((state) => state.zoomToSelection);
  const hintDismissed = useEditorStore((state) => state.stageHintDismissed);
  const dismissStageHint = useEditorStore((state) => state.dismissStageHint);
  const coarsePointer = useIsCoarsePointer();

  const [spaceHeld, setSpaceHeld] = useState(false);
  const [marquee, setMarquee] = useState<Rect | null>(null);
  const [dragOver, setDragOver] = useState(false);
  const [hover, setHover] = useState<HoverOutline | null>(null);

  const pointersRef = useRef(new Map<number, { x: number; y: number }>());
  const twoPointerRef = useRef<TwoPointerSession | null>(null);
  const touchLeadRef = useRef<TouchLead | null>(null);
  const interactionRef = useRef<Interaction | null>(null);
  const spaceRef = useRef(false);
  const contextPointRef = useRef<Point | null>(null);
  const lastTapRef = useRef<{ id: string; at: number; x: number; y: number } | null>(null);
  const snapAudioRef = useRef(false);
  const fitKeyRef = useRef('');
  const measuredRef = useRef(false);

  const ui = project.layerState[card.name] ?? EMPTY_LAYER_STATE;
  const hiddenSet = useMemo(
    () => new Set(Object.entries(ui).filter(([, value]) => value.hidden === true).map(([id]) => id)),
    [ui],
  );
  const data = useMemo(() => projectData(project), [project]);
  const themeConfig = useMemo(() => projectThemeConfig(project, previewTheme), [project, previewTheme]);
  const visibleDoc = useMemo<CardDoc>(() => {
    const byId = new Map(card.layers.map((layer) => [layer.id, layer]));
    const isVisible = (layer: Layer): boolean => {
      let current: Layer | undefined = layer;
      const seen = new Set<string>();
      while (current) {
        if (hiddenSet.has(current.id)) return false;
        if (!current.parentId || seen.has(current.parentId)) break;
        seen.add(current.parentId);
        current = byId.get(current.parentId);
      }
      return true;
    };
    return { ...card, layers: card.layers.filter(isVisible) };
  }, [card, hiddenSet]);
  const rendered = useMemo(() => {
    try {
      return {
        svg: renderCard(visibleDoc, {
          static: staticPreview,
          themeOverride: themeConfig,
          dataOverride: data,
        }),
        error: null as string | null,
      };
    } catch (error) {
      return { svg: '', error: error instanceof Error ? error.message : 'Render error' };
    }
  }, [visibleDoc, staticPreview, themeConfig, data]);

  const visibleSorted = useMemo(() => visibleLayers(card, project), [card, project]);
  const selectedLayers = useMemo(
    () => card.layers.filter((layer) => selectedIds.includes(layer.id) && !hiddenSet.has(layer.id)),
    [card.layers, selectedIds, hiddenSet],
  );
  const editingLayer = editingLayerId ? card.layers.find((layer) => layer.id === editingLayerId) ?? null : null;
  const editingProp = editingLayer ? inlineTextProp(editingLayer) : null;
  const panHintVisible = !coarsePointer && !hintDismissed;

  const clearHover = useCallback(() => {
    setHover((current) => (current === null ? current : null));
  }, []);

  const getCanvasPoint = useCallback((clientX: number, clientY: number): Point => {
    const element = viewportRef.current;
    if (!element) return { x: 0, y: 0 };
    const rect = element.getBoundingClientRect();
    const state = useEditorStore.getState();
    return {
      x: (clientX - rect.left - state.pan.x) / state.zoom,
      y: (clientY - rect.top - state.pan.y) / state.zoom,
    };
  }, []);

  const interactiveFilter = useCallback((cardNow: CardDoc, uiNow: Record<string, { locked?: boolean; hidden?: boolean }>) => {
    const byId = new Map(cardNow.layers.map((layer) => [layer.id, layer]));
    return (layer: Layer): boolean => {
      let current: Layer | undefined = layer;
      const seen = new Set<string>();
      while (current) {
        if (uiNow[current.id]?.locked === true || uiNow[current.id]?.hidden === true) return false;
        if (!current.parentId || seen.has(current.parentId)) break;
        seen.add(current.parentId);
        current = byId.get(current.parentId);
      }
      return true;
    };
  }, []);

  const layerAtPoint = useCallback(
    (point: Point): Layer | null => {
      const state = useEditorStore.getState();
      const projectNow = activeProjectOf(state);
      const cardNow = activeCardOf(state);
      const uiNow = projectNow.layerState[cardNow.name] ?? {};
      const interactive = interactiveFilter(cardNow, uiNow);
      const topDown = layersTopDown(cardNow);
      const roots = topDown.filter((layer) => !layer.parentId);
      const root = hitTestLayers(roots, point, interactive);
      if (!root) return null;
      if (root.type !== 'group') return root;
      const selected = new Set(state.selectedLayerIds);
      let current: Layer = root;
      while (current.type === 'group' && selected.has(current.id)) {
        const children = topDown.filter((layer) => layer.parentId === current.id);
        const hit = hitTestLayers(children, point, interactive);
        if (!hit) return current;
        current = hit;
      }
      return current;
    },
    [interactiveFilter],
  );

  /** Topmost layer under the pointer that supports inline text editing, including group children. */
  const inlineLayerAtPoint = useCallback(
    (point: Point): Layer | null => {
      const state = useEditorStore.getState();
      const projectNow = activeProjectOf(state);
      const cardNow = activeCardOf(state);
      const uiNow = projectNow.layerState[cardNow.name] ?? {};
      const interactive = interactiveFilter(cardNow, uiNow);
      for (const layer of layersTopDown(cardNow)) {
        if (!interactive(layer) || !inlineTextProp(layer)) continue;
        if (pointInLayer(layer, point)) return layer;
      }
      return null;
    },
    [interactiveFilter],
  );

  const startInlineEdit = useCallback((layer: Layer) => {
    const prop = inlineTextProp(layer);
    if (!prop) return;
    const state = useEditorStore.getState();
    state.selectLayer(layer.id, 'replace');
    state.setEditingLayerId(layer.id);
    playSound('open');
  }, []);

  const applyStageTime = useCallback((time: number, animations?: Animation[]) => {
    const svg = cardSvgRef.current?.querySelector('svg') as SVGSVGElement | null;
    if (!svg) return;
    const list = animations ?? getCssAnimations(svg);
    const ms = time * 1000;
    for (const anim of list) {
      try {
        anim.pause();
        anim.currentTime = ms;
      } catch {
        // Ignore animations that have already been replaced or detached.
      }
    }
    applyCountUpFrames(svg, time);
  }, []);

  // Seek the compiled CSS and SMIL animations whenever the playhead, card or
  // rendered document changes. While playing, the loop below advances it.
  useEffect(() => {
    if (staticPreview) return;
    applyStageTime(playhead);
  }, [playhead, staticPreview, replayNonce, rendered.svg, card.name, project.id, applyStageTime]);

  useEffect(() => {
    if (!playing || staticPreview) return;
    let frame = 0;
    let last = typeof performance !== 'undefined' ? performance.now() : Date.now();
    const tick = (now: number) => {
      const state = useEditorStore.getState();
      const cardNow = activeCardOf(state);
      const duration = timelineDurationOf(cardNow);
      const delta = Math.max(0, (now - last) / 1000) * state.playbackSpeed;
      last = now;
      let next = state.playhead + delta;
      if (next >= duration) {
        if (cardNow.timeline?.loop) {
          next = next % Math.max(0.1, duration);
        } else {
          state.setPlayhead(duration);
          applyStageTime(duration);
          state.setPlaying(false);
          return;
        }
      }
      state.setPlayhead(next);
      applyStageTime(next);
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [playing, staticPreview, card.name, replayNonce, project.id, applyStageTime]);

  // Respect the system reduced motion preference: pause on the final frame
  // instead of autoplaying compiled CSS and SMIL animations.
  useEffect(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return;
    if (!window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const state = useEditorStore.getState();
    state.setPlaying(false);
    state.setPlayhead(timelineDurationOf(activeCardOf(state)));
  }, []);

  // Keep the store viewport size in sync with the real stage element. Later
  // size changes (panel toggles, timeline resizing) keep the visual center.
  useEffect(() => {
    const element = viewportRef.current;
    if (!element) return;
    const measure = () => {
      const rect = element.getBoundingClientRect();
      const width = element.clientWidth || rect.width || (typeof window !== 'undefined' ? window.innerWidth : 1200);
      const height = element.clientHeight || rect.height || (typeof window !== 'undefined' ? window.innerHeight : 800);
      const state = useEditorStore.getState();
      const previous = state.viewport;
      if (Math.abs(previous.width - width) < 1 && Math.abs(previous.height - height) < 1) return;
      if (measuredRef.current) {
        const nextPan = panForResizedStage(previous, { width, height }, state.pan);
        state.setStageViewport(width, height);
        useEditorStore.getState().setViewport(useEditorStore.getState().zoom, nextPan);
      } else {
        measuredRef.current = true;
        state.setStageViewport(width, height);
      }
    };
    measure();
    let observer: ResizeObserver | null = null;
    if (typeof ResizeObserver !== 'undefined') {
      observer = new ResizeObserver(measure);
      observer.observe(element);
    }
    window.addEventListener('resize', measure);
    return () => {
      observer?.disconnect();
      window.removeEventListener('resize', measure);
    };
  }, []);

  // Fit the card when the open project or card changes.
  useEffect(() => {
    const key = `${project.id}|${card.name}`;
    if (fitKeyRef.current === key) return;
    fitKeyRef.current = key;
    const frame = requestAnimationFrame(() => {
      useEditorStore.getState().fitStage();
    });
    return () => cancelAnimationFrame(frame);
  }, [project.id, card.name]);

  // The one-time Space-to-pan hint dismisses itself after a few seconds.
  useEffect(() => {
    if (!panHintVisible) return;
    const timer = window.setTimeout(() => {
      useEditorStore.getState().dismissStageHint();
    }, PAN_HINT_DURATION_MS);
    return () => window.clearTimeout(timer);
  }, [panHintVisible]);

  // Using the hand tool counts as tool use and dismisses the hint.
  useEffect(() => {
    if (handTool) dismissStageHint();
  }, [handTool, dismissStageHint]);

  useEffect(() => {
    if (handTool || spaceHeld) clearHover();
  }, [handTool, spaceHeld, clearHover]);

  // Plain wheel and two-finger trackpad scroll pan directly in both axes.
  // Shift + wheel pans horizontally; Ctrl/Cmd + wheel zooms around the
  // pointer. Overlays and form fields keep their native scrolling, and
  // preventDefault stops horizontal trackpad swipes from triggering browser
  // back or forward navigation.
  useEffect(() => {
    const element = viewportRef.current;
    if (!element) return;
    const onWheel = (event: WheelEvent) => {
      const target = event.target instanceof Element ? event.target : null;
      if (
        target?.closest(
          '[data-overlay], textarea, input, select, [contenteditable="true"], [role="menu"], [role="dialog"]',
        )
      ) {
        return;
      }
      const state = useEditorStore.getState();
      if (event.ctrlKey || event.metaKey) {
        event.preventDefault();
        const rect = element.getBoundingClientRect();
        const sx = event.clientX - rect.left;
        const sy = event.clientY - rect.top;
        const worldX = (sx - state.pan.x) / state.zoom;
        const worldY = (sy - state.pan.y) / state.zoom;
        const unitY =
          event.deltaMode === 1
            ? 16
            : event.deltaMode === 2
              ? element.clientHeight || rect.height || state.viewport.height
              : 1;
        const nextZoom = clamp(state.zoom * Math.exp(-event.deltaY * unitY * 0.0015), 0.25, 4);
        state.setViewport(nextZoom, { x: sx - worldX * nextZoom, y: sy - worldY * nextZoom });
        setHover(null);
        return;
      }
      const unitX =
        event.deltaMode === 1
          ? 16
          : event.deltaMode === 2
            ? element.clientWidth || state.viewport.width
            : 1;
      const unitY =
        event.deltaMode === 1
          ? 16
          : event.deltaMode === 2
            ? element.clientHeight || state.viewport.height
            : 1;
      const deltaX = event.deltaX * unitX;
      const deltaY = event.deltaY * unitY;
      const panX = event.shiftKey && deltaX === 0 ? deltaY : deltaX;
      const panY = event.shiftKey ? 0 : deltaY;
      if (panX === 0 && panY === 0) return;
      event.preventDefault();
      state.setViewport(state.zoom, { x: state.pan.x - panX, y: state.pan.y - panY });
      state.dismissStageHint();
      setHover(null);
    };
    element.addEventListener('wheel', onWheel, { passive: false });
    return () => element.removeEventListener('wheel', onWheel);
  }, []);

  // Hold Space or drag with two fingers to pan; the hand tool tooltip and the
  // transient hint teach both.
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const down = (event: KeyboardEvent) => {
      if (event.code !== 'Space' || event.repeat) return;
      const state = useEditorStore.getState();
      if (state.modal || state.commandOpen || isTypingTarget(event.target)) return;
      const target = event.target instanceof HTMLElement ? event.target : null;
      if (target?.closest('button, a, input, textarea, select, [role="button"], [role="option"], [role="menuitem"]')) return;
      spaceRef.current = true;
      setSpaceHeld(true);
      event.preventDefault();
    };
    const up = (event: KeyboardEvent) => {
      if (event.code !== 'Space') return;
      spaceRef.current = false;
      setSpaceHeld(false);
    };
    const blur = () => {
      spaceRef.current = false;
      setSpaceHeld(false);
    };
    window.addEventListener('keydown', down);
    window.addEventListener('keyup', up);
    window.addEventListener('blur', blur);
    return () => {
      window.removeEventListener('keydown', down);
      window.removeEventListener('keyup', up);
      window.removeEventListener('blur', blur);
    };
  }, []);

  const beginTwoPointer = () => {
    const ids = [...pointersRef.current.keys()];
    const first = ids[0];
    const second = ids[1];
    if (first === undefined || second === undefined) return;
    const p1 = pointersRef.current.get(first)!;
    const p2 = pointersRef.current.get(second)!;
    const element = viewportRef.current;
    if (!element) return;
    const state = useEditorStore.getState();
    const rect = element.getBoundingClientRect();
    const mid = { x: (p1.x + p2.x) / 2, y: (p1.y + p2.y) / 2 };
    const sx = mid.x - rect.left;
    const sy = mid.y - rect.top;
    twoPointerRef.current = {
      pointerIds: [first, second],
      startDist: Math.max(1, Math.hypot(p2.x - p1.x, p2.y - p1.y)),
      startZoom: state.zoom,
      startPan: state.pan,
      world: { x: (sx - state.pan.x) / state.zoom, y: (sy - state.pan.y) / state.zoom },
    };
  };

  const onPointerDown = (event: ReactPointerEvent<HTMLDivElement>) => {
    const target = event.target as HTMLElement;
    if (target.closest('[data-overlay], textarea, input, button, a, [role="button"]')) return;
    viewportRef.current?.focus({ preventScroll: true });
    clearHover();

    const state = useEditorStore.getState();
    pointersRef.current.set(event.pointerId, { x: event.clientX, y: event.clientY });
    const point = getCanvasPoint(event.clientX, event.clientY);
    contextPointRef.current = point;

    if (pointersRef.current.size === 1 && event.pointerType !== 'mouse') {
      touchLeadRef.current = {
        selection: [...state.selectedLayerIds],
        editingLayerId: state.editingLayerId,
      };
    }

    if (pointersRef.current.size === 2) {
      // A second finger turns the gesture into a two-finger pan or pinch.
      // Cancel any provisional single-finger move, marquee or selection made
      // when the first finger landed, so two-finger drags never select or
      // nudge a layer.
      const interaction = interactionRef.current;
      if (interaction?.kind === 'move' && interaction.moved) {
        cancelGesture();
        snapAudioRef.current = false;
      }
      interactionRef.current = null;
      setMarquee(null);
      state.setGuides([]);
      const lead = touchLeadRef.current;
      if (lead) {
        const live = useEditorStore.getState();
        const sameSelection =
          live.selectedLayerIds.length === lead.selection.length &&
          live.selectedLayerIds.every((id, index) => id === lead.selection[index]);
        if (!sameSelection) live.setSelection(lead.selection);
        if (live.editingLayerId !== lead.editingLayerId) live.setEditingLayerId(lead.editingLayerId);
      }
      capturePointer(event.currentTarget, event.pointerId);
      state.dismissStageHint();
      beginTwoPointer();
      return;
    }
    if (pointersRef.current.size > 2) return;

    if (state.handTool || spaceRef.current || event.button === 1) {
      interactionRef.current = {
        kind: 'pan',
        pointerId: event.pointerId,
        startClient: { x: event.clientX, y: event.clientY },
        startPan: state.pan,
      };
      state.dismissStageHint();
      capturePointer(event.currentTarget, event.pointerId);
      return;
    }
    if (event.pointerType === 'mouse' && event.button !== 0) return;

    const layer = layerAtPoint(point);
    if (layer) {
      const alreadySelected = state.selectedLayerIds.includes(layer.id);
      const multiModifier = event.shiftKey || event.metaKey || event.ctrlKey;
      if (multiModifier) {
        state.selectLayer(layer.id, 'toggle');
        if (!useEditorStore.getState().selectedLayerIds.includes(layer.id)) return;
      } else if (!alreadySelected) {
        state.selectLayer(layer.id, 'replace');
      }

      if (event.pointerType !== 'mouse') {
        const now = Date.now();
        const last = lastTapRef.current;
        if (last && last.id === layer.id && now - last.at < 320 && Math.hypot(point.x - last.x, point.y - last.y) < 24) {
          lastTapRef.current = null;
          startInlineEdit(inlineLayerAtPoint(point) ?? layer);
          return;
        }
        lastTapRef.current = { id: layer.id, at: now, x: point.x, y: point.y };
      }

      if (event.altKey && event.pointerType === 'mouse') {
        const current = useEditorStore.getState();
        const projectNow = activeProjectOf(current);
        const cardNow = activeCardOf(current);
        const uiNow = projectNow.layerState[cardNow.name] ?? {};
        const ids = current.selectedLayerIds.filter((id) => uiNow[id]?.locked !== true && uiNow[id]?.hidden !== true);
        if (ids.length > 0) {
          const created = current.duplicateLayers(ids);
          if (created.length > 0) playSound('copy');
        }
      }

      const after = useEditorStore.getState();
      const cardAfter = activeCardOf(after);
      const uiAfter = activeProjectOf(after).layerState[cardAfter.name] ?? {};
      const movable = cardAfter.layers.filter(
        (item) => after.selectedLayerIds.includes(item.id) && uiAfter[item.id]?.locked !== true && uiAfter[item.id]?.hidden !== true,
      );
      if (movable.length > 0) {
        const moveIds = new Set(expandSelectionWithDescendants(cardAfter, movable.map((item) => item.id)));
        const moveLayers = cardAfter.layers.filter((item) => moveIds.has(item.id));
        interactionRef.current = {
          kind: 'move',
          pointerId: event.pointerId,
          startClient: { x: event.clientX, y: event.clientY },
          startCanvas: point,
          baseLayers: moveLayers.map((item) => ({ id: item.id, x: item.x, y: item.y })),
          startBounds: selectionBounds(movable),
          moved: false,
        };
        capturePointer(event.currentTarget, event.pointerId);
      }
      return;
    }

    interactionRef.current = {
      kind: 'marquee',
      pointerId: event.pointerId,
      start: point,
      current: point,
      additive: event.shiftKey || event.metaKey || event.ctrlKey,
      moved: false,
      startClient: { x: event.clientX, y: event.clientY },
    };
    capturePointer(event.currentTarget, event.pointerId);
  };

  const updateHover = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (event.pointerType !== 'mouse') {
      clearHover();
      return;
    }
    const state = useEditorStore.getState();
    if (state.handTool || spaceRef.current || state.editingLayerId) {
      clearHover();
      return;
    }
    const target = event.target instanceof HTMLElement ? event.target : null;
    if (target?.closest('[data-overlay], button, a, input, textarea, [role="menuitem"]')) {
      clearHover();
      return;
    }
    const layer = layerAtPoint(getCanvasPoint(event.clientX, event.clientY));
    if (!layer || state.selectedLayerIds.includes(layer.id)) {
      clearHover();
      return;
    }
    const rotate = layer.rotate ?? 0;
    setHover((current) => {
      if (
        current &&
        current.id === layer.id &&
        current.rect.x === layer.x &&
        current.rect.y === layer.y &&
        current.rect.w === layer.w &&
        current.rect.h === layer.h &&
        current.rotate === rotate
      ) {
        return current;
      }
      return { id: layer.id, rect: rectOfLayer(layer), rotate };
    });
  };

  const onPointerMove = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (pointersRef.current.has(event.pointerId)) {
      pointersRef.current.set(event.pointerId, { x: event.clientX, y: event.clientY });
    }

    const twoPointer = twoPointerRef.current;
    if (twoPointer) {
      const p1 = pointersRef.current.get(twoPointer.pointerIds[0]);
      const p2 = pointersRef.current.get(twoPointer.pointerIds[1]);
      const element = viewportRef.current;
      if (!p1 || !p2 || !element) return;
      const distance = Math.max(1, Math.hypot(p2.x - p1.x, p2.y - p1.y));
      const mid = { x: (p1.x + p2.x) / 2, y: (p1.y + p2.y) / 2 };
      const rect = element.getBoundingClientRect();
      // Constant distance keeps the zoom and translates the pan by the
      // midpoint delta; a changing distance zooms around the same midpoint.
      const nextZoom = clamp(twoPointer.startZoom * (distance / twoPointer.startDist), 0.25, 4);
      useEditorStore.getState().setViewport(nextZoom, {
        x: mid.x - rect.left - twoPointer.world.x * nextZoom,
        y: mid.y - rect.top - twoPointer.world.y * nextZoom,
      });
      return;
    }

    const interaction = interactionRef.current;
    if (!interaction || interaction.pointerId !== event.pointerId) {
      updateHover(event);
      return;
    }
    const state = useEditorStore.getState();

    if (interaction.kind === 'pan') {
      state.setViewport(state.zoom, {
        x: interaction.startPan.x + (event.clientX - interaction.startClient.x),
        y: interaction.startPan.y + (event.clientY - interaction.startClient.y),
      });
      return;
    }

    const point = getCanvasPoint(event.clientX, event.clientY);
    if (interaction.kind === 'marquee') {
      const distance = Math.hypot(event.clientX - interaction.startClient.x, event.clientY - interaction.startClient.y);
      if (distance > 4) {
        interaction.moved = true;
        interaction.current = point;
        setMarquee(normalizeRect(interaction.start, point));
      }
      return;
    }

    const rawDx = point.x - interaction.startCanvas.x;
    const rawDy = point.y - interaction.startCanvas.y;
    if (!interaction.moved) {
      const screenDistance = Math.hypot(rawDx * state.zoom, rawDy * state.zoom);
      if (screenDistance < 3) return;
      interaction.moved = true;
      beginGesture('Move');
      playSound('dragStart');
      state.setEditingLayerId(null);
      snapAudioRef.current = false;
    }
    let dx = rawDx;
    let dy = rawDy;
    if (event.shiftKey) {
      if (Math.abs(dx) >= Math.abs(dy)) dy = 0;
      else dx = 0;
    }
    let nextGuides: Guide[] = [];
    if (state.snapEnabled) {
      const movingBounds: Rect = {
        x: interaction.startBounds.x + dx,
        y: interaction.startBounds.y + dy,
        w: interaction.startBounds.w,
        h: interaction.startBounds.h,
      };
      const movingIds = new Set(interaction.baseLayers.map((item) => item.id));
      const cardNow = activeCardOf(state);
      const projectNow = activeProjectOf(state);
      const siblingRects = visibleLayers(cardNow, projectNow)
        .filter((layer) => !movingIds.has(layer.id))
        .map(rectOfLayer);
      const snap = computeMoveSnap(movingBounds, siblingRects, cardNow.canvas, 6 / state.zoom);
      dx += snap.dx;
      dy += snap.dy;
      nextGuides = snap.guides;
    }
    state.setGuides(nextGuides);
    if (nextGuides.length > 0 && !snapAudioRef.current) {
      snapAudioRef.current = true;
      playSound('snap');
    } else if (nextGuides.length === 0) {
      snapAudioRef.current = false;
    }
    const baseMap = new Map(interaction.baseLayers.map((item) => [item.id, item]));
    updateGesture(({ card: draftCard }) => {
      for (const layer of draftCard.layers) {
        const base = baseMap.get(layer.id);
        if (!base) continue;
        layer.x = Math.round((base.x + dx) * 100) / 100;
        layer.y = Math.round((base.y + dy) * 100) / 100;
      }
    });
  };

  const onPointerUp = (event: ReactPointerEvent<HTMLDivElement>) => {
    pointersRef.current.delete(event.pointerId);
    if (twoPointerRef.current) {
      if (pointersRef.current.size < 2) {
        twoPointerRef.current = null;
        interactionRef.current = null;
        touchLeadRef.current = null;
      }
      return;
    }
    if (pointersRef.current.size === 0) touchLeadRef.current = null;
    const interaction = interactionRef.current;
    if (!interaction || interaction.pointerId !== event.pointerId) return;
    interactionRef.current = null;
    releaseCapturedPointer(event.currentTarget, event.pointerId);
    const state = useEditorStore.getState();

    if (interaction.kind === 'move') {
      if (interaction.moved) {
        state.setGuides([]);
        endGesture('Move');
        playSound('drop');
        snapAudioRef.current = false;
      }
      return;
    }

    if (interaction.kind === 'marquee') {
      const rect = normalizeRect(interaction.start, interaction.current);
      if (interaction.moved && (rect.w > 2 || rect.h > 2)) {
        const cardNow = activeCardOf(state);
        const projectNow = activeProjectOf(state);
        const uiNow = projectNow.layerState[cardNow.name] ?? {};
        const hits = visibleLayers(cardNow, projectNow)
          .filter((layer) => !layer.parentId && uiNow[layer.id]?.locked !== true && rectIntersects(rect, rectOfLayer(layer)))
          .map((layer) => layer.id);
        const ids = interaction.additive ? [...new Set([...state.selectedLayerIds, ...hits])] : hits;
        state.setSelection(ids);
        if (ids.length > 0) playSound('select');
      } else if (!interaction.additive) {
        state.clearSelection();
      }
      setMarquee(null);
    }
  };

  const onPointerCancel = (event: ReactPointerEvent<HTMLDivElement>) => {
    pointersRef.current.delete(event.pointerId);
    if (twoPointerRef.current) {
      twoPointerRef.current = null;
      interactionRef.current = null;
      touchLeadRef.current = null;
      return;
    }
    if (pointersRef.current.size === 0) touchLeadRef.current = null;
    const interaction = interactionRef.current;
    if (!interaction || interaction.pointerId !== event.pointerId) return;
    interactionRef.current = null;
    if (interaction.kind === 'move' && interaction.moved) {
      cancelGesture();
      useEditorStore.getState().setGuides([]);
    }
    if (interaction.kind === 'marquee') setMarquee(null);
  };

  const onDoubleClick = (event: ReactMouseEvent<HTMLDivElement>) => {
    const target = event.target as HTMLElement;
    if (target.closest('[data-overlay], textarea, input, button, a')) return;
    const point = getCanvasPoint(event.clientX, event.clientY);
    const inlineLayer = inlineLayerAtPoint(point);
    if (inlineLayer) {
      startInlineEdit(inlineLayer);
      return;
    }
    const layer = layerAtPoint(point);
    if (layer) startInlineEdit(layer);
  };

  const onDragOver = (event: ReactDragEvent<HTMLDivElement>) => {
    const types = Array.from(event.dataTransfer.types ?? []);
    if (!types.includes(BLOCK_MIME)) return;
    event.preventDefault();
    event.dataTransfer.dropEffect = 'copy';
    if (!dragOver) setDragOver(true);
    clearHover();
  };

  const onDragLeave = (event: ReactDragEvent<HTMLDivElement>) => {
    const next = event.relatedTarget as Node | null;
    if (!next || !event.currentTarget.contains(next)) setDragOver(false);
  };

  const onDrop = (event: ReactDragEvent<HTMLDivElement>) => {
    setDragOver(false);
    const raw = event.dataTransfer.getData(BLOCK_MIME) || event.dataTransfer.getData('text/plain');
    if (!LAYER_TYPES.includes(raw as Layer['type'])) return;
    event.preventDefault();
    const type = raw as Layer['type'];
    const point = getCanvasPoint(event.clientX, event.clientY);
    useEditorStore.getState().addLayer(type, point);
    playSound('drop');
    showUndoToast(t('toast.addedBlock', { type: t(`blocks.${type}`) }));
  };

  const onContextOpenChange = (open: boolean) => {
    if (!open) return;
    interactionRef.current = null;
    twoPointerRef.current = null;
    touchLeadRef.current = null;
    pointersRef.current.clear();
    setMarquee(null);
    clearHover();
    useEditorStore.getState().setGuides([]);
    const point = contextPointRef.current;
    if (!point) return;
    const layer = layerAtPoint(point);
    const state = useEditorStore.getState();
    if (layer && !state.selectedLayerIds.includes(layer.id)) state.selectLayer(layer.id, 'replace');
  };

  const getMenuBoundary = useCallback((): Bounds | null => {
    const stageEl = viewportRef.current;
    if (!stageEl) return null;
    const stage = elementBounds(stageEl);
    if (!stage) return null;
    return contextMenuRegion(stage, elementBounds(stageEl.querySelector('[data-stage-chrome="rail"]')), elementBounds(stageEl.querySelector('[data-stage-chrome="hud"]')));
  }, []);

  const contextLayer = selectedLayers.length === 1 ? selectedLayers[0]! : null;
  const contextAllLocked = selectedLayers.length > 0 && selectedLayers.every((layer) => ui[layer.id]?.locked === true);
  const contextHidden = contextLayer ? ui[contextLayer.id]?.hidden === true : false;

  const duplicateFromMenu = () => {
    const state = useEditorStore.getState();
    const ids = selectedLayers.map((layer) => layer.id);
    if (ids.length === 0) return;
    const created = state.duplicateLayers(ids);
    if (created.length > 0) {
      playSound('copy');
      showUndoToast(t('toast.duplicated', { count: created.length }));
    }
  };
  const deleteFromMenu = () => {
    const state = useEditorStore.getState();
    const ids = selectedLayers.map((layer) => layer.id);
    if (ids.length === 0) return;
    const count = state.deleteLayers(ids);
    if (count > 0) {
      playSound('delete');
      showUndoToast(t('toast.deletedLayers', { count }));
    }
  };
  const lockFromMenu = () => {
    const state = useEditorStore.getState();
    const ids = selectedLayers.map((layer) => layer.id);
    if (ids.length === 0) return;
    const locked = state.toggleLayersLock(ids);
    playSound(locked ? 'toggleOn' : 'toggleOff');
  };
  const toggleHiddenFromMenu = (layer: Layer) => {
    const state = useEditorStore.getState();
    const hidden = state.toggleLayerHidden(layer.id);
    playSound(hidden ? 'toggleOff' : 'toggleOn');
  };
  const reorderFromMenu = (action: StageReorderAction) => {
    if (!contextLayer) return;
    const state = useEditorStore.getState();
    if (action === 'front') state.bringToFront(contextLayer.id);
    else if (action === 'forward') state.bringForward(contextLayer.id);
    else if (action === 'backward') state.sendBackward(contextLayer.id);
    else state.sendToBack(contextLayer.id);
    playSound('reorder');
  };

  const openBlocksPanel = () => {
    const state = useEditorStore.getState();
    if (state.focusMode) state.setFocusMode(false);
    state.setLeftTab('blocks');
    if (breakpoint === 'phone') {
      state.setActiveMobilePanel('blocks');
    } else {
      if (breakpoint === 'tablet') state.setRightOpen(false);
      state.setLeftOpen(true);
    }
  };

  const cursorClass = handTool || spaceHeld ? 'cursor-grab active:cursor-grabbing' : hover ? 'cursor-move' : 'cursor-default';
  const rectStyle = marquee
    ? {
        left: marquee.x,
        top: marquee.y,
        width: marquee.w,
        height: marquee.h,
      }
    : null;
  const canvasRadius = card.canvas.radius ?? 14;

  return (
    <ContextMenu boundary={getMenuBoundary} onOpenChange={onContextOpenChange}>
      <ContextMenuTrigger>
        <div
          ref={viewportRef}
          tabIndex={0}
          role="group"
          aria-label={t('stage.canvasLabel')}
          data-testid="stage-viewport"
          data-snap={snapEnabled}
          className={cn(
            'n-stage-grid relative min-h-0 min-w-0 flex-1 overflow-hidden overscroll-none outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring',
            cursorClass,
          )}
          style={{ touchAction: 'none' }}
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={onPointerUp}
          onPointerCancel={onPointerCancel}
          onPointerLeave={clearHover}
          onDoubleClick={onDoubleClick}
          onDragOver={onDragOver}
          onDragLeave={onDragLeave}
          onDrop={onDrop}
        >
          {/* World: canvas coordinates scaled and panned by the viewport transform. */}
          <div
            className="absolute left-0 top-0 origin-top-left"
            style={{
              width: card.canvas.width,
              height: card.canvas.height,
              transform: `translate(${pan.x}px, ${pan.y}px) scale(${zoom})`,
            }}
          >
            <div
              className="relative"
              style={{
                width: card.canvas.width,
                height: card.canvas.height,
                borderRadius: canvasRadius,
                boxShadow: `0 0 0 ${Math.max(1, 1.25 / zoom)}px rgba(221,221,245,0.10), 0 24px 80px -24px rgba(0,0,0,0.8)`,
              }}
              data-testid="card-frame"
            >
              <div
                ref={cardSvgRef}
                key={`${project.id}:${card.name}:${replayNonce}:${staticPreview ? 'static' : 'live'}`}
                data-testid="card-svg"
                className="pointer-events-none h-full w-full [&_svg]:block [&_svg]:h-full [&_svg]:w-full"
                dangerouslySetInnerHTML={{ __html: rendered.svg }}
              />
              {rendered.error ? (
                <div className="absolute inset-0 grid place-items-center bg-background/90 p-6 text-center text-sm text-destructive">
                  {rendered.error}
                </div>
              ) : null}

              {rectStyle ? (
                <div
                  data-testid="marquee"
                  className="pointer-events-none absolute border border-primary/80 bg-primary/10"
                  style={{ ...rectStyle, borderWidth: 1.5 / zoom }}
                />
              ) : null}

              {hover && !selectedIds.includes(hover.id) ? (
                <div
                  data-testid="stage-hover-outline"
                  aria-hidden="true"
                  className="pointer-events-none absolute"
                  style={{
                    left: hover.rect.x,
                    top: hover.rect.y,
                    width: hover.rect.w,
                    height: hover.rect.h,
                    transform: hover.rotate ? `rotate(${hover.rotate}deg)` : undefined,
                    transformOrigin: 'center',
                    boxShadow: `0 0 0 ${1.5 / zoom}px color-mix(in srgb, var(--nocturne-lilac) 70%, transparent)`,
                  }}
                />
              ) : null}

              {selectedLayers.length > 0 && !marquee ? (
                <SelectionOverlay
                  layers={selectedLayers}
                  allLayers={visibleSorted}
                  card={card}
                  zoom={zoom}
                  snapEnabled={snapEnabled}
                  coarsePointer={coarsePointer}
                  getCanvasPoint={getCanvasPoint}
                />
              ) : null}

              {guides.map((guide, index) => (
                <div
                  key={`${guide.axis}-${guide.position}-${index}`}
                  aria-hidden="true"
                  className="pointer-events-none absolute bg-primary"
                  style={
                    guide.axis === 'x'
                      ? { left: guide.position, top: 0, height: card.canvas.height, width: 1 / zoom }
                      : { top: guide.position, left: 0, width: card.canvas.width, height: 1 / zoom }
                  }
                />
              ))}
            </div>
          </div>

          {editingLayer && editingProp ? <InlineTextEditor layer={editingLayer} prop={editingProp} /> : null}

          {card.layers.length === 0 ? (
            <div data-testid="stage-empty-state" className="pointer-events-none absolute inset-0 z-10 grid place-items-center p-6">
              <div className="pointer-events-auto flex w-full max-w-xs flex-col items-center gap-3 rounded-3xl border border-dashed border-primary/35 bg-card/90 px-6 py-6 text-center shadow-[0_28px_60px_-30px_rgba(0,0,0,0.9),inset_0_1px_0_rgba(221,221,245,0.06)] backdrop-blur-md">
                <span
                  aria-hidden="true"
                  className="grid size-11 shrink-0 place-items-center rounded-2xl border border-primary/30 bg-primary/15 text-[color:var(--nocturne-lilac)] shadow-[inset_0_1px_0_rgba(221,221,245,0.12)]"
                >
                  <Sparkles className="size-5" />
                </span>
                <div className="flex flex-col gap-1">
                  <p className="text-sm font-medium leading-5 text-foreground">{t('stage.emptyStage')}</p>
                  <p className="text-[11px] leading-relaxed text-muted-foreground">{t('stage.emptyHint')}</p>
                </div>
                <button
                  type="button"
                  data-testid="stage-empty-action"
                  onClick={openBlocksPanel}
                  className="inline-flex min-h-9 cursor-pointer items-center justify-center gap-2 rounded-full bg-primary px-4 text-xs font-semibold text-primary-foreground shadow-[0_8px_22px_-12px_rgba(169,173,224,0.9),inset_0_1px_0_rgba(255,255,255,0.14)] outline-none transition-[background-color,transform] duration-150 hover:bg-primary/90 focus-visible:ring-2 focus-visible:ring-ring motion-safe:active:scale-[0.97] motion-reduce:active:scale-100 pointer-coarse:min-h-11"
                >
                  <Plus className="size-4" aria-hidden="true" />
                  {t('stage.emptyAction')}
                </button>
              </div>
            </div>
          ) : null}

          {dragOver ? (
            <div
              data-testid="drop-overlay"
              className="pointer-events-none absolute inset-3 z-20 grid place-items-center rounded-2xl border-2 border-dashed border-primary bg-primary/10 text-sm font-medium text-foreground"
            >
              {t('stage.dropHint')}
            </div>
          ) : null}

          <StageToolRail
            handTool={handTool}
            onSelectTool={() => {
              if (!handTool) playSound('select');
              setHandTool(false);
              dismissStageHint();
            }}
            onHandTool={() => {
              if (!handTool) playSound('toggleOn');
              setHandTool(true);
            }}
          />

          <SelectionToolbar stageRef={viewportRef} coarsePointer={coarsePointer} />

          <StageZoomHud
            zoom={zoom}
            onZoomOut={() => zoomBy(1 / 1.2)}
            onZoomIn={() => zoomBy(1.2)}
            onResetZoom={() => resetZoom()}
            onFit={() => {
              fitStage();
              playSound('snap');
            }}
            onZoomToSelection={() => zoomToSelection()}
          />

          <StagePanHint visible={panHintVisible} />
        </div>
      </ContextMenuTrigger>

      <ContextMenuContent ariaLabel={t('context.menuLabel')} className={STAGE_CONTEXT_MENU_CLASS}>
        <StageContextMenuItems
          selectedLayers={selectedLayers}
          contextLayer={contextLayer}
          contextAllLocked={contextAllLocked}
          contextHidden={contextHidden}
          stageLabel={t('stage.canvasLabel')}
          onEditText={(layer) => startInlineEdit(layer)}
          onDuplicate={duplicateFromMenu}
          onToggleLock={lockFromMenu}
          onToggleHidden={toggleHiddenFromMenu}
          onReorder={reorderFromMenu}
          onDelete={deleteFromMenu}
          onSelectAll={() => {
            useEditorStore.getState().selectAllLayers();
            playSound('select');
          }}
        />
      </ContextMenuContent>
    </ContextMenu>
  );
}
