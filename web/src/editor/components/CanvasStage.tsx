import {
  AlignCenterHorizontal,
  AlignCenterVertical,
  AlignEndHorizontal,
  AlignEndVertical,
  AlignHorizontalDistributeCenter,
  AlignStartHorizontal,
  AlignStartVertical,
  AlignVerticalDistributeCenter,
  ChevronDown,
  ChevronUp,
  Copy,
  FileText,
  Frame,
  Group as GroupIcon,
  Ungroup as UngroupIcon,
  HandPointer,
  Lock,
  Maximize,
  Minus,
  MousePointer,
  Plus,
  Bin as Trash,
  Unlock,
} from '@keyline-icons/react';
import { AnimatePresence, motion } from 'motion/react';
import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type DragEvent as ReactDragEvent,
  type MouseEvent as ReactMouseEvent,
  type PointerEvent as ReactPointerEvent,
} from 'react';
import { renderCard, type CardDoc, type Layer } from '@nocturne/core';
import { useI18n } from '@/i18n/provider';
import { playSound } from '@/lib/sound';
import { cn } from '@/lib/utils';
import { Dock, DockItem } from '@/components/ui/dock';
import { ExpandableChip } from '@/components/ui/expandable';
import { IconButton } from '@/components/ui/icon-button';
import {
  ContextMenu,
  ContextMenuContent,
  ContextMenuItem,
  ContextMenuLabel,
  ContextMenuSeparator,
  ContextMenuTrigger,
} from '@/components/ui/context-menu';
import { showUndoToast } from '../feedback';
import {
  computeMoveSnap,
  hitTestLayers,
  normalizeRect,
  rectIntersects,
  rectOfLayer,
  selectionBounds,
  type Point,
  type Rect,
} from '../geometry';
import { inlineTextProp, inlineTextValue } from '../inline';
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
import { useIsCoarsePointer } from '../hooks/useMediaQuery';
import { SelectionOverlay } from './SelectionOverlay';

const BLOCK_MIME = 'application/x-nocturne-block';
const EMPTY_LAYER_STATE: Record<string, { locked?: boolean; hidden?: boolean }> = {};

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

type PinchSession = {
  pointerIds: [number, number];
  startDist: number;
  startZoom: number;
  startPan: { x: number; y: number };
  world: Point;
};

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

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

function isTypingTarget(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  const tag = target.tagName;
  return tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || target.isContentEditable;
}

function InlineTextEditor({ layer, prop, card }: { layer: Layer; prop: string; card: CardDoc }) {
  const { t } = useI18n();
  const updateLayerProps = useEditorStore((state) => state.updateLayerProps);
  const setEditingLayerId = useEditorStore((state) => state.setEditingLayerId);
  const zoom = useEditorStore((state) => state.zoom);
  const ref = useRef<HTMLTextAreaElement>(null);
  const value = inlineTextValue(layer, prop);

  useEffect(() => {
    const node = ref.current;
    if (!node) return;
    node.focus();
    node.select();
  }, [layer.id, prop]);

  const maxWidth = Math.max(160, card.canvas.width - layer.x - 8);
  const width = Math.min(Math.max(layer.w, 200), maxWidth);
  const height = Math.min(Math.max(layer.h, 44), Math.max(44, card.canvas.height - layer.y - 8));

  return (
    <textarea
      ref={ref}
      data-testid="inline-text-editor"
      data-overlay="true"
      aria-label={t('stage.textEditor', { label: t(`blocks.${layer.type}`) })}
      value={value}
      onChange={(event) => updateLayerProps(layer.id, { [prop]: event.target.value }, `text:${layer.id}:${prop}`)}
      onBlur={() => setEditingLayerId(null)}
      onPointerDown={(event) => event.stopPropagation()}
      onDoubleClick={(event) => event.stopPropagation()}
      onKeyDown={(event) => {
        event.stopPropagation();
        if (event.key === 'Escape') {
          event.preventDefault();
          setEditingLayerId(null);
        }
        if (event.key === 'Enter' && (event.metaKey || event.ctrlKey)) {
          event.preventDefault();
          setEditingLayerId(null);
        }
      }}
      className="absolute z-20 resize-none rounded-lg border-2 border-primary bg-card/95 px-2 py-1 text-foreground shadow-2xl outline-none"
      style={{
        left: layer.x,
        top: layer.y,
        width,
        height,
        transform: layer.rotate ? `rotate(${layer.rotate}deg)` : undefined,
        transformOrigin: 'center',
        fontFamily: 'var(--font-sans-family)',
        fontSize: Math.max(12, 16 / Math.max(0.5, zoom)),
        lineHeight: 1.25,
      }}
    />
  );
}

function SelectionToolbar() {
  const { t } = useI18n();
  const project = useEditorStore(activeProjectOf);
  const card = useEditorStore(activeCardOf);
  const selectedIds = useEditorStore((state) => state.selectedLayerIds);
  const zoom = useEditorStore((state) => state.zoom);
  const pan = useEditorStore((state) => state.pan);
  const viewport = useEditorStore((state) => state.viewport);
  const editingLayerId = useEditorStore((state) => state.editingLayerId);
  const duplicateLayers = useEditorStore((state) => state.duplicateLayers);
  const deleteLayers = useEditorStore((state) => state.deleteLayers);
  const toggleLayersLock = useEditorStore((state) => state.toggleLayersLock);
  const bringForward = useEditorStore((state) => state.bringForward);
  const sendBackward = useEditorStore((state) => state.sendBackward);
  const alignSelection = useEditorStore((state) => state.alignSelection);
  const distributeSelection = useEditorStore((state) => state.distributeSelection);
  const groupLayers = useEditorStore((state) => state.groupLayers);
  const ungroupLayers = useEditorStore((state) => state.ungroupLayers);
  const setEditingLayerId = useEditorStore((state) => state.setEditingLayerId);

  const selected = useMemo(() => layersTopDown(card).filter((layer) => selectedIds.includes(layer.id)), [card, selectedIds]);
  const bounds = useMemo(() => selectionBounds(selected), [selected]);
  const ui = project.layerState[card.name] ?? {};
  const allLocked = selected.length > 0 && selected.every((layer) => ui[layer.id]?.locked === true);

  if (selected.length === 0 || editingLayerId) return null;

  const inlineTarget = selected.length === 1 ? selected[0]! : null;
  const inlineProp = inlineTarget ? inlineTextProp(inlineTarget) : null;
  const centerX = pan.x + (bounds.x + bounds.w / 2) * zoom;
  const rawLeft = clamp(centerX, Math.min(220, viewport.width / 2), Math.max(220, viewport.width - 220));
  const above = pan.y + bounds.y * zoom - 54;
  const below = pan.y + (bounds.y + bounds.h) * zoom + 14;
  const top = above >= 8 ? above : Math.max(8, below);

  const onDuplicate = () => {
    const ids = selected.map((layer) => layer.id);
    const created = duplicateLayers(ids);
    if (created.length > 0) {
      playSound('copy');
      showUndoToast(t('toast.duplicated', { count: created.length }));
    }
  };
  const onDelete = () => {
    const ids = selected.map((layer) => layer.id);
    const count = deleteLayers(ids);
    if (count > 0) {
      playSound('delete');
      showUndoToast(t('toast.deletedLayers', { count }));
    }
  };
  const onToggleLock = () => {
    const locked = toggleLayersLock(selected.map((layer) => layer.id));
    playSound(locked ? 'toggleOn' : 'toggleOff');
  };

  return (
    <AnimatePresence>
      <motion.div
        key="selection-toolbar"
        data-testid="selection-toolbar"
        data-overlay="true"
        initial={{ opacity: 0, y: 8, scale: 0.96, x: '-50%' }}
        animate={{ opacity: 1, y: 0, scale: 1, x: '-50%' }}
        exit={{ opacity: 0, y: 6, scale: 0.96, x: '-50%' }}
        transition={{ type: 'spring', stiffness: 420, damping: 34, mass: 0.6 }}
        onPointerDown={(event) => event.stopPropagation()}
        className="absolute z-30 flex max-w-[calc(100%-16px)] items-center gap-0.5 overflow-x-auto rounded-full border border-border bg-card/95 p-1 shadow-2xl backdrop-blur n-scroll"
        style={{ left: rawLeft, top }}
        role="toolbar"
        aria-label={t('stage.toolbar')}
      >
        {inlineProp && inlineTarget ? (
          <IconButton
            label={t('stage.editText')}
            size="sm"
            onClick={() => {
              setEditingLayerId(inlineTarget.id);
              playSound('open');
            }}
          >
            <FileText className="size-4" aria-hidden="true" />
          </IconButton>
        ) : null}
        <IconButton label={t('stage.duplicate')} size="sm" onClick={onDuplicate}>
          <Copy className="size-4" aria-hidden="true" />
        </IconButton>
        <IconButton
          label={t('stage.group')}
          size="sm"
          onClick={() => {
            const id = groupLayers();
            if (id) playSound('drop');
          }}
        >
          <GroupIcon className="size-4" aria-hidden="true" />
        </IconButton>
        {selected.some((layer) => layer.type === 'group') ? (
          <IconButton
            label={t('stage.ungroup')}
            size="sm"
            onClick={() => {
              const count = ungroupLayers(selected.filter((layer) => layer.type === 'group').map((layer) => layer.id));
              if (count > 0) playSound('drop');
            }}
          >
            <UngroupIcon className="size-4" aria-hidden="true" />
          </IconButton>
        ) : null}
        <IconButton label={allLocked ? t('stage.unlock') : t('stage.lock')} size="sm" active={allLocked} onClick={onToggleLock}>
          {allLocked ? <Unlock className="size-4" aria-hidden="true" /> : <Lock className="size-4" aria-hidden="true" />}
        </IconButton>
        <IconButton
          label={t('stage.forward')}
          size="sm"
          disabled={!inlineTarget}
          onClick={() => {
            if (inlineTarget) {
              bringForward(inlineTarget.id);
              playSound('reorder');
            }
          }}
        >
          <ChevronUp className="size-4" aria-hidden="true" />
        </IconButton>
        <IconButton
          label={t('stage.backward')}
          size="sm"
          disabled={!inlineTarget}
          onClick={() => {
            if (inlineTarget) {
              sendBackward(inlineTarget.id);
              playSound('reorder');
            }
          }}
        >
          <ChevronDown className="size-4" aria-hidden="true" />
        </IconButton>
        {selected.length >= 2 ? (
          <>
            <span className="mx-0.5 h-5 w-px shrink-0 bg-border" aria-hidden="true" />
            <IconButton label={t('stage.alignLeft')} size="sm" onClick={() => alignSelection('left')}>
              <AlignStartVertical className="size-4" aria-hidden="true" />
            </IconButton>
            <IconButton label={t('stage.alignCenterX')} size="sm" onClick={() => alignSelection('centerX')}>
              <AlignCenterVertical className="size-4" aria-hidden="true" />
            </IconButton>
            <IconButton label={t('stage.alignRight')} size="sm" onClick={() => alignSelection('right')}>
              <AlignEndVertical className="size-4" aria-hidden="true" />
            </IconButton>
            <IconButton label={t('stage.alignTop')} size="sm" onClick={() => alignSelection('top')}>
              <AlignStartHorizontal className="size-4" aria-hidden="true" />
            </IconButton>
            <IconButton label={t('stage.alignCenterY')} size="sm" onClick={() => alignSelection('centerY')}>
              <AlignCenterHorizontal className="size-4" aria-hidden="true" />
            </IconButton>
            <IconButton label={t('stage.alignBottom')} size="sm" onClick={() => alignSelection('bottom')}>
              <AlignEndHorizontal className="size-4" aria-hidden="true" />
            </IconButton>
          </>
        ) : null}
        {selected.length >= 3 ? (
          <>
            <IconButton label={t('stage.distributeX')} size="sm" onClick={() => distributeSelection('x')}>
              <AlignHorizontalDistributeCenter className="size-4" aria-hidden="true" />
            </IconButton>
            <IconButton label={t('stage.distributeY')} size="sm" onClick={() => distributeSelection('y')}>
              <AlignVerticalDistributeCenter className="size-4" aria-hidden="true" />
            </IconButton>
          </>
        ) : null}
        <span className="mx-0.5 h-5 w-px shrink-0 bg-border" aria-hidden="true" />
        <IconButton label={t('stage.delete')} size="sm" tone="danger" onClick={onDelete}>
          <Trash className="size-4" aria-hidden="true" />
        </IconButton>
      </motion.div>
    </AnimatePresence>
  );
}

export function CanvasStage() {
  const { t } = useI18n();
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
  const fitStage = useEditorStore((state) => state.fitStage);
  const zoomToSelection = useEditorStore((state) => state.zoomToSelection);
  const coarsePointer = useIsCoarsePointer();

  const [spaceHeld, setSpaceHeld] = useState(false);
  const [marquee, setMarquee] = useState<Rect | null>(null);
  const [dragOver, setDragOver] = useState(false);

  const pointersRef = useRef(new Map<number, { x: number; y: number }>());
  const pinchRef = useRef<PinchSession | null>(null);
  const interactionRef = useRef<Interaction | null>(null);
  const spaceRef = useRef(false);
  const contextPointRef = useRef<Point | null>(null);
  const lastTapRef = useRef<{ id: string; at: number; x: number; y: number } | null>(null);
  const snapAudioRef = useRef(false);
  const fitKeyRef = useRef('');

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
  const visibleTopDown = useMemo(() => [...visibleSorted].reverse(), [visibleSorted]);
  const selectedLayers = useMemo(
    () => card.layers.filter((layer) => selectedIds.includes(layer.id) && !hiddenSet.has(layer.id)),
    [card.layers, selectedIds, hiddenSet],
  );
  const editingLayer = editingLayerId ? card.layers.find((layer) => layer.id === editingLayerId) ?? null : null;
  const editingProp = editingLayer ? inlineTextProp(editingLayer) : null;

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

  const layerAtPoint = useCallback((point: Point): Layer | null => {
    const state = useEditorStore.getState();
    const projectNow = activeProjectOf(state);
    const cardNow = activeCardOf(state);
    const uiNow = projectNow.layerState[cardNow.name] ?? {};
    const byId = new Map(cardNow.layers.map((layer) => [layer.id, layer]));
    const interactive = (layer: Layer): boolean => {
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
  }, []);

  const startInlineEdit = useCallback((layer: Layer) => {
    const prop = inlineTextProp(layer);
    if (!prop) return;
    const state = useEditorStore.getState();
    state.selectLayer(layer.id, 'replace');
    state.setEditingLayerId(layer.id);
    playSound('open');
  }, []);

  const applyStageTime = useCallback(
    (time: number, animations?: Animation[]) => {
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
    },
    [],
  );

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

  // Keep the store viewport size in sync with the real stage element.
  useEffect(() => {
    const element = viewportRef.current;
    if (!element) return;
    const measure = () => {
      const rect = element.getBoundingClientRect();
      const width = element.clientWidth || rect.width || (typeof window !== 'undefined' ? window.innerWidth : 1200);
      const height = element.clientHeight || rect.height || (typeof window !== 'undefined' ? window.innerHeight : 800);
      useEditorStore.getState().setStageViewport(width, height);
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

  // Ctrl/Cmd + wheel zooms around the pointer; needs a non-passive native listener.
  useEffect(() => {
    const element = viewportRef.current;
    if (!element) return;
    const onWheel = (event: WheelEvent) => {
      if (!(event.ctrlKey || event.metaKey)) return;
      event.preventDefault();
      const state = useEditorStore.getState();
      const rect = element.getBoundingClientRect();
      const sx = event.clientX - rect.left;
      const sy = event.clientY - rect.top;
      const worldX = (sx - state.pan.x) / state.zoom;
      const worldY = (sy - state.pan.y) / state.zoom;
      const nextZoom = clamp(state.zoom * Math.exp(-event.deltaY * 0.0015), 0.25, 4);
      state.setViewport(nextZoom, { x: sx - worldX * nextZoom, y: sy - worldY * nextZoom });
    };
    element.addEventListener('wheel', onWheel, { passive: false });
    return () => element.removeEventListener('wheel', onWheel);
  }, []);

  // Hold Space to pan, matching the hand-tool hint in the HUD.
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

  const beginPinch = () => {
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
    pinchRef.current = {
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

    const state = useEditorStore.getState();
    pointersRef.current.set(event.pointerId, { x: event.clientX, y: event.clientY });
    const point = getCanvasPoint(event.clientX, event.clientY);
    contextPointRef.current = point;

    if (pointersRef.current.size === 2) {
      if (interactionRef.current?.kind === 'move' && interactionRef.current.moved) endGesture('Move');
      interactionRef.current = null;
      setMarquee(null);
      state.setGuides([]);
      event.currentTarget.setPointerCapture?.(event.pointerId);
      beginPinch();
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
      event.currentTarget.setPointerCapture?.(event.pointerId);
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
          startInlineEdit(layer);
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
        event.currentTarget.setPointerCapture?.(event.pointerId);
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
    event.currentTarget.setPointerCapture?.(event.pointerId);
  };

  const onPointerMove = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (pointersRef.current.has(event.pointerId)) {
      pointersRef.current.set(event.pointerId, { x: event.clientX, y: event.clientY });
    }

    const pinch = pinchRef.current;
    if (pinch) {
      const p1 = pointersRef.current.get(pinch.pointerIds[0]);
      const p2 = pointersRef.current.get(pinch.pointerIds[1]);
      const element = viewportRef.current;
      if (!p1 || !p2 || !element) return;
      const distance = Math.max(1, Math.hypot(p2.x - p1.x, p2.y - p1.y));
      const mid = { x: (p1.x + p2.x) / 2, y: (p1.y + p2.y) / 2 };
      const rect = element.getBoundingClientRect();
      const nextZoom = clamp(pinch.startZoom * (distance / pinch.startDist), 0.25, 4);
      useEditorStore.getState().setViewport(nextZoom, {
        x: mid.x - rect.left - pinch.world.x * nextZoom,
        y: mid.y - rect.top - pinch.world.y * nextZoom,
      });
      return;
    }

    const interaction = interactionRef.current;
    if (!interaction || interaction.pointerId !== event.pointerId) return;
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
    if (pinchRef.current) {
      if (pointersRef.current.size < 2) {
        pinchRef.current = null;
        interactionRef.current = null;
      }
      return;
    }
    const interaction = interactionRef.current;
    if (!interaction || interaction.pointerId !== event.pointerId) return;
    interactionRef.current = null;
    if (event.currentTarget.hasPointerCapture?.(event.pointerId)) {
      event.currentTarget.releasePointerCapture(event.pointerId);
    }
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
    if (pinchRef.current) {
      pinchRef.current = null;
      interactionRef.current = null;
      return;
    }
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
    const layer = layerAtPoint(getCanvasPoint(event.clientX, event.clientY));
    if (layer) startInlineEdit(layer);
  };

  const onDragOver = (event: ReactDragEvent<HTMLDivElement>) => {
    const types = Array.from(event.dataTransfer.types ?? []);
    if (!types.includes(BLOCK_MIME)) return;
    event.preventDefault();
    event.dataTransfer.dropEffect = 'copy';
    if (!dragOver) setDragOver(true);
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
    pinchRef.current = null;
    pointersRef.current.clear();
    setMarquee(null);
    useEditorStore.getState().setGuides([]);
    const point = contextPointRef.current;
    if (!point) return;
    const layer = layerAtPoint(point);
    const state = useEditorStore.getState();
    if (layer && !state.selectedLayerIds.includes(layer.id)) state.selectLayer(layer.id, 'replace');
  };

  const contextLayer = selectedLayers.length === 1 ? selectedLayers[0]! : null;
  const contextInlineProp = contextLayer ? inlineTextProp(contextLayer) : null;
  const contextAllLocked = selectedLayers.length > 0 && selectedLayers.every((layer) => ui[layer.id]?.locked === true);
  const contextUi = contextLayer ? ui[contextLayer.id] ?? {} : {};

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
  const reorderFromMenu = (action: 'front' | 'forward' | 'backward' | 'back') => {
    if (!contextLayer) return;
    const state = useEditorStore.getState();
    if (action === 'front') state.bringToFront(contextLayer.id);
    else if (action === 'forward') state.bringForward(contextLayer.id);
    else if (action === 'backward') state.sendBackward(contextLayer.id);
    else state.sendToBack(contextLayer.id);
    playSound('reorder');
  };

  const cursorClass = handTool || spaceHeld ? 'cursor-grab active:cursor-grabbing' : 'cursor-default';
  const rectStyle = marquee
    ? {
        left: marquee.x,
        top: marquee.y,
        width: marquee.w,
        height: marquee.h,
      }
    : null;

  return (
    <ContextMenu onOpenChange={onContextOpenChange}>
      <ContextMenuTrigger>
        <div
          ref={viewportRef}
          tabIndex={0}
          role="group"
          aria-label={t('stage.canvasLabel')}
          data-testid="stage-viewport"
          data-snap={snapEnabled}
          className={cn(
            'n-stage-grid relative min-h-0 min-w-0 flex-1 overflow-hidden outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring',
            cursorClass,
          )}
          style={{ touchAction: 'none' }}
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={onPointerUp}
          onPointerCancel={onPointerCancel}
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
              className="relative shadow-[0_24px_80px_-24px_rgba(0,0,0,0.65)]"
              style={{ width: card.canvas.width, height: card.canvas.height }}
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

              {editingLayer && editingProp ? (
                <InlineTextEditor layer={editingLayer} prop={editingProp} card={card} />
              ) : null}
            </div>
          </div>

          {card.layers.length === 0 ? (
            <div className="pointer-events-none absolute inset-0 grid place-items-center p-6">
              <p className="rounded-full border border-border bg-card/80 px-4 py-2 text-xs text-muted-foreground shadow-lg backdrop-blur">
                {t('stage.emptyStage')}
              </p>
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

          {/* Floating tool rail: select and hand tools. */}
          <div data-overlay="true" className="absolute left-3 top-3 z-20" onPointerDown={(event) => event.stopPropagation()}>
            <Dock size={coarsePointer ? 44 : 36} className="bg-card/90 px-1.5 py-1 shadow-xl">
              <DockItem active={!handTool} onClick={() => setHandTool(false)} aria-label={t('stage.selectTool')}>
                <MousePointer className="size-4" aria-hidden="true" />
              </DockItem>
              <DockItem active={handTool} onClick={() => setHandTool(true)} aria-label={t('stage.handTool')}>
                <HandPointer className="size-4" aria-hidden="true" />
              </DockItem>
            </Dock>
          </div>

          <SelectionToolbar />

          {/* Zoom HUD */}
          <div
            data-testid="zoom-hud"
            data-overlay="true"
            className="absolute bottom-3 left-3 z-20 flex items-center gap-0.5 rounded-full border border-border bg-card/90 p-1 shadow-xl backdrop-blur"
            onPointerDown={(event) => event.stopPropagation()}
          >
            <IconButton label={t('stage.zoomOut')} size="sm" onClick={() => zoomBy(1 / 1.2)}>
              <Minus className="size-4" aria-hidden="true" />
            </IconButton>
            <ExpandableChip
              label={`${Math.round(zoom * 100)}%`}
              actionIcon={<Maximize className="size-3.5" aria-hidden="true" />}
              actionLabel={t('stage.zoomFit')}
              onAction={() => {
                fitStage();
                playSound('snap');
              }}
              className="h-8 border-border bg-card/80 text-[11px] pointer-coarse:h-11"
            />
            <IconButton label={t('stage.zoomIn')} size="sm" onClick={() => zoomBy(1.2)}>
              <Plus className="size-4" aria-hidden="true" />
            </IconButton>
            <IconButton label={t('stage.zoomSelection')} size="sm" onClick={() => zoomToSelection()}>
              <Frame className="size-4" aria-hidden="true" />
            </IconButton>
          </div>

          <div className="pointer-events-none absolute bottom-4 right-3 z-10 hidden items-center gap-2 rounded-full border border-border bg-card/80 px-3 py-1.5 text-[11px] text-muted-foreground shadow backdrop-blur md:flex">
            <span>{t('stage.handHint')}</span>
            <span className="text-border">·</span>
            <span>{Math.round(zoom * 100)}%</span>
          </div>
        </div>
      </ContextMenuTrigger>

      <ContextMenuContent ariaLabel={t('context.menuLabel')}>
        {contextLayer ? (
          <ContextMenuLabel>
            {t(`blocks.${contextLayer.type}`)}
            {contextLayer.id !== contextLayer.type ? ` · ${contextLayer.id}` : ''}
          </ContextMenuLabel>
        ) : (
          <ContextMenuLabel>{t('stage.canvasLabel')}</ContextMenuLabel>
        )}
        {selectedLayers.length > 0 ? (
          <>
            {contextLayer && contextInlineProp ? (
              <ContextMenuItem
                onSelect={() => {
                  if (contextLayer) startInlineEdit(contextLayer);
                }}
              >
                {t('context.editText')}
              </ContextMenuItem>
            ) : null}
            <ContextMenuItem onSelect={duplicateFromMenu}>{t('context.duplicate')}</ContextMenuItem>
            <ContextMenuItem onSelect={lockFromMenu}>
              {contextAllLocked ? t('context.unlock') : t('context.lock')}
            </ContextMenuItem>
            {contextLayer && contextUi.hidden ? (
              <ContextMenuItem
                onSelect={() => {
                  const state = useEditorStore.getState();
                  state.toggleLayerHidden(contextLayer.id);
                  playSound('toggleOn');
                }}
              >
                {t('layers.show')}
              </ContextMenuItem>
            ) : contextLayer ? (
              <ContextMenuItem
                onSelect={() => {
                  const state = useEditorStore.getState();
                  state.toggleLayerHidden(contextLayer.id);
                  playSound('toggleOff');
                }}
              >
                {t('layers.hide')}
              </ContextMenuItem>
            ) : null}
            <ContextMenuSeparator />
            <ContextMenuItem disabled={!contextLayer} onSelect={() => reorderFromMenu('front')}>
              {t('context.front')}
            </ContextMenuItem>
            <ContextMenuItem disabled={!contextLayer} onSelect={() => reorderFromMenu('forward')}>
              {t('context.forward')}
            </ContextMenuItem>
            <ContextMenuItem disabled={!contextLayer} onSelect={() => reorderFromMenu('backward')}>
              {t('context.backward')}
            </ContextMenuItem>
            <ContextMenuItem disabled={!contextLayer} onSelect={() => reorderFromMenu('back')}>
              {t('context.back')}
            </ContextMenuItem>
            <ContextMenuSeparator />
            <ContextMenuItem tone="destructive" onSelect={deleteFromMenu}>
              {t('context.delete')}
            </ContextMenuItem>
          </>
        ) : (
          <ContextMenuItem
            onSelect={() => {
              useEditorStore.getState().selectAllLayers();
              playSound('select');
            }}
          >
            {t('context.selectAll')}
          </ContextMenuItem>
        )}
      </ContextMenuContent>
    </ContextMenu>
  );
}
