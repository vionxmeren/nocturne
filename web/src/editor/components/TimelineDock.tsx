import { Bin as TrashIcon, Copy, DiamondPlus, Keyframes } from '@keyline-icons/react';
import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type KeyboardEvent as ReactKeyboardEvent,
  type MouseEvent as ReactMouseEvent,
  type PointerEvent as ReactPointerEvent,
} from 'react';
import { createPortal } from 'react-dom';
import type { CardDoc, Easing, Keyframe, Layer, LayerMotion, MotionPresetName, MotionProperty } from '@nocturne/core';
import { useI18n } from '@/i18n/provider';
import { playSound } from '@/lib/sound';
import { cn } from '@/lib/utils';
import { showToast } from '../feedback';
import {
  EASING_OPTIONS,
  currentTrackValue,
  formatMotionValue,
  formatTime,
  roundTime,
  snapTime,
  timelineDurationOf,
} from '../motion';
import {
  beginGesture,
  cancelGesture,
  endGesture,
  updateGesture,
  useEditorStore,
  activeCardOf,
  activeProjectOf,
  type KeyframeRef,
} from '../store';
import type { IconComponent } from '@/lib/icons';
import { MENU_PANEL_CLASS, MenuSectionLabel } from './toolbar/MenuKit';
import { useBreakpoint, useIsCoarsePointer } from '../hooks/useMediaQuery';
import { TimelineHeader } from '../timeline/TimelineHeader';
import { TimelineKeyEditor, type SelectedKeyInfo } from '../timeline/TimelineKeyEditor';
import { TimelineRuler } from '../timeline/TimelineRuler';
import { TimelineTracks, TimelineTracksHeaderCell } from '../timeline/TimelineTracks';
import {
  TIMELINE_COLLAPSED_HEIGHT,
  TIMELINE_DEFAULT_HEIGHT,
  TIMELINE_MAX_HEIGHT,
  TIMELINE_MIN_HEIGHT,
  allCardKeys,
  clampTimelineTime,
  normalizeRect,
  rectsIntersect,
  refEquals,
  resolveTimelineLayout,
  stepPlayheadBy,
} from '../timeline/timelineLayout';

interface KeyDragSession {
  pointerId: number;
  startX: number;
  laneWidth: number;
  duration: number;
  refs: KeyframeRef[];
  affected: Map<string, { layerId: string; tracks: LayerMotion['tracks'] }>;
  primaryRef: KeyframeRef;
  primaryStartT: number;
  primaryValue: string;
  primaryLabel: string;
  minT: number;
  maxT: number;
  references: number[];
  delta: number;
  moved: boolean;
}

interface ScrubSession {
  pointerId: number;
  duration: number;
}

interface LaneSession {
  pointerId: number;
  layerId: string;
  property: MotionProperty;
  time: number;
  startX: number;
  startY: number;
  moved: boolean;
  shiftKey: boolean;
}

interface DragTip {
  x: number;
  y: number;
  time: number;
  value: string;
  label: string;
}

interface MarqueeState {
  x0: number;
  y0: number;
  x1: number;
  y1: number;
}

type ContextTarget =
  | { kind: 'key'; ref: KeyframeRef }
  | { kind: 'lane'; layerId: string; property: MotionProperty; time: number }
  | { kind: 'track'; layerId: string; property: MotionProperty };

interface ContextMenuState {
  x: number;
  y: number;
  target: ContextTarget;
}

function getKeyInfo(card: CardDoc, ref: KeyframeRef | undefined): SelectedKeyInfo | null {
  if (!ref) return null;
  const layer = card.layers.find((item) => item.id === ref.layerId);
  const track = layer?.motion?.tracks.find((item) => item.property === ref.property);
  const key = track?.keys[ref.index];
  if (!layer || !track || !key) return null;
  return { ref, layer, property: ref.property, key };
}

function commonEaseOf(card: CardDoc, refs: KeyframeRef[]): string {
  if (refs.length === 0) return 'mixed';
  const values = new Set<string>();
  for (const ref of refs) {
    const info = getKeyInfo(card, ref);
    if (!info) continue;
    values.add(info.key.ease ?? 'linear');
  }
  if (values.size === 0) return 'mixed';
  return values.size === 1 ? [...values][0]! : 'mixed';
}

/** Extra room above the default dock height when the resize handle is dragged. */
const TIMELINE_HEIGHT_STEP = 12;

const CONTEXT_ROW =
  'flex h-8 w-full cursor-pointer items-center gap-2.5 rounded-lg px-2 text-left text-xs outline-none transition-colors hover:bg-muted/70 focus-visible:bg-muted/70 focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring pointer-coarse:h-11';

function ContextMenuIcon({ icon: Icon, tone = 'default' }: { icon: IconComponent; tone?: 'default' | 'primary' | 'destructive' }) {
  return (
    <span
      aria-hidden="true"
      className={cn(
        'grid size-5 shrink-0 place-items-center rounded-md border shadow-[inset_0_1px_0_rgba(221,221,245,0.05)]',
        tone === 'default' && 'border-border/70 bg-background/50',
        tone === 'primary' && 'border-primary/35 bg-primary/15',
        tone === 'destructive' && 'border-destructive/35 bg-destructive/10',
      )}
    >
      <Icon
        className={cn(
          'size-3',
          tone === 'default'
            ? 'text-muted-foreground'
            : tone === 'primary'
              ? 'text-[color:var(--nocturne-lilac)]'
              : 'text-destructive',
        )}
      />
    </span>
  );
}

function EasingCurveGlyph() {
  return (
    <svg width="12" height="12" viewBox="0 0 16 16" aria-hidden="true" className="text-muted-foreground">
      <path d="M 1.5 14.5 C 5 14.5, 6 1.5, 14.5 1.5" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
    </svg>
  );
}

export function TimelineDock({ embedded = false }: { embedded?: boolean }) {
  const { t } = useI18n();
  const breakpoint = useBreakpoint();
  const coarse = useIsCoarsePointer();
  const card = useEditorStore(activeCardOf);
  const project = useEditorStore(activeProjectOf);
  const timelineOpen = useEditorStore((state) => state.timelineOpen);
  const setTimelineOpen = useEditorStore((state) => state.setTimelineOpen);
  const replayCard = useEditorStore((state) => state.replayCard);
  const staticPreview = useEditorStore((state) => state.staticPreview);
  const setStaticPreview = useEditorStore((state) => state.setStaticPreview);
  const updateCardSettings = useEditorStore((state) => state.updateCardSettings);
  const playhead = useEditorStore((state) => state.playhead);
  const playing = useEditorStore((state) => state.playing);
  const setPlaying = useEditorStore((state) => state.setPlaying);
  const setPlayhead = useEditorStore((state) => state.setPlayhead);
  const playbackSpeed = useEditorStore((state) => state.playbackSpeed);
  const setPlaybackSpeed = useEditorStore((state) => state.setPlaybackSpeed);
  const timelineZoom = useEditorStore((state) => state.timelineZoom);
  const setTimelineZoom = useEditorStore((state) => state.setTimelineZoom);
  const timelineHeight = useEditorStore((state) => state.timelineHeight);
  const setTimelineHeight = useEditorStore((state) => state.setTimelineHeight);
  const keySelection = useEditorStore((state) => state.keySelection);
  const setKeySelection = useEditorStore((state) => state.setKeySelection);
  const expandedTimelineLayers = useEditorStore((state) => state.expandedTimelineLayers);
  const toggleTimelineLayer = useEditorStore((state) => state.toggleTimelineLayer);
  const selectedLayerIds = useEditorStore((state) => state.selectedLayerIds);
  const selectLayer = useEditorStore((state) => state.selectLayer);
  const applyPresetToSelection = useEditorStore((state) => state.applyPresetToSelection);
  const addKeyframe = useEditorStore((state) => state.addKeyframe);
  const updateKeyframe = useEditorStore((state) => state.updateKeyframe);
  const deleteKeyframes = useEditorStore((state) => state.deleteKeyframes);
  const setKeyframeEase = useEditorStore((state) => state.setKeyframeEase);
  const removeMotionTrack = useEditorStore((state) => state.removeMotionTrack);
  const snapEnabled = useEditorStore((state) => state.snapEnabled);
  const setSnapEnabled = useEditorStore((state) => state.setSnapEnabled);
  const playheadRef = useRef(playhead);
  playheadRef.current = playhead;

  const duration = timelineDurationOf(card);
  const loop = card.timeline?.loop ?? false;
  const open = embedded || timelineOpen;

  const sectionRef = useRef<HTMLElement>(null);
  const scrollRef = useRef<HTMLDivElement>(null);
  const rulerRef = useRef<HTMLDivElement>(null);
  const rowsRef = useRef<HTMLDivElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const [dockWidth, setDockWidth] = useState(0);
  const [fitLaneWidth, setFitLaneWidth] = useState(600);
  const [selectedOnly, setSelectedOnly] = useState(false);
  const [scrubTime, setScrubTime] = useState<number | null>(null);
  const [dragTip, setDragTip] = useState<DragTip | null>(null);
  const [marquee, setMarquee] = useState<MarqueeState | null>(null);
  const [contextMenu, setContextMenu] = useState<ContextMenuState | null>(null);
  const [announcement, setAnnouncement] = useState('');

  const layout = resolveTimelineLayout({
    width: dockWidth,
    breakpoint,
    embedded,
    coarse,
    collapsed: !open,
  });
  const leftColumn = layout.leftColumn;
  const laneWidth = Math.max(40, Math.round(fitLaneWidth * timelineZoom));
  const activeLaneWidth = timelineZoom <= 1 ? Math.max(40, fitLaneWidth) : laneWidth;
  const laneColumn = timelineZoom <= 1 ? 'minmax(0, 1fr)' : `${laneWidth}px`;
  const gridStyle: CSSProperties = {
    gridTemplateColumns: `${leftColumn}px ${laneColumn}`,
  };
  const innerWidth = timelineZoom > 1 ? leftColumn + laneWidth : '100%';

  const dragRef = useRef<KeyDragSession | null>(null);
  const scrubRef = useRef<ScrubSession | null>(null);
  const resizeRef = useRef<{ pointerId: number; startY: number; startHeight: number } | null>(null);
  const laneRef = useRef<LaneSession | null>(null);
  const bubbleTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const layers = card.layers;

  // Measure dock width so the header can switch to its compact layout without
  // ever scrolling horizontally.
  useEffect(() => {
    const element = sectionRef.current;
    if (!element) return;
    const measure = () => {
      const next = Math.round(element.clientWidth || element.getBoundingClientRect().width || 0);
      setDockWidth((current) => (Math.abs(current - next) > 0.5 ? next : current));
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
  }, [open, embedded]);

  // Fit lane width to the visible scroll viewport at zoom 1. Zoom multiplies
  // that base width; horizontal scrolling only exists when zoom > 1.
  useEffect(() => {
    const element = scrollRef.current;
    if (!element || !open || layers.length === 0) return;
    const measure = () => {
      const width = element.clientWidth || Math.max(0, dockWidth - leftColumn);
      const lane = Math.max(80, Math.round(width - leftColumn));
      setFitLaneWidth((current) => (Math.abs(current - lane) > 0.5 ? lane : current));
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
  }, [open, leftColumn, timelineZoom, embedded, layers.length, dockWidth]);

  useEffect(
    () => () => {
      if (bubbleTimerRef.current) clearTimeout(bubbleTimerRef.current);
    },
    [],
  );

  const selectedRef = keySelection.length === 1 ? keySelection[0] : undefined;
  const selectedInfo = useMemo(() => getKeyInfo(card, selectedRef), [card, selectedRef]);
  const commonEase = useMemo(
    () => (keySelection.length > 1 || !selectedInfo ? commonEaseOf(card, keySelection) : 'mixed'),
    [card, keySelection, selectedInfo],
  );
  const expandedSet = useMemo(() => new Set(expandedTimelineLayers), [expandedTimelineLayers]);

  /* ------------------------------------------------------------------ */
  /* Playback, settings and presets                                      */
  /* ------------------------------------------------------------------ */

  const onPreset = useCallback(
    (name: MotionPresetName) => {
      const count = applyPresetToSelection(name);
      if (count === 0) return;
      const state = useEditorStore.getState();
      for (const id of state.selectedLayerIds) {
        if (!state.expandedTimelineLayers.includes(id)) toggleTimelineLayer(id);
      }
      playSound('drop');
      showToast(t('toast.presetApplied', { name: t(`motion.presets.${name}`), count }), 'success');
    },
    [applyPresetToSelection, t, toggleTimelineLayer],
  );

  /* ------------------------------------------------------------------ */
  /* Ruler scrubbing                                                     */
  /* ------------------------------------------------------------------ */

  const updateScrubFromClientX = useCallback((clientX: number) => {
    const session = scrubRef.current;
    const element = rulerRef.current;
    if (!session || !element) return;
    const rect = element.getBoundingClientRect();
    const fraction = Math.min(1, Math.max(0, (clientX - rect.left) / Math.max(1, rect.width)));
    const raw = fraction * session.duration;
    const state = useEditorStore.getState();
    const next = state.snapEnabled ? snapTime(raw, session.duration, [], 0.025) : roundTime(raw);
    state.setPlayhead(next);
    setScrubTime(next);
    setAnnouncement(formatTime(next));
  }, []);

  const onRulerPointerMove = useCallback(
    (event: PointerEvent) => {
      if (!scrubRef.current || event.pointerId !== scrubRef.current.pointerId) return;
      updateScrubFromClientX(event.clientX);
    },
    [updateScrubFromClientX],
  );

  const onRulerPointerUp = useCallback(
    (event: PointerEvent) => {
      if (!scrubRef.current || event.pointerId !== scrubRef.current.pointerId) return;
      scrubRef.current = null;
      window.removeEventListener('pointermove', onRulerPointerMove);
      window.removeEventListener('pointerup', onRulerPointerUp);
      window.removeEventListener('pointercancel', onRulerPointerUp);
      setScrubTime(null);
      playSound('seek');
    },
    [onRulerPointerMove],
  );

  const startScrub = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (event.button !== 0 && event.pointerType === 'mouse') return;
    event.preventDefault();
    setPlaying(false);
    scrubRef.current = { pointerId: event.pointerId, duration };
    updateScrubFromClientX(event.clientX);
    window.addEventListener('pointermove', onRulerPointerMove);
    window.addEventListener('pointerup', onRulerPointerUp);
    window.addEventListener('pointercancel', onRulerPointerUp);
  };

  const announcePlayhead = useCallback((time: number) => {
    if (bubbleTimerRef.current) clearTimeout(bubbleTimerRef.current);
    setScrubTime(time);
    setAnnouncement(formatTime(time));
    bubbleTimerRef.current = setTimeout(() => setScrubTime(null), 650);
  }, []);

  const onRulerKeyDown = (event: ReactKeyboardEvent<HTMLDivElement>) => {
    const state = useEditorStore.getState();
    const current = state.playhead;
    const total = timelineDurationOf(activeCardOf(state));
    const big = event.shiftKey ? 0.25 : 0.05;
    let next: number | null = null;
    if (event.key === 'ArrowLeft') next = stepPlayheadBy(current, total, -big);
    else if (event.key === 'ArrowRight') next = stepPlayheadBy(current, total, big);
    else if (event.key === 'PageUp') next = stepPlayheadBy(current, total, 0.5);
    else if (event.key === 'PageDown') next = stepPlayheadBy(current, total, -0.5);
    else if (event.key === 'Home') next = 0;
    else if (event.key === 'End') next = total;
    else if (event.key === ',') next = stepPlayheadBy(current, total, -big);
    else if (event.key === '.') next = stepPlayheadBy(current, total, big);
    if (next === null) return;
    event.preventDefault();
    event.stopPropagation();
    state.setPlaying(false);
    state.setPlayhead(next);
    announcePlayhead(next);
    playSound('seek');
  };

  /* ------------------------------------------------------------------ */
  /* Keyframe drag, selection and duplicate                              */
  /* ------------------------------------------------------------------ */

  const onKeyDragKeyDown = useCallback((event: KeyboardEvent) => {
    if (event.key !== 'Escape') return;
    event.preventDefault();
    event.stopPropagation();
    const session = dragRef.current;
    if (!session) return;
    dragRef.current = null;
    window.removeEventListener('pointermove', onKeyPointerMove);
    window.removeEventListener('pointerup', onKeyPointerUp);
    window.removeEventListener('pointercancel', onKeyPointerUp);
    window.removeEventListener('keydown', onKeyDragKeyDown, true);
    cancelGesture();
    setDragTip(null);
  }, []);

  const onKeyPointerMove = useCallback((event: PointerEvent) => {
    const session = dragRef.current;
    if (!session || event.pointerId !== session.pointerId) return;
    const deltaX = event.clientX - session.startX;
    if (!session.moved) {
      if (Math.abs(deltaX) < 2) return;
      session.moved = true;
      beginGesture('Move keyframes');
      playSound('dragStart');
    }
    const rawDelta = (deltaX / Math.max(1, session.laneWidth)) * session.duration;
    const rawPrimary = session.primaryStartT + rawDelta;
    const snapping = useEditorStore.getState().snapEnabled && !event.altKey;
    let target = rawPrimary;
    if (snapping) {
      const threshold = Math.max(0.02, (6 / Math.max(1, session.laneWidth)) * session.duration);
      target = snapTime(rawPrimary, session.duration, session.references, threshold);
    }
    const bounded = Math.min(
      session.duration - session.maxT,
      Math.max(-session.minT, target - session.primaryStartT),
    );
    const delta = roundTime(bounded);
    session.delta = delta;
    updateGesture(({ card: draftCard }) => {
      for (const [layerId, snapshot] of session.affected) {
        const targetLayer = draftCard.layers.find((item) => item.id === layerId);
        if (!targetLayer?.motion) continue;
        for (const baseTrack of snapshot.tracks) {
          const targetTrack = targetLayer.motion.tracks.find((item) => item.property === baseTrack.property);
          if (!targetTrack) continue;
          const selectedIndices = new Set(
            session.refs
              .filter((ref) => ref.layerId === layerId && ref.property === baseTrack.property)
              .map((ref) => ref.index),
          );
          const updated = baseTrack.keys.map((key, index) => {
            if (!selectedIndices.has(index)) return { ...key };
            return { ...key, t: roundTime(Math.min(session.duration, Math.max(0, key.t + delta))) };
          });
          updated.sort((a, b) => a.t - b.t);
          targetTrack.keys = updated;
        }
      }
    });
    const nextTime = roundTime(Math.min(session.duration, Math.max(0, session.primaryStartT + delta)));
    setDragTip({
      x: event.clientX,
      y: event.clientY,
      time: nextTime,
      value: session.primaryValue,
      label: session.primaryLabel,
    });
  }, []);

  const onKeyPointerUp = useCallback(
    (event: PointerEvent) => {
      const session = dragRef.current;
      if (!session || event.pointerId !== session.pointerId) return;
      dragRef.current = null;
      window.removeEventListener('pointermove', onKeyPointerMove);
      window.removeEventListener('pointerup', onKeyPointerUp);
      window.removeEventListener('pointercancel', onKeyPointerUp);
      window.removeEventListener('keydown', onKeyDragKeyDown, true);
      setDragTip(null);
      if (!session.moved) return;
      if (event.type === 'pointercancel') {
        cancelGesture();
        return;
      }
      endGesture('Move keyframes');
      const state = useEditorStore.getState();
      const cardNow = activeCardOf(state);
      const finalRefs: KeyframeRef[] = [];
      for (const ref of session.refs) {
        const baseTrack = session.affected.get(ref.layerId)?.tracks.find((item) => item.property === ref.property);
        const baseKey = baseTrack?.keys[ref.index];
        if (!baseKey) continue;
        const newT = roundTime(Math.min(session.duration, Math.max(0, baseKey.t + session.delta)));
        const layer = cardNow.layers.find((item) => item.id === ref.layerId);
        const currentTrack = layer?.motion?.tracks.find((item) => item.property === ref.property);
        if (!currentTrack) continue;
        let index = currentTrack.keys.findIndex((key) => Math.abs(key.t - newT) < 0.0006 && key.v === baseKey.v);
        if (index < 0) index = currentTrack.keys.findIndex((key) => Math.abs(key.t - newT) < 0.0006);
        if (index >= 0) finalRefs.push({ layerId: ref.layerId, property: ref.property, index });
      }
      state.setKeySelection(finalRefs);
      setAnnouncement(formatTime(roundTime(Math.min(session.duration, Math.max(0, session.primaryStartT + session.delta)))));
      playSound('drop');
    },
    [onKeyPointerMove, onKeyDragKeyDown],
  );

  const startKeyDrag = (event: ReactPointerEvent<HTMLButtonElement>, ref: KeyframeRef) => {
    if (event.button !== 0 && event.pointerType === 'mouse') return;
    event.stopPropagation();
    event.preventDefault();
    const state = useEditorStore.getState();
    let nextSelection = state.keySelection;
    if (event.shiftKey) {
      const exists = nextSelection.some((item) => refEquals(item, ref));
      nextSelection = exists ? nextSelection.filter((item) => !refEquals(item, ref)) : [...nextSelection, ref];
    } else if (!nextSelection.some((item) => refEquals(item, ref))) {
      nextSelection = [ref];
    }
    state.setKeySelection(nextSelection);
    state.selectLayer(ref.layerId, 'replace');
    state.setPlaying(false);
    if (nextSelection.length === 0) return;

    const cardNow = activeCardOf(state);
    const affected = new Map<string, { layerId: string; tracks: LayerMotion['tracks'] }>();
    let minT = Number.POSITIVE_INFINITY;
    let maxT = Number.NEGATIVE_INFINITY;
    for (const item of nextSelection) {
      const info = getKeyInfo(cardNow, item);
      if (!info) continue;
      minT = Math.min(minT, info.key.t);
      maxT = Math.max(maxT, info.key.t);
    }
    if (!Number.isFinite(minT) || !Number.isFinite(maxT)) return;
    for (const item of nextSelection) {
      const layer = cardNow.layers.find((candidate) => candidate.id === item.layerId);
      if (!layer?.motion) continue;
      if (!affected.has(layer.id)) affected.set(layer.id, { layerId: layer.id, tracks: layer.motion.tracks.map((track) => ({ ...track, keys: track.keys.map((key) => ({ ...key })) })) });
    }
    // Snap references: every other key in the card plus the playhead.
    const references: number[] = [state.playhead];
    for (const layer of cardNow.layers) {
      for (const track of layer.motion?.tracks ?? []) {
        track.keys.forEach((key, index) => {
          const selected = nextSelection.some((selectedRefItem) =>
            refEquals(selectedRefItem, { layerId: layer.id, property: track.property, index }),
          );
          if (!selected) references.push(key.t);
        });
      }
    }
    const primaryLayer = cardNow.layers.find((layer) => layer.id === ref.layerId);
    const primaryTrack = primaryLayer?.motion?.tracks.find((track) => track.property === ref.property);
    const primaryKey = primaryTrack?.keys[ref.index];
    if (!primaryKey || affected.size === 0) return;
    dragRef.current = {
      pointerId: event.pointerId,
      startX: event.clientX,
      laneWidth: activeLaneWidth,
      duration,
      refs: nextSelection,
      affected,
      primaryRef: ref,
      primaryStartT: primaryKey.t,
      primaryValue: formatMotionValue(primaryKey.v),
      primaryLabel: t(`motion.props.${ref.property}`),
      minT,
      maxT,
      references,
      delta: 0,
      moved: false,
    };
    window.addEventListener('pointermove', onKeyPointerMove);
    window.addEventListener('pointerup', onKeyPointerUp);
    window.addEventListener('pointercancel', onKeyPointerUp);
    window.addEventListener('keydown', onKeyDragKeyDown, true);
  };

  const onKeyClick = (event: ReactMouseEvent<HTMLButtonElement>, ref: KeyframeRef) => {
    event.stopPropagation();
    if (event.detail !== 0) return;
    selectLayer(ref.layerId, 'replace');
    setKeySelection([ref]);
    setPlaying(false);
    playSound('select');
  };

  const deleteSelectedKeys = (refs: KeyframeRef[] = keySelection) => {
    const count = deleteKeyframes(refs);
    if (count > 0) {
      setAnnouncement(t('timeline.keysSelected', { count }));
    }
    return count;
  };

  const duplicateKeys = useCallback(
    (refs: KeyframeRef[]) => {
      const state = useEditorStore.getState();
      const cardNow = activeCardOf(state);
      const total = timelineDurationOf(cardNow);
      const copies: Array<{ layerId: string; property: MotionProperty; t: number; v: Keyframe['v']; ease: Keyframe['ease'] }> = [];
      for (const ref of refs) {
        const info = getKeyInfo(cardNow, ref);
        if (!info) continue;
        const nextTime = roundTime(Math.min(total, info.key.t + 0.1));
        if (Math.abs(nextTime - info.key.t) < 0.001) continue;
        copies.push({ layerId: ref.layerId, property: ref.property, t: nextTime, v: info.key.v, ease: info.key.ease });
      }
      const created: KeyframeRef[] = [];
      for (const copy of copies) {
        const newRef = state.addKeyframe(copy.layerId, copy.property, copy.t, copy.v, copy.ease ?? null);
        if (newRef) created.push(newRef);
      }
      if (created.length > 0) {
        useEditorStore.getState().setKeySelection(created);
        playSound('copy');
        setAnnouncement(t('timeline.keysSelected', { count: created.length }));
      }
    },
    [t],
  );

  const nudgeSelectedKeys = useCallback((delta: number) => {
    const state = useEditorStore.getState();
    if (state.keySelection.length === 0) return;
    const cardNow = activeCardOf(state);
    const total = timelineDurationOf(cardNow);
    const ordered = [...state.keySelection].sort((a, b) => {
      if (a.layerId === b.layerId && a.property === b.property) return b.index - a.index;
      return 0;
    });
    const nextRefs: KeyframeRef[] = [];
    let moved = 0;
    for (const ref of ordered) {
      const info = getKeyInfo(cardNow, ref);
      if (!info) continue;
      const nextTime = clampTimelineTime(info.key.t + delta, total);
      if (Math.abs(nextTime - info.key.t) < 1e-6) {
        nextRefs.push(ref);
        continue;
      }
      const nextRef = state.updateKeyframe(ref, { time: nextTime });
      if (nextRef) nextRefs.push(nextRef);
      moved += 1;
    }
    if (moved > 0) {
      state.setKeySelection(nextRefs);
      playSound('dragStart');
    }
  }, []);

  /* ------------------------------------------------------------------ */
  /* Lane click and marquee selection                                    */
  /* ------------------------------------------------------------------ */

  const onLanePointerMove = useCallback((event: PointerEvent) => {
    const session = laneRef.current;
    if (!session || event.pointerId !== session.pointerId) return;
    const dx = event.clientX - session.startX;
    const dy = event.clientY - session.startY;
    if (!session.moved && Math.hypot(dx, dy) < 5) return;
    session.moved = true;
    setMarquee({ x0: session.startX, y0: session.startY, x1: event.clientX, y1: event.clientY });
  }, []);

  const onLanePointerUp = useCallback(
    (event: PointerEvent) => {
      const session = laneRef.current;
      if (!session || event.pointerId !== session.pointerId) return;
      laneRef.current = null;
      window.removeEventListener('pointermove', onLanePointerMove);
      window.removeEventListener('pointerup', onLanePointerUp);
      window.removeEventListener('pointercancel', onLanePointerUp);
      setMarquee(null);
      const state = useEditorStore.getState();
      if (event.type === 'pointercancel') return;

      if (session.moved) {
        const box = normalizeRect(session.startX, session.startY, event.clientX, event.clientY);
        const hits: KeyframeRef[] = [];
        const roots = rowsRef.current;
        if (roots) {
          roots.querySelectorAll<HTMLElement>('[data-key-layer][data-key-property][data-key-index]').forEach((node) => {
            const rect = node.getBoundingClientRect();
            if (!rectsIntersect(box, rect)) return;
            const layerId = node.getAttribute('data-key-layer');
            const property = node.getAttribute('data-key-property') as MotionProperty | null;
            const index = Number(node.getAttribute('data-key-index'));
            if (!layerId || !property || !Number.isInteger(index)) return;
            hits.push({ layerId, property, index });
          });
        }
        const next = session.shiftKey
          ? [...state.keySelection, ...hits.filter((hit) => !state.keySelection.some((existing) => refEquals(existing, hit)))]
          : hits;
        state.setKeySelection(next);
        state.setPlaying(false);
        playSound('select');
        setAnnouncement(t('timeline.keysSelected', { count: next.length }));
        return;
      }

      // Plain click: select an existing key near the click or add a new one.
      const cardNow = activeCardOf(state);
      const layer = cardNow.layers.find((item) => item.id === session.layerId);
      if (!layer) return;
      state.setPlaying(false);
      state.selectLayer(session.layerId, 'replace');
      const track = layer.motion?.tracks.find((item) => item.property === session.property);
      const existingIndex = track?.keys.findIndex((key) => Math.abs(key.t - session.time) < 0.06) ?? -1;
      if (existingIndex >= 0 && track) {
        state.setKeySelection([{ layerId: session.layerId, property: session.property, index: existingIndex }]);
        state.setPlayhead(track.keys[existingIndex]!.t);
        playSound('select');
        return;
      }
      const created = state.addKeyframe(
        session.layerId,
        session.property,
        session.time,
        currentTrackValue(layer, session.property, session.time),
      );
      if (created) {
        state.setPlayhead(session.time);
        playSound('tick');
      }
    },
    [onLanePointerMove, t],
  );

  const onLanePointerDown = (event: ReactPointerEvent<HTMLDivElement>, layer: Layer, property: MotionProperty) => {
    if ((event.target as HTMLElement).closest('button')) return;
    if (event.button !== 0 && event.pointerType === 'mouse') return;
    event.stopPropagation();
    event.preventDefault();
    const rect = event.currentTarget.getBoundingClientRect();
    const fraction = Math.min(1, Math.max(0, (event.clientX - rect.left) / Math.max(1, rect.width)));
    const rawTime = fraction * duration;
    const state = useEditorStore.getState();
    const snapping = state.snapEnabled && !event.altKey;
    const time = snapping
      ? snapTime(rawTime, duration, [state.playhead], 0.05)
      : clampTimelineTime(rawTime, duration);
    laneRef.current = {
      pointerId: event.pointerId,
      layerId: layer.id,
      property,
      time,
      startX: event.clientX,
      startY: event.clientY,
      moved: false,
      shiftKey: event.shiftKey,
    };
    window.addEventListener('pointermove', onLanePointerMove);
    window.addEventListener('pointerup', onLanePointerUp);
    window.addEventListener('pointercancel', onLanePointerUp);
  };

  const selectOrAddKeyAtPlayhead = (layer: Layer, property: MotionProperty) => {
    const state = useEditorStore.getState();
    const cardNow = activeCardOf(state);
    const current = cardNow.layers.find((item) => item.id === layer.id) ?? layer;
    const currentPlayhead = state.playhead;
    const track = current.motion?.tracks.find((item) => item.property === property);
    const existingIndex = track?.keys.findIndex((key) => Math.abs(key.t - currentPlayhead) < 0.03) ?? -1;
    state.setPlaying(false);
    state.selectLayer(layer.id, 'replace');
    if (existingIndex >= 0 && track) {
      state.setKeySelection([{ layerId: layer.id, property, index: existingIndex }]);
      playSound('select');
      return;
    }
    const created = state.addKeyframe(
      layer.id,
      property,
      currentPlayhead,
      currentTrackValue(current, property, currentPlayhead),
    );
    if (created) playSound('tick');
  };

  /* ------------------------------------------------------------------ */
  /* Context menu                                                        */
  /* ------------------------------------------------------------------ */

  const openContextMenu = useCallback((state: ContextMenuState) => {
    setContextMenu(state);
  }, []);

  const onKeyContextMenu = (event: ReactMouseEvent, ref: KeyframeRef) => {
    event.preventDefault();
    event.stopPropagation();
    const state = useEditorStore.getState();
    if (!state.keySelection.some((item) => refEquals(item, ref))) {
      state.setKeySelection([ref]);
      state.selectLayer(ref.layerId, 'replace');
      state.setPlaying(false);
    }
    openContextMenu({ x: event.clientX, y: event.clientY, target: { kind: 'key', ref } });
  };

  const onLaneContextMenu = (event: ReactMouseEvent, layer: Layer, property: MotionProperty) => {
    event.preventDefault();
    event.stopPropagation();
    const rect = event.currentTarget.getBoundingClientRect();
    const fraction = Math.min(1, Math.max(0, (event.clientX - rect.left) / Math.max(1, rect.width)));
    const raw = fraction * duration;
    const state = useEditorStore.getState();
    const time = state.snapEnabled ? snapTime(raw, duration, [state.playhead], 0.05) : clampTimelineTime(raw, duration);
    state.selectLayer(layer.id, 'replace');
    openContextMenu({ x: event.clientX, y: event.clientY, target: { kind: 'lane', layerId: layer.id, property, time } });
  };

  const onTrackContextMenu = (event: ReactMouseEvent, layer: Layer, property: MotionProperty) => {
    event.preventDefault();
    event.stopPropagation();
    openContextMenu({ x: event.clientX, y: event.clientY, target: { kind: 'track', layerId: layer.id, property } });
  };

  const onKeyKeyDown = (event: ReactKeyboardEvent<HTMLButtonElement>, ref: KeyframeRef) => {
    if (event.key === 'ContextMenu' || (event.shiftKey && event.key === 'F10')) {
      event.preventDefault();
      event.stopPropagation();
      const rect = event.currentTarget.getBoundingClientRect();
      const state = useEditorStore.getState();
      if (!state.keySelection.some((item) => refEquals(item, ref))) {
        state.setKeySelection([ref]);
        state.selectLayer(ref.layerId, 'replace');
      }
      openContextMenu({ x: rect.left + 12, y: rect.bottom, target: { kind: 'key', ref } });
    }
  };

  useEffect(() => {
    if (!contextMenu) return;
    const menu = menuRef.current;
    const first = menu?.querySelector<HTMLButtonElement>('button[role="menuitem"]');
    first?.focus({ preventScroll: true });
    const onPointerDown = (event: PointerEvent) => {
      const target = event.target as Node | null;
      if (target && menuRef.current?.contains(target)) return;
      setContextMenu(null);
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return;
      event.preventDefault();
      event.stopPropagation();
      setContextMenu(null);
    };
    document.addEventListener('pointerdown', onPointerDown, true);
    document.addEventListener('keydown', onKeyDown, true);
    window.addEventListener('resize', onPointerDown as unknown as EventListener);
    window.addEventListener('blur', onPointerDown as unknown as EventListener);
    return () => {
      document.removeEventListener('pointerdown', onPointerDown, true);
      document.removeEventListener('keydown', onKeyDown, true);
      window.removeEventListener('resize', onPointerDown as unknown as EventListener);
      window.removeEventListener('blur', onPointerDown as unknown as EventListener);
    };
  }, [contextMenu]);

  // Keep the measured menu inside the viewport once its real height is known,
  // including coarse tiers where the easing list grows to 44 px rows.
  useEffect(() => {
    if (!contextMenu) return;
    const menu = menuRef.current;
    if (!menu) return;
    const rect = menu.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    const margin = 8;
    const viewportWidth = window.innerWidth;
    const viewportHeight = window.innerHeight;
    let nextX = contextMenu.x;
    let nextY = contextMenu.y;
    if (rect.right > viewportWidth - margin) nextX = Math.max(margin, viewportWidth - rect.width - margin);
    if (rect.left < margin) nextX = margin;
    if (rect.bottom > viewportHeight - margin) nextY = Math.max(margin, viewportHeight - rect.height - margin);
    if (rect.top < margin) nextY = margin;
    if (nextX !== contextMenu.x || nextY !== contextMenu.y) {
      setContextMenu((current) => (current ? { ...current, x: nextX, y: nextY } : current));
    }
  }, [contextMenu]);

  const menuTargets = useMemo(() => {
    if (!contextMenu) return null;
    const target = contextMenu.target;
    if (target.kind === 'key') {
      const selected = keySelection.length > 0 && keySelection.some((item) => refEquals(item, target.ref))
        ? keySelection
        : [target.ref];
      return { keys: selected, layerId: target.ref.layerId, property: target.ref.property, laneTime: null as number | null };
    }
    return {
      keys: [] as KeyframeRef[],
      layerId: target.layerId,
      property: target.property,
      laneTime: target.kind === 'lane' ? target.time : null,
    };
  }, [contextMenu, keySelection]);

  const closeContextMenu = () => setContextMenu(null);
  const hasTrackForMenu = (() => {
    if (!menuTargets) return false;
    const layer = card.layers.find((item) => item.id === menuTargets.layerId);
    return Boolean(layer?.motion?.tracks.some((track) => track.property === menuTargets.property));
  })();

  /* ------------------------------------------------------------------ */
  /* Resize                                                              */
  /* ------------------------------------------------------------------ */

  const onResizeMove = useCallback((event: PointerEvent) => {
    const session = resizeRef.current;
    if (!session || event.pointerId !== session.pointerId) return;
    useEditorStore.getState().setTimelineHeight(session.startHeight + (session.startY - event.clientY));
  }, []);

  const onResizeUp = useCallback(
    (event: PointerEvent) => {
      const session = resizeRef.current;
      if (!session || event.pointerId !== session.pointerId) return;
      resizeRef.current = null;
      window.removeEventListener('pointermove', onResizeMove);
      window.removeEventListener('pointerup', onResizeUp);
      window.removeEventListener('pointercancel', onResizeUp);
    },
    [onResizeMove],
  );

  const startResize = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (event.button !== 0 && event.pointerType === 'mouse') return;
    event.preventDefault();
    resizeRef.current = { pointerId: event.pointerId, startY: event.clientY, startHeight: timelineHeight };
    window.addEventListener('pointermove', onResizeMove);
    window.addEventListener('pointerup', onResizeUp);
    window.addEventListener('pointercancel', onResizeUp);
  };

  const onResizeKeyDown = (event: ReactKeyboardEvent<HTMLDivElement>) => {
    let next: number | null = null;
    if (event.key === 'ArrowUp') next = timelineHeight + TIMELINE_HEIGHT_STEP;
    else if (event.key === 'ArrowDown') next = timelineHeight - TIMELINE_HEIGHT_STEP;
    else if (event.key === 'Home') next = TIMELINE_MIN_HEIGHT;
    else if (event.key === 'End') next = TIMELINE_MAX_HEIGHT;
    if (next === null) return;
    event.preventDefault();
    event.stopPropagation();
    setTimelineHeight(next);
  };

  // Remove window listeners if the dock unmounts mid gesture.
  useEffect(
    () => () => {
      window.removeEventListener('pointermove', onRulerPointerMove);
      window.removeEventListener('pointerup', onRulerPointerUp);
      window.removeEventListener('pointercancel', onRulerPointerUp);
      window.removeEventListener('pointermove', onKeyPointerMove);
      window.removeEventListener('pointerup', onKeyPointerUp);
      window.removeEventListener('pointercancel', onKeyPointerUp);
      window.removeEventListener('keydown', onKeyDragKeyDown, true);
      window.removeEventListener('pointermove', onLanePointerMove);
      window.removeEventListener('pointerup', onLanePointerUp);
      window.removeEventListener('pointercancel', onLanePointerUp);
      window.removeEventListener('pointermove', onResizeMove);
      window.removeEventListener('pointerup', onResizeUp);
      window.removeEventListener('pointercancel', onResizeUp);
      if (dragRef.current) cancelGesture();
    },
    [
      onRulerPointerMove,
      onRulerPointerUp,
      onKeyPointerMove,
      onKeyPointerUp,
      onKeyDragKeyDown,
      onLanePointerMove,
      onLanePointerUp,
      onResizeMove,
      onResizeUp,
    ],
  );

  // Auto-follow the playhead horizontally when zoomed in and playing.
  useEffect(() => {
    if (!playing || timelineZoom <= 1) return;
    const element = scrollRef.current;
    if (!element) return;
    const playX = leftColumn + (duration > 0 ? (playhead / duration) * laneWidth : 0);
    const leftBound = element.scrollLeft + leftColumn + 16;
    const rightBound = element.scrollLeft + element.clientWidth - 28;
    if (playX < leftBound) {
      element.scrollLeft = Math.max(0, playX - leftColumn - 16);
    } else if (playX > rightBound) {
      element.scrollLeft = Math.max(0, playX - element.clientWidth + 28);
    }
  }, [playhead, playing, timelineZoom, laneWidth, leftColumn, duration]);

  /* ------------------------------------------------------------------ */
  /* Keyboard handling scoped to the timeline                            */
  /* ------------------------------------------------------------------ */

  const onSectionKeyDown = (event: ReactKeyboardEvent<HTMLElement>) => {
    const target = event.target as HTMLElement;
    const tag = target.tagName;
    if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || target.isContentEditable) return;
    const mod = event.metaKey || event.ctrlKey;
    if (mod && !event.altKey && event.key.toLowerCase() === 'a') {
      event.preventDefault();
      event.stopPropagation();
      const visibleLayers = selectedOnly
        ? new Set(selectedLayerIds)
        : new Set(layers.map((layer) => layer.id));
      const refs = allCardKeys(card)
        .map((item) => item.ref)
        .filter((ref) => visibleLayers.has(ref.layerId));
      setKeySelection(refs);
      setPlaying(false);
      playSound('select');
      setAnnouncement(t('timeline.keysSelected', { count: refs.length }));
      return;
    }
    if (keySelection.length > 0 && (event.key === 'ArrowLeft' || event.key === 'ArrowRight') && !mod && !event.altKey) {
      event.preventDefault();
      event.stopPropagation();
      const step = event.shiftKey ? 0.25 : 0.05;
      nudgeSelectedKeys(event.key === 'ArrowRight' ? step : -step);
    }
  };

  /* ------------------------------------------------------------------ */
  /* Collapse / expand all                                               */
  /* ------------------------------------------------------------------ */

  const allExpanded = layers.length > 0 && layers.every((layer) => expandedSet.has(layer.id));
  const collapseAll = () => {
    // Toggle off every currently expanded layer.
    for (const id of expandedTimelineLayers) toggleTimelineLayer(id);
  };
  const expandAll = () => {
    for (const layer of layers) {
      if (!expandedSet.has(layer.id)) toggleTimelineLayer(layer.id);
    }
  };

  /* ------------------------------------------------------------------ */
  /* Render                                                              */
  /* ------------------------------------------------------------------ */

  const playheadPercent = duration > 0 ? Math.min(1, Math.max(0, playhead / duration)) : 0;
  const playheadLeft = leftColumn + playheadPercent * activeLaneWidth;
  const collapsedHeight = coarse ? 48 : TIMELINE_COLLAPSED_HEIGHT;
  const easingSummary = EASING_OPTIONS;

  return (
    <section
      ref={sectionRef}
      className={cn('relative flex min-h-0 flex-col bg-background', embedded ? 'h-full' : 'shrink-0 border-t border-border')}
      data-testid="timeline-dock"
      data-tier={layout.tier}
      data-open={open ? 'true' : 'false'}
      aria-label={t('timeline.title')}
      style={embedded ? undefined : { height: open ? `${timelineHeight}px` : `${collapsedHeight}px` }}
      onKeyDown={onSectionKeyDown}
    >
      {!embedded && open ? (
        <div
          role="separator"
          aria-orientation="horizontal"
          aria-label={t('timeline.resize')}
          aria-valuenow={timelineHeight}
          aria-valuemin={TIMELINE_MIN_HEIGHT}
          aria-valuemax={TIMELINE_MAX_HEIGHT}
          aria-valuetext={`${timelineHeight}px`}
          tabIndex={0}
          data-testid="timeline-resize-handle"
          onPointerDown={startResize}
          onDoubleClick={() => setTimelineHeight(TIMELINE_DEFAULT_HEIGHT)}
          onKeyDown={onResizeKeyDown}
          className="group/handle absolute inset-x-0 top-0 z-30 h-1.5 cursor-ns-resize touch-none rounded-t outline-none hover:bg-primary/30 focus-visible:bg-primary/50 focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring"
        >
          <span
            aria-hidden="true"
            className="pointer-events-none absolute left-1/2 top-1/2 h-1 w-9 -translate-x-1/2 -translate-y-1/2 rounded-full bg-border transition-colors group-hover/handle:bg-primary/70 group-focus-visible/handle:bg-primary/80"
          />
        </div>
      ) : null}

      <TimelineHeader
        tier={layout.tier}
        embedded={embedded}
        open={open}
        collapsed={!open}
        duration={duration}
        playhead={playhead}
        playing={playing}
        loop={loop}
        staticPreview={staticPreview}
        snapEnabled={snapEnabled}
        playbackSpeed={playbackSpeed}
        timelineZoom={timelineZoom}
        selectedLayerCount={selectedLayerIds.length}
        onTogglePlay={() => setPlaying(!playing)}
        onStop={() => {
          setPlaying(false);
          setPlayhead(0);
        }}
        onReplay={replayCard}
        onLoopChange={(checked) => updateCardSettings({ timeline: { loop: checked } })}
        onToggleCollapse={() => setTimelineOpen(!timelineOpen)}
        onDurationCommit={(value) => updateCardSettings({ timeline: { duration: value } }, 'timeline-duration')}
        onPlaybackSpeed={setPlaybackSpeed}
        onStaticPreview={setStaticPreview}
        onSnapEnabled={setSnapEnabled}
        onTimelineZoom={setTimelineZoom}
        onPreset={onPreset}
      />

      {open && keySelection.length > 0 ? (
        <TimelineKeyEditor
          keySelection={keySelection}
          selectedInfo={selectedInfo}
          commonEase={commonEase}
          duration={duration}
          compact={layout.compact}
          onDelete={() => deleteSelectedKeys(keySelection)}
          onDuplicate={() => duplicateKeys(keySelection)}
        />
      ) : null}

      {open ? (
        layers.length === 0 ? (
          <div
            className="flex min-h-0 flex-1 flex-col items-center justify-center gap-2 p-4 text-center"
            data-testid="timeline-empty"
          >
            <span
              aria-hidden="true"
              className="grid size-9 shrink-0 place-items-center rounded-xl border border-primary/30 bg-primary/10 text-[color:var(--nocturne-lilac)] shadow-[inset_0_1px_0_rgba(221,221,245,0.08)]"
            >
              <Keyframes className="size-4" />
            </span>
            <p className="text-xs font-medium text-foreground">{t('timeline.empty')}</p>
            <p className="max-w-md text-[11px] leading-relaxed text-muted-foreground">{t('timeline.hint')}</p>
          </div>
        ) : (
          <div
            ref={scrollRef}
            className="n-scroll relative min-h-0 flex-1 overflow-auto"
            data-testid="timeline-scroll"
          >
            <div className="relative" style={{ width: innerWidth }}>
              <div
                className="sticky top-0 z-30 grid h-8 border-b border-border bg-background/95 backdrop-blur pointer-coarse:h-11"
                style={gridStyle}
                data-testid="timeline-header-row"
              >
                <TimelineTracksHeaderCell
                  layout={layout}
                  selectedOnly={selectedOnly}
                  allExpanded={allExpanded}
                  count={layers.length}
                  onToggleSelectedOnly={() => setSelectedOnly((value) => !value)}
                  onCollapseAll={collapseAll}
                  onExpandAll={expandAll}
                />
                <TimelineRuler
                  ref={rulerRef}
                  duration={duration}
                  laneWidth={activeLaneWidth}
                  playhead={playhead}
                  scrubTime={scrubTime}
                  onPointerDown={startScrub}
                  onKeyDown={onRulerKeyDown}
                />
              </div>

              <div ref={rowsRef} className="relative" data-testid="timeline-rows">
                <TimelineTracks
                  card={card}
                  project={project}
                  layout={layout}
                  coarse={coarse}
                  gridStyle={gridStyle}
                  duration={duration}
                  playhead={playhead}
                  selectedLayerIds={selectedLayerIds}
                  expandedTimelineLayers={expandedTimelineLayers}
                  keySelection={keySelection}
                  selectedOnly={selectedOnly}
                  onSelectLayer={(layerId) => {
                    selectLayer(layerId, 'replace');
                    playSound('select');
                  }}
                  onToggleExpand={(layerId) => toggleTimelineLayer(layerId)}
                  onSummaryClick={(layerId, expanded) => {
                    selectLayer(layerId, 'replace');
                    if (!expanded) toggleTimelineLayer(layerId);
                    playSound('select');
                  }}
                  onAddKeyAtPlayhead={selectOrAddKeyAtPlayhead}
                  onRemoveTrack={(layerId, property) => {
                    removeMotionTrack(layerId, property);
                    playSound('delete');
                  }}
                  onAddProperty={(layerId, property) => {
                    const current = activeCardOf(useEditorStore.getState());
                    const layer = current.layers.find((item) => item.id === layerId);
                    if (!layer) return;
                    const currentPlayhead = useEditorStore.getState().playhead;
                    addKeyframe(
                      layerId,
                      property,
                      currentPlayhead,
                      currentTrackValue(layer, property, currentPlayhead),
                    );
                  }}
                  onKeyPointerDown={startKeyDrag}
                  onKeyClick={onKeyClick}
                  onKeyContextMenu={onKeyContextMenu}
                  onKeyKeyDown={onKeyKeyDown}
                  onLanePointerDown={onLanePointerDown}
                  onLaneContextMenu={onLaneContextMenu}
                  onTrackContextMenu={onTrackContextMenu}
                />

                <div
                  aria-hidden="true"
                  data-testid="timeline-playhead"
                  data-playing={playing ? 'true' : 'false'}
                  className={cn(
                    'pointer-events-none absolute bottom-0 top-0 z-10 w-px bg-primary shadow-[0_0_10px_color-mix(in_srgb,var(--primary)_55%,transparent)]',
                    playing && 'shadow-[0_0_14px_color-mix(in_srgb,var(--primary)_75%,transparent)]',
                  )}
                  style={{ left: playheadLeft }}
                />

                {marquee ? (
                  (() => {
                    const box = normalizeRect(marquee.x0, marquee.y0, marquee.x1, marquee.y1);
                    return (
                      <div
                        aria-hidden="true"
                        data-testid="timeline-marquee"
                        className="pointer-events-none fixed z-[60] rounded-lg border border-primary/80 bg-primary/10 shadow-[0_0_0_1px_color-mix(in_srgb,var(--primary)_22%,transparent),0_14px_32px_-14px_rgba(0,0,0,0.75)]"
                        style={{
                          left: box.left,
                          top: box.top,
                          width: box.right - box.left,
                          height: box.bottom - box.top,
                        }}
                      />
                    );
                  })()
                ) : null}
              </div>
            </div>
          </div>
        )
      ) : null}

      {dragTip ? (
        <div
          data-testid="timeline-drag-tooltip"
          role="presentation"
          className="n-mono pointer-events-none fixed z-[95] inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg border border-primary/50 bg-card px-2 py-1.5 text-[10px] font-medium leading-none text-foreground shadow-[0_12px_28px_-10px_rgba(0,0,0,0.85),inset_0_1px_0_rgba(221,221,245,0.08)]"
          style={{
            left: Math.max(8, Math.min(dragTip.x + 14, (typeof window !== 'undefined' ? window.innerWidth : 1024) - 150)),
            top: Math.max(8, dragTip.y - 38),
          }}
        >
          <span aria-hidden="true" className="block size-1.5 shrink-0 rounded-full bg-primary" />
          <span className="text-muted-foreground">{dragTip.label}</span> {formatTime(dragTip.time)} · {dragTip.value}
        </div>
      ) : null}

      <span role="status" aria-live="polite" data-testid="timeline-live" className="sr-only">
        {announcement}
      </span>

      {contextMenu && menuTargets
        ? createPortal(
            <div
              ref={menuRef}
              role="menu"
              aria-label={t('timeline.keyMenu')}
              data-testid="timeline-context-menu"
              style={{
                position: 'fixed',
                left: Math.max(8, Math.min(contextMenu.x, (typeof window !== 'undefined' ? window.innerWidth : 1024) - 232)),
                top: Math.max(
                  8,
                  Math.min(
                    contextMenu.y,
                    (typeof window !== 'undefined' ? window.innerHeight : 720) - (coarse ? 548 : 404),
                  ),
                ),
              }}
              className={cn(MENU_PANEL_CLASS, 'fixed z-[95] flex w-56 flex-col gap-0.5 text-xs')}
              onContextMenu={(event) => event.preventDefault()}
            >
              {menuTargets.laneTime !== null ? (
                <button
                  type="button"
                  role="menuitem"
                  data-testid="timeline-menu-add-key"
                  onClick={() => {
                    const state = useEditorStore.getState();
                    const cardNow = activeCardOf(state);
                    const layer = cardNow.layers.find((item) => item.id === menuTargets.layerId);
                    if (layer) {
                      const time = menuTargets.laneTime!;
                      state.setPlaying(false);
                      state.selectLayer(layer.id, 'replace');
                      const created = state.addKeyframe(
                        layer.id,
                        menuTargets.property,
                        time,
                        currentTrackValue(layer, menuTargets.property, time),
                      );
                      if (created) {
                        state.setPlayhead(time);
                        playSound('tick');
                      }
                    }
                    closeContextMenu();
                  }}
                  className={CONTEXT_ROW}
                >
                  <ContextMenuIcon icon={DiamondPlus} tone="primary" />
                  <span className="min-w-0 flex-1 truncate">{t('timeline.addKeyHere')}</span>
                  <span className="n-mono shrink-0 rounded-md border border-border/70 bg-background/50 px-1.5 text-[10px] font-medium leading-4 text-muted-foreground">
                    {formatTime(menuTargets.laneTime)}
                  </span>
                </button>
              ) : null}
              {menuTargets.keys.length > 0 ? (
                <>
                  <button
                    type="button"
                    role="menuitem"
                    data-testid="timeline-menu-duplicate"
                    onClick={() => {
                      duplicateKeys(menuTargets.keys);
                      closeContextMenu();
                    }}
                    className={CONTEXT_ROW}
                  >
                    <ContextMenuIcon icon={Copy} />
                    <span className="min-w-0 flex-1 truncate">{t('timeline.duplicateKeys')}</span>
                  </button>
                  <button
                    type="button"
                    role="menuitem"
                    data-testid="timeline-menu-delete"
                    onClick={() => {
                      deleteSelectedKeys(menuTargets.keys);
                      playSound('delete');
                      closeContextMenu();
                    }}
                    className={cn(CONTEXT_ROW, 'text-destructive hover:bg-destructive/15 focus-visible:bg-destructive/15')}
                  >
                    <ContextMenuIcon icon={TrashIcon} tone="destructive" />
                    <span className="min-w-0 flex-1 truncate">{t('timeline.deleteKey')}</span>
                  </button>
                  <div role="separator" className="my-1 h-px bg-border/80" />
                  <MenuSectionLabel>{t('timeline.easing')}</MenuSectionLabel>
                  {easingSummary.map((option) => (
                    <button
                      key={option.value}
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        setKeyframeEase(menuTargets.keys, option.value === 'linear' ? null : option.value);
                        playSound('select');
                        closeContextMenu();
                      }}
                      className={CONTEXT_ROW}
                    >
                      <span
                        aria-hidden="true"
                        className="grid size-5 shrink-0 place-items-center rounded-md border border-border/70 bg-background/50 shadow-[inset_0_1px_0_rgba(221,221,245,0.05)]"
                      >
                        <EasingCurveGlyph />
                      </span>
                      <span className="min-w-0 flex-1 truncate">{t(option.labelKey)}</span>
                    </button>
                  ))}
                </>
              ) : null}
              {hasTrackForMenu ? (
                <>
                  <div role="separator" className="my-1 h-px bg-border/80" />
                  <button
                    type="button"
                    role="menuitem"
                    data-testid="timeline-menu-remove-track"
                    onClick={() => {
                      removeMotionTrack(menuTargets.layerId, menuTargets.property);
                      playSound('delete');
                      closeContextMenu();
                    }}
                    className={cn(CONTEXT_ROW, 'text-destructive hover:bg-destructive/15 focus-visible:bg-destructive/15')}
                  >
                    <ContextMenuIcon icon={TrashIcon} tone="destructive" />
                    <span className="min-w-0 flex-1 truncate">
                      {t('timeline.removeTrack', { property: t(`motion.props.${menuTargets.property}`) })}
                    </span>
                  </button>
                </>
              ) : null}
            </div>,
            document.body,
          )
        : null}
    </section>
  );
}
