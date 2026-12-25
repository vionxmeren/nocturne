import {
  Bin as Trash,
  ChevronDown,
  ChevronRight,
  ChevronUp,
  Minus,
  Pause,
  Play,
  Plus,
  Replay,
  Square,
  WandSparkles,
} from '@keyline-icons/react';
import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type PointerEvent as ReactPointerEvent,
  type ReactNode,
} from 'react';
import {
  MOTION_PRESET_NAMES,
  type CardDoc,
  type Easing,
  type Keyframe,
  type Layer,
  type LayerMotion,
  type MotionPresetName,
  type MotionProperty,
} from '@nocturne/core';
import { useI18n } from '@/i18n/provider';
import { playSound } from '@/lib/sound';
import { cn } from '@/lib/utils';
import { IconButton } from '@/components/ui/icon-button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Switch } from '@/components/ui/switch';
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
import { cloneValue, projectData } from '../project';
import {
  EASING_OPTIONS,
  FILL_COLOR_TOKENS,
  MOTION_PROPERTIES,
  baseMotionValue,
  bezierOf,
  bezierString,
  clampMotionValue,
  currentTrackValue,
  formatMotionValue,
  formatTime,
  roundTime,
  snapTime,
  timelineDurationOf,
} from '../motion';
import { showToast } from '../feedback';
import { LAYER_ICONS } from './LeftPanel';

const LEFT_COLUMN = 184;
const ROW_HEIGHT = 24;

function refEquals(a: KeyframeRef, b: KeyframeRef): boolean {
  return a.layerId === b.layerId && a.property === b.property && a.index === b.index;
}

function stepForDuration(duration: number): number {
  const steps = [0.1, 0.25, 0.5, 1, 2, 5, 10, 15, 30];
  return steps.find((step) => duration / step <= 8) ?? 60;
}

function getKeyRef(card: CardDoc, ref: KeyframeRef | undefined): { layer: Layer; track: LayerMotion['tracks'][number]; key: Keyframe } | null {
  if (!ref) return null;
  const layer = card.layers.find((item) => item.id === ref.layerId);
  const track = layer?.motion?.tracks.find((item) => item.property === ref.property);
  const key = track?.keys[ref.index];
  if (!layer || !track || !key) return null;
  return { layer, track, key };
}

function SmallNumberInput({
  value,
  min,
  max,
  step = 0.05,
  label,
  onCommit,
  testId,
}: {
  value: number;
  min?: number;
  max?: number;
  step?: number;
  label: string;
  onCommit: (value: number) => void;
  testId?: string;
}) {
  const [text, setText] = useState(String(Math.round(value * 1000) / 1000));
  const focusedRef = useRef(false);
  useEffect(() => {
    if (!focusedRef.current) setText(String(Math.round(value * 1000) / 1000));
  }, [value]);
  return (
    <input
      type="number"
      aria-label={label}
      data-testid={testId}
      title={label}
      value={text}
      step={step}
      min={min}
      max={max}
      onFocus={() => {
        focusedRef.current = true;
      }}
      onBlur={(event) => {
        focusedRef.current = false;
        const next = Number(event.currentTarget.value);
        if (event.currentTarget.value.trim() !== '' && Number.isFinite(next)) onCommit(next);
        else setText(String(value));
      }}
      onChange={(event) => {
        const raw = event.currentTarget.value;
        setText(raw);
        const next = Number(raw);
        if (!focusedRef.current) return;
        if (raw.trim() !== '' && Number.isFinite(next)) onCommit(next);
      }}
      onKeyDown={(event) => {
        event.stopPropagation();
        if (event.key === 'Enter') event.currentTarget.blur();
      }}
      className="n-mono h-7 w-16 rounded-md border border-input bg-card px-2 text-[11px] text-foreground outline-none focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring"
    />
  );
}

function KeyValueInput({
  layer,
  property,
  value,
  label,
  onCommit,
}: {
  layer: Layer;
  property: MotionProperty;
  value: number | string;
  label: string;
  onCommit: (value: number | string) => void;
}) {
  const [text, setText] = useState(formatMotionValue(value));
  const focusedRef = useRef(false);
  useEffect(() => {
    if (!focusedRef.current) setText(formatMotionValue(value));
  }, [value]);

  if (property === 'fill') {
    const current = String(value);
    const options = FILL_COLOR_TOKENS.includes(current) ? FILL_COLOR_TOKENS : [current, ...FILL_COLOR_TOKENS];
    return (
      <div className="w-32">
        <Select value={current} onValueChange={(next) => onCommit(next)}>
          <SelectTrigger className="h-7 w-full rounded-md text-[11px]">
            <SelectValue placeholder={current} />
          </SelectTrigger>
          <SelectContent>
            {options.map((option) => (
              <SelectItem key={option} value={option}>
                {option}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>
    );
  }

  const step = property === 'opacity' || property === 'scale' ? 0.05 : 1;
  return (
    <input
      type="number"
      aria-label={label}
      title={label}
      value={text}
      step={step}
      onFocus={() => {
        focusedRef.current = true;
      }}
      onBlur={(event) => {
        focusedRef.current = false;
        const raw = event.currentTarget.value;
        const numeric = Number(raw);
        if (raw.trim() === '' || !Number.isFinite(numeric)) {
          setText(formatMotionValue(value));
          return;
        }
        const clamped = clampMotionValue(layer, property, numeric);
        setText(formatMotionValue(clamped));
        onCommit(clamped);
      }}
      onChange={(event) => {
        const raw = event.currentTarget.value;
        setText(raw);
        const numeric = Number(raw);
        if (raw.trim() !== '' && Number.isFinite(numeric)) onCommit(clampMotionValue(layer, property, numeric));
      }}
      onKeyDown={(event) => {
        event.stopPropagation();
        if (event.key === 'Enter') event.currentTarget.blur();
      }}
      className="n-mono h-7 w-24 rounded-md border border-input bg-card px-2 text-[11px] text-foreground outline-none focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring"
    />
  );
}

interface DragSession {
  pointerId: number;
  startX: number;
  laneWidth: number;
  duration: number;
  refs: KeyframeRef[];
  affected: Map<string, { layerId: string; tracks: LayerMotion['tracks'] }>;
  primaryRef: KeyframeRef;
  primaryStartT: number;
  minT: number;
  maxT: number;
  references: number[];
  delta: number;
  moved: boolean;
}

export function TimelineDock({ embedded = false }: { embedded?: boolean }) {
  const { t } = useI18n();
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

  const duration = timelineDurationOf(card);
  const loop = card.timeline?.loop ?? false;
  const open = embedded || timelineOpen;

  const scrollRef = useRef<HTMLDivElement>(null);
  const rulerRef = useRef<HTMLDivElement>(null);
  const [laneWidth, setLaneWidth] = useState(600);
  const [dragOverLayer, setDragOverLayer] = useState<string | null>(null);

  const dragRef = useRef<DragSession | null>(null);
  const scrubRef = useRef<{ pointerId: number } | null>(null);
  const resizeRef = useRef<{ pointerId: number; startY: number; startHeight: number } | null>(null);

  const layers = useMemo(
    () => [...card.layers].sort((a, b) => (b.z ?? 0) - (a.z ?? 0)),
    [card.layers],
  );

  // Fit lanes to the dock width at zoom 1; zoom multiplies the visible width.
  useEffect(() => {
    const element = scrollRef.current;
    if (!element || !open) return;
    const measure = () => {
      const available = Math.max(180, element.clientWidth - LEFT_COLUMN);
      setLaneWidth(Math.round(available * timelineZoom));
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
  }, [timelineZoom, open, embedded]);

  const selectedRef = keySelection.length === 1 ? keySelection[0] : undefined;
  const selectedKeyInfo = getKeyRef(card, selectedRef);

  const timeFromClientX = useCallback(
    (clientX: number): number => {
      const element = rulerRef.current;
      if (!element) return 0;
      const rect = element.getBoundingClientRect();
      const fraction = Math.min(1, Math.max(0, (clientX - rect.left) / Math.max(1, rect.width)));
      return fraction * duration;
    },
    [duration],
  );

  const updateScrub = useCallback(
    (clientX: number) => {
      const raw = timeFromClientX(clientX);
      setPlayhead(snapTime(raw, duration, [], 0.025));
    },
    [duration, setPlayhead, timeFromClientX],
  );

  const onRulerPointerMove = useCallback(
    (event: PointerEvent) => {
      if (!scrubRef.current || event.pointerId !== scrubRef.current.pointerId) return;
      updateScrub(event.clientX);
    },
    [updateScrub],
  );

  const onRulerPointerUp = useCallback(
    (event: PointerEvent) => {
      if (!scrubRef.current || event.pointerId !== scrubRef.current.pointerId) return;
      scrubRef.current = null;
      window.removeEventListener('pointermove', onRulerPointerMove);
      window.removeEventListener('pointerup', onRulerPointerUp);
      window.removeEventListener('pointercancel', onRulerPointerUp);
      playSound('seek');
    },
    [onRulerPointerMove],
  );

  const startScrub = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (event.button !== 0 && event.pointerType === 'mouse') return;
    event.preventDefault();
    setPlaying(false);
    scrubRef.current = { pointerId: event.pointerId };
    updateScrub(event.clientX);
    window.addEventListener('pointermove', onRulerPointerMove);
    window.addEventListener('pointerup', onRulerPointerUp);
    window.addEventListener('pointercancel', onRulerPointerUp);
  };

  useEffect(() => {
    return () => {
      window.removeEventListener('pointermove', onRulerPointerMove);
      window.removeEventListener('pointerup', onRulerPointerUp);
      window.removeEventListener('pointercancel', onRulerPointerUp);
    };
  }, [onRulerPointerMove, onRulerPointerUp]);

  const onRulerKeyDown = (event: React.KeyboardEvent<HTMLDivElement>) => {
    if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
      event.preventDefault();
      setPlaying(false);
      const delta = event.shiftKey ? 0.25 : 0.05;
      setPlayhead(Math.min(duration, Math.max(0, playhead + (event.key === 'ArrowRight' ? delta : -delta))));
      playSound('seek');
    } else if (event.key === 'Home') {
      event.preventDefault();
      setPlaying(false);
      setPlayhead(0);
    } else if (event.key === 'End') {
      event.preventDefault();
      setPlaying(false);
      setPlayhead(duration);
    }
  };

  // Keyframe drag listeners live on window so re-rendering and re-sorting keys
  // mid-drag cannot detach pointer capture from the moved diamond.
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
    const threshold = Math.max(0.02, (6 / Math.max(1, session.laneWidth)) * session.duration);
    const snapped = snapTime(rawPrimary, session.duration, session.references, threshold);
    const bounded = Math.min(session.duration - session.maxT, Math.max(-session.minT, snapped - session.primaryStartT));
    const delta = roundTime(bounded);
    session.delta = delta;
    updateGesture(({ card: draftCard }) => {
      for (const [layerId, snapshot] of session.affected) {
        const target = draftCard.layers.find((item) => item.id === layerId);
        if (!target?.motion) continue;
        for (const baseTrack of snapshot.tracks) {
          const targetTrack = target.motion.tracks.find((item) => item.property === baseTrack.property);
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
  }, []);

  const onKeyPointerUp = useCallback((event: PointerEvent) => {
    const session = dragRef.current;
    if (!session || event.pointerId !== session.pointerId) return;
    dragRef.current = null;
    window.removeEventListener('pointermove', onKeyPointerMove);
    window.removeEventListener('pointerup', onKeyPointerUp);
    window.removeEventListener('pointercancel', onKeyPointerUp);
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
    playSound('drop');
  }, [onKeyPointerMove]);

  useEffect(() => {
    return () => {
      window.removeEventListener('pointermove', onKeyPointerMove);
      window.removeEventListener('pointerup', onKeyPointerUp);
      window.removeEventListener('pointercancel', onKeyPointerUp);
    };
  }, [onKeyPointerMove, onKeyPointerUp]);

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
    const references: number[] = [playhead];
    let minT = Number.POSITIVE_INFINITY;
    let maxT = Number.NEGATIVE_INFINITY;
    for (const item of nextSelection) {
      const layer = cardNow.layers.find((candidate) => candidate.id === item.layerId);
      const track = layer?.motion?.tracks.find((candidate) => candidate.property === item.property);
      const key = track?.keys[item.index];
      if (!key) continue;
      minT = Math.min(minT, key.t);
      maxT = Math.max(maxT, key.t);
    }
    if (!Number.isFinite(minT) || !Number.isFinite(maxT)) return;
    for (const item of nextSelection) {
      const layer = cardNow.layers.find((candidate) => candidate.id === item.layerId);
      if (!layer?.motion) continue;
      if (!affected.has(layer.id)) affected.set(layer.id, { layerId: layer.id, tracks: cloneValue(layer.motion.tracks) });
    }
    for (const item of nextSelection) {
      const layer = cardNow.layers.find((candidate) => candidate.id === item.layerId);
      for (const track of layer?.motion?.tracks ?? []) {
        track.keys.forEach((key, index) => {
          if (!nextSelection.some((selected) => refEquals(selected, { layerId: item.layerId, property: track.property, index }))) {
            references.push(key.t);
          }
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
      laneWidth,
      duration,
      refs: nextSelection,
      affected,
      primaryRef: ref,
      primaryStartT: primaryKey.t,
      minT,
      maxT,
      references,
      delta: 0,
      moved: false,
    };
    window.addEventListener('pointermove', onKeyPointerMove);
    window.addEventListener('pointerup', onKeyPointerUp);
    window.addEventListener('pointercancel', onKeyPointerUp);
  };

  const onLanePointerDown = (event: ReactPointerEvent<HTMLDivElement>, layer: Layer, property: MotionProperty) => {
    if ((event.target as HTMLElement).closest('button')) return;
    if (event.button !== 0 && event.pointerType === 'mouse') return;
    event.stopPropagation();
    event.preventDefault();
    const rect = event.currentTarget.getBoundingClientRect();
    const fraction = Math.min(1, Math.max(0, (event.clientX - rect.left) / Math.max(1, rect.width)));
    const time = snapTime(fraction * duration, duration, [playhead], 0.05);
    const track = layer.motion?.tracks.find((item) => item.property === property);
    const existingIndex = track?.keys.findIndex((key) => Math.abs(key.t - time) < 0.06) ?? -1;
    setPlaying(false);
    selectLayer(layer.id, 'replace');
    if (existingIndex >= 0 && track) {
      const existing = track.keys[existingIndex]!;
      setKeySelection([{ layerId: layer.id, property, index: existingIndex }]);
      setPlayhead(existing.t);
      playSound('select');
      return;
    }
    const created = addKeyframe(layer.id, property, time, currentTrackValue(layer, property, time));
    if (created) {
      setPlayhead(time);
      playSound('tick');
    }
  };

  const selectOrAddKeyAtPlayhead = (layer: Layer, property: MotionProperty) => {
    const track = layer.motion?.tracks.find((item) => item.property === property);
    const existingIndex = track?.keys.findIndex((key) => Math.abs(key.t - playhead) < 0.03) ?? -1;
    setPlaying(false);
    selectLayer(layer.id, 'replace');
    if (existingIndex >= 0 && track) {
      setKeySelection([{ layerId: layer.id, property, index: existingIndex }]);
      playSound('select');
      return;
    }
    const created = addKeyframe(layer.id, property, playhead, currentTrackValue(layer, property, playhead));
    if (created) playSound('tick');
  };

  const onDeleteKeys = () => {
    const count = deleteKeyframes(keySelection);
    if (count > 0) playSound('delete');
  };

  const onPreset = (name: MotionPresetName) => {
    const count = applyPresetToSelection(name);
    if (count === 0) return;
    for (const id of selectedLayerIds) {
      if (!useEditorStore.getState().expandedTimelineLayers.includes(id)) toggleTimelineLayer(id);
    }
    playSound('drop');
    showToast(t('toast.presetApplied', { name: t(`motion.presets.${name}`), count }), 'success');
  };

  const onResizeMove = useCallback((event: PointerEvent) => {
    const session = resizeRef.current;
    if (!session || event.pointerId !== session.pointerId) return;
    setTimelineHeight(session.startHeight + (session.startY - event.clientY));
  }, [setTimelineHeight]);

  const onResizeUp = useCallback((event: PointerEvent) => {
    const session = resizeRef.current;
    if (!session || event.pointerId !== session.pointerId) return;
    resizeRef.current = null;
    window.removeEventListener('pointermove', onResizeMove);
    window.removeEventListener('pointerup', onResizeUp);
    window.removeEventListener('pointercancel', onResizeUp);
  }, [onResizeMove]);

  useEffect(() => {
    return () => {
      window.removeEventListener('pointermove', onResizeMove);
      window.removeEventListener('pointerup', onResizeUp);
      window.removeEventListener('pointercancel', onResizeUp);
    };
  }, [onResizeMove, onResizeUp]);

  const startResize = (event: ReactPointerEvent<HTMLDivElement>) => {
    event.preventDefault();
    resizeRef.current = { pointerId: event.pointerId, startY: event.clientY, startHeight: timelineHeight };
    window.addEventListener('pointermove', onResizeMove);
    window.addEventListener('pointerup', onResizeUp);
    window.addEventListener('pointercancel', onResizeUp);
  };

  const tickStep = stepForDuration(duration);
  const ticks: number[] = [];
  for (let time = 0; time <= duration + 0.0001; time += tickStep) ticks.push(roundTime(time));
  if (ticks[ticks.length - 1]! < duration - 0.001) ticks.push(duration);

  const playheadLeft = LEFT_COLUMN + (duration > 0 ? (playhead / duration) * laneWidth : 0);

  return (
    <section
      className={cn('relative flex min-h-0 flex-col bg-background', embedded ? 'h-full' : 'shrink-0 border-t border-border')}
      data-testid="timeline-dock"
      aria-label={t('timeline.title')}
      style={embedded ? undefined : { height: open ? `${timelineHeight}px` : '40px' }}
    >
      {!embedded && open ? (
        <div
          role="separator"
          aria-orientation="horizontal"
          aria-label={t('timeline.resize')}
          data-testid="timeline-resize-handle"
          onPointerDown={startResize}
          className="absolute inset-x-0 top-0 z-30 h-1.5 cursor-ns-resize touch-none bg-transparent hover:bg-primary/30"
        />
      ) : null}

      <div
        className={cn(
          'n-scroll flex shrink-0 items-center gap-1 border-b border-border px-2 sm:px-3',
          embedded ? 'flex-wrap py-1.5' : 'h-10 overflow-x-auto',
        )}
      >
        <span className="hidden shrink-0 text-[11px] font-semibold uppercase tracking-[0.14em] text-muted-foreground 2xl:inline">
          {t('timeline.title')}
        </span>
        <span className="n-mono shrink-0 rounded-full border border-border bg-card/60 px-2 py-0.5 text-[10px] text-muted-foreground" data-testid="timeline-time">
          {formatTime(playhead)} / {duration.toFixed(1)}s
        </span>
        <IconButton
          label={playing ? t('timeline.pause') : t('timeline.play')}
          size="sm"
          onClick={() => {
            if (playing) setPlaying(false);
            else setPlaying(true);
            playSound(playing ? 'pause' : 'play');
          }}
        >
          {playing ? <Pause className="size-4" aria-hidden="true" /> : <Play className="size-4" aria-hidden="true" />}
        </IconButton>
        <IconButton
          label={t('timeline.stop')}
          size="sm"
          onClick={() => {
            setPlaying(false);
            setPlayhead(0);
            playSound('pause');
          }}
        >
          <Square className="size-3.5" aria-hidden="true" />
        </IconButton>
        <IconButton
          label={t('timeline.replay')}
          size="sm"
          onClick={() => {
            replayCard();
            playSound('play');
          }}
        >
          <Replay className="size-4" aria-hidden="true" />
        </IconButton>

        <div className="mx-0.5 h-5 w-px shrink-0 bg-border" aria-hidden="true" />
        <div className="shrink-0">
          <Switch
            checked={loop}
            onCheckedChange={(checked) => {
              updateCardSettings({ timeline: { loop: checked } });
              playSound(checked ? 'toggleOn' : 'toggleOff');
            }}
            label={t('timeline.loop')}
          />
        </div>
        <div className="shrink-0">
          <Switch
            checked={staticPreview}
            onCheckedChange={(checked) => {
              setStaticPreview(checked);
              playSound(checked ? 'toggleOn' : 'toggleOff');
            }}
            label={t('timeline.static')}
          />
        </div>
        <label className="flex shrink-0 items-center gap-1 text-[10px] text-muted-foreground">
          <span>{t('timeline.duration')}</span>
          <SmallNumberInput
            label={t('timeline.duration')}
            value={duration}
            min={0.1}
            max={120}
            step={0.1}
            testId="timeline-duration-input"
            onCommit={(value) => updateCardSettings({ timeline: { duration: value } }, 'timeline-duration')}
          />
        </label>
        <div className="w-[56px] shrink-0">
          <Select
            value={String(playbackSpeed)}
            onValueChange={(value) => {
              setPlaybackSpeed(Number(value));
              playSound('select');
            }}
          >
            <SelectTrigger className="h-7 w-full rounded-md px-2 text-[11px]" aria-label={t('timeline.speed')}>
              <SelectValue placeholder={String(playbackSpeed)} />
            </SelectTrigger>
            <SelectContent>
              {[0.25, 0.5, 1, 1.5, 2].map((speed) => (
                <SelectItem key={speed} value={String(speed)}>
                  {speed}x
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        <div className="mx-0.5 h-5 w-px shrink-0 bg-border" aria-hidden="true" />
        <DropdownMenu>
          <DropdownMenuTrigger>
            <button
              type="button"
              disabled={selectedLayerIds.length === 0}
              aria-label={t('timeline.preset')}
              title={selectedLayerIds.length === 0 ? t('timeline.presetHint') : t('timeline.preset')}
              data-testid="timeline-preset-button"
              className="inline-flex h-8 shrink-0 items-center gap-1.5 rounded-full border border-border bg-card/70 px-2.5 text-[11px] font-medium text-foreground outline-none transition-colors hover:border-primary/50 focus-visible:ring-2 focus-visible:ring-ring disabled:pointer-events-none disabled:opacity-40"
            >
              <WandSparkles className="size-3.5 text-primary" aria-hidden="true" />
              {t('timeline.preset')}
            </button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-52">
            <DropdownMenuLabel>{t('timeline.preset')}</DropdownMenuLabel>
            {MOTION_PRESET_NAMES.map((name) => (
              <DropdownMenuItem key={name} onSelect={() => onPreset(name)}>
                <span className="flex w-full items-center justify-between gap-2">
                  <span>{t(`motion.presets.${name}`)}</span>
                  <ChevronRight className="size-3.5 text-muted-foreground" aria-hidden="true" />
                </span>
              </DropdownMenuItem>
            ))}
          </DropdownMenuContent>
        </DropdownMenu>

        <span className="ml-auto" />
        <div className="flex shrink-0 items-center gap-0.5">
          <IconButton label={t('timeline.zoomOut')} size="sm" onClick={() => setTimelineZoom(Math.max(0.5, timelineZoom - 0.25))}>
            <Minus className="size-3.5" aria-hidden="true" />
          </IconButton>
          <button
            type="button"
            onClick={() => setTimelineZoom(1)}
            title={t('timeline.zoomFit')}
            aria-label={`${Math.round(timelineZoom * 100)}% ${t('timeline.zoomFit')}`}
            className="n-mono h-7 w-11 shrink-0 rounded-md text-center text-[10px] text-muted-foreground outline-none transition-colors hover:bg-muted hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring"
          >
            {Math.round(timelineZoom * 100)}%
          </button>
          <IconButton label={t('timeline.zoomIn')} size="sm" onClick={() => setTimelineZoom(Math.min(4, timelineZoom + 0.25))}>
            <Plus className="size-3.5" aria-hidden="true" />
          </IconButton>
        </div>
        {!embedded ? (
          <IconButton
            label={open ? t('timeline.collapse') : t('timeline.expand')}
            size="sm"
            onClick={() => setTimelineOpen(!timelineOpen)}
          >
            {open ? <ChevronDown className="size-4" aria-hidden="true" /> : <ChevronUp className="size-4" aria-hidden="true" />}
          </IconButton>
        ) : null}
      </div>

      {open && keySelection.length > 0 ? (
        <div className="flex h-9 shrink-0 items-center gap-2 overflow-x-auto border-b border-border bg-card/40 px-3 text-[11px]" data-testid="keyframe-bar">
          {selectedKeyInfo && selectedRef ? (
            <>
              <span className="n-mono shrink-0 text-foreground">
                {selectedRef.layerId} · {t(`motion.props.${selectedRef.property}`)}
              </span>
              <label className="flex shrink-0 items-center gap-1 text-muted-foreground">
                {t('timeline.keyTime')}
                <SmallNumberInput
                  label={t('timeline.keyTime')}
                  value={selectedKeyInfo.key.t}
                  min={0}
                  max={duration}
                  step={0.05}
                  testId="keyframe-time-input"
                  onCommit={(value) => {
                    const nextRef = updateKeyframe(selectedRef, { time: value });
                    if (nextRef) setPlayhead(value);
                  }}
                />
              </label>
              <label className="flex shrink-0 items-center gap-1 text-muted-foreground">
                {t('timeline.value')}
                <KeyValueInput
                  layer={selectedKeyInfo.layer}
                  property={selectedRef.property}
                  value={selectedKeyInfo.key.v}
                  label={t('timeline.value')}
                  onCommit={(value) =>
                    updateKeyframe(selectedRef, { value }, `keyvalue:${selectedRef.layerId}:${selectedRef.property}:${selectedRef.index}`)
                  }
                />
              </label>
              <label className="flex shrink-0 items-center gap-1 text-muted-foreground">
                {t('timeline.easing')}
                <div className="w-32">
                  <Select
                    value={selectedKeyInfo.key.ease ?? 'linear'}
                    onValueChange={(value) => {
                      const nextRef = updateKeyframe(selectedRef, { ease: value === 'linear' ? null : (value as Easing) });
                      if (nextRef) setKeySelection([nextRef]);
                      playSound('select');
                    }}
                  >
                    <SelectTrigger className="h-7 w-full rounded-md text-[11px]" aria-label={t('timeline.easing')}>
                      <SelectValue placeholder={t('easing.linear')} />
                    </SelectTrigger>
                    <SelectContent>
                      {EASING_OPTIONS.map((option) => (
                        <SelectItem key={option.value} value={option.value}>
                          {t(option.labelKey)}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              </label>
              {(() => {
                const curve = bezierOf(selectedKeyInfo.key.ease);
                const commitCurve = (index: number, value: number) => {
                  const next: [number, number, number, number] = [...curve] as [number, number, number, number];
                  next[index] = value;
                  const nextRef = updateKeyframe(selectedRef, { ease: bezierString(next) });
                  if (nextRef) setKeySelection([nextRef]);
                };
                const px = (value: number) => Math.round(value * 40 * 100) / 100;
                const py = (value: number) => Math.round((32 - value * 32) * 100) / 100;
                return (
                  <div className="flex shrink-0 items-center gap-1 text-muted-foreground" data-testid="curve-editor">
                    <svg width="40" height="32" viewBox="0 0 40 32" aria-hidden="true" className="shrink-0 rounded border border-border bg-card">
                      <path d={`M 0 32 C ${px(curve[0])} ${py(curve[1])}, ${px(curve[2])} ${py(curve[3])}, 40 0`} fill="none" stroke="var(--primary)" strokeWidth="1.5" />
                    </svg>
                    <SmallNumberInput label={t('timeline.curveX1')} value={curve[0]} min={0} max={1} step={0.01} testId="curve-x1" onCommit={(value) => commitCurve(0, value)} />
                    <SmallNumberInput label={t('timeline.curveY1')} value={curve[1]} min={-5} max={5} step={0.01} testId="curve-y1" onCommit={(value) => commitCurve(1, value)} />
                    <SmallNumberInput label={t('timeline.curveX2')} value={curve[2]} min={0} max={1} step={0.01} testId="curve-x2" onCommit={(value) => commitCurve(2, value)} />
                    <SmallNumberInput label={t('timeline.curveY2')} value={curve[3]} min={-5} max={5} step={0.01} testId="curve-y2" onCommit={(value) => commitCurve(3, value)} />
                  </div>
                );
              })()}
              <IconButton label={t('timeline.deleteKey')} size="sm" tone="danger" onClick={onDeleteKeys}>
                <Trash className="size-4" aria-hidden="true" />
              </IconButton>
            </>
          ) : (
            <>
              <span className="shrink-0 text-muted-foreground">{t('timeline.keysSelected', { count: keySelection.length })}</span>
              <div className="w-36 shrink-0">
                <Select
                  value="mixed"
                  onValueChange={(value) => {
                    if (value === 'mixed') return;
                    setKeyframeEase(keySelection, value === 'linear' ? null : (value as Easing));
                    playSound('select');
                  }}
                >
                  <SelectTrigger className="h-7 w-full rounded-md text-[11px]" aria-label={t('timeline.easing')}>
                    <SelectValue placeholder={t('timeline.easing')} />
                  </SelectTrigger>
                  <SelectContent>
                    {EASING_OPTIONS.map((option) => (
                      <SelectItem key={option.value} value={option.value}>
                        {t(option.labelKey)}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <IconButton label={t('timeline.deleteKey')} size="sm" tone="danger" onClick={onDeleteKeys}>
                <Trash className="size-4" aria-hidden="true" />
              </IconButton>
            </>
          )}
        </div>
      ) : null}

      {open ? (
        layers.length === 0 ? (
          <div className="grid min-h-0 flex-1 place-items-center p-4 text-xs text-muted-foreground">{t('timeline.empty')}</div>
        ) : (
          <div
            ref={scrollRef}
            className="n-scroll relative min-h-0 flex-1 overflow-auto"
            data-testid="timeline-scroll"
            onKeyDown={(event) => {
              if (event.key === 'Escape') {
                setKeySelection([]);
              }
            }}
          >
            <div className="relative" style={{ width: LEFT_COLUMN + laneWidth }}>
              <div
                className="sticky top-0 z-20 grid h-7 border-b border-border/70 bg-background/95 text-[10px] text-muted-foreground backdrop-blur"
                style={{ gridTemplateColumns: `${LEFT_COLUMN}px ${laneWidth}px` }}
              >
                <div className="sticky left-0 z-30 flex items-center gap-2 border-r border-border bg-background/95 px-3 uppercase tracking-[0.12em]">
                  {t('timeline.tracks')}
                </div>
                <div
                  ref={rulerRef}
                  role="slider"
                  tabIndex={0}
                  aria-label={t('timeline.scrub')}
                  aria-valuemin={0}
                  aria-valuemax={duration}
                  aria-valuenow={Math.round(playhead * 100) / 100}
                  aria-valuetext={formatTime(playhead)}
                  data-testid="timeline-ruler"
                  onPointerDown={startScrub}
                  onKeyDown={onRulerKeyDown}
                  className="relative cursor-ew-resize touch-none outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring"
                >
                  {ticks.map((time) => (
                    <span
                      key={time}
                      className="pointer-events-none absolute top-0 flex h-full flex-col justify-end pb-0.5"
                      style={{ left: `${(time / duration) * 100}%` }}
                    >
                      <span className="n-mono block -translate-x-1/2 text-[9px] whitespace-nowrap">{time.toFixed(tickStep < 1 ? 1 : 0)}s</span>
                      <span className="-mt-3 block h-2 w-px bg-border" aria-hidden="true" />
                    </span>
                  ))}
                </div>
              </div>

              <div className="relative">
                {layers.map((layer) => {
                  const expanded = expandedTimelineLayers.includes(layer.id);
                  const layerUi = project.layerState[card.name]?.[layer.id] ?? {};
                  const tracks = layer.motion?.tracks ?? [];
                  const selectedLayer = selectedLayerIds.includes(layer.id);
                  const Icon = LAYER_ICONS[layer.type];
                  const summaryKeys = tracks.flatMap((track) =>
                    track.keys.map((key, index) => ({ track, key, index })),
                  );
                  return (
                    <div key={layer.id} data-testid={`timeline-layer-${layer.id}`}>
                      <div
                        className={cn(
                          'grid border-b border-border/40 text-[11px] transition-colors',
                          selectedLayer ? 'bg-primary/10' : 'hover:bg-card/40',
                          layerUi.hidden && 'opacity-55',
                        )}
                        style={{ gridTemplateColumns: `${LEFT_COLUMN}px ${laneWidth}px`, height: ROW_HEIGHT }}
                        onDragOver={(event) => {
                          if (dragOverLayer === null) return;
                          event.preventDefault();
                        }}
                      >
                        <div
                          className={cn(
                            'sticky left-0 z-10 flex min-w-0 cursor-pointer items-center gap-1 border-r border-border bg-background px-2',
                            selectedLayer && 'bg-[color-mix(in_srgb,var(--primary)_10%,var(--background))]',
                          )}
                          onClick={() => {
                            selectLayer(layer.id, 'replace');
                            playSound('select');
                          }}
                          data-testid={`timeline-layer-row-${layer.id}`}
                        >
                          <button
                            type="button"
                            aria-label={expanded ? t('timeline.collapseLayer') : t('timeline.expandLayer')}
                            aria-expanded={expanded}
                            data-testid={`timeline-expand-${layer.id}`}
                            onClick={(event) => {
                              event.stopPropagation();
                              toggleTimelineLayer(layer.id);
                              playSound(expanded ? 'collapse' : 'expand');
                            }}
                            className="grid size-6 shrink-0 place-items-center rounded text-muted-foreground outline-none hover:bg-muted hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring pointer-coarse:size-9"
                          >
                            {expanded ? <ChevronDown className="size-3.5" aria-hidden="true" /> : <ChevronRight className="size-3.5" aria-hidden="true" />}
                          </button>
                          <Icon className="size-3.5 shrink-0 text-muted-foreground" aria-hidden="true" />
                          <span className="truncate font-medium text-foreground">{layer.id}</span>
                          {tracks.length > 0 ? (
                            <span className="n-mono ml-auto shrink-0 rounded-full border border-border bg-card/70 px-1.5 text-[9px] text-muted-foreground">
                              {tracks.length}
                            </span>
                          ) : null}
                        </div>
                        <div
                          className="relative cursor-pointer"
                          data-testid={`timeline-summary-lane-${layer.id}`}
                          onClick={() => {
                            selectLayer(layer.id, 'replace');
                            if (!expanded) toggleTimelineLayer(layer.id);
                            playSound('select');
                          }}
                        >
                          <span className="pointer-events-none absolute inset-x-0 top-1/2 h-px bg-border/60" aria-hidden="true" />
                          {summaryKeys.map(({ track, key, index }) => (
                            <span
                              key={`${track.property}-${index}-${key.t}`}
                              aria-hidden="true"
                              className={cn(
                                'pointer-events-none absolute top-1/2 size-2 -translate-x-1/2 -translate-y-1/2 rotate-45 border',
                                expanded ? 'border-border bg-card' : 'border-primary/70 bg-card',
                              )}
                              style={{ left: `${(key.t / duration) * 100}%` }}
                            />
                          ))}
                          {summaryKeys.length === 0 ? (
                            <span className="pointer-events-none absolute left-2 top-1/2 -translate-y-1/2 text-[10px] text-muted-foreground/70">
                              {t('timeline.noTracks')}
                            </span>
                          ) : null}
                        </div>
                      </div>

                      {expanded
                        ? MOTION_PROPERTIES.map((property) => {
                            const track = layer.motion?.tracks.find((item) => item.property === property);
                            const keys = track?.keys ?? [];
                            const value = currentTrackValue(layer, property, playhead);
                            const label = t(`motion.props.${property}`);
                            const atPlayhead = keys.findIndex((key) => Math.abs(key.t - playhead) < 0.03);
                            return (
                              <div
                                key={`${layer.id}-${property}`}
                                className="grid border-b border-border/25 text-[10px]"
                                style={{ gridTemplateColumns: `${LEFT_COLUMN}px ${laneWidth}px`, height: ROW_HEIGHT }}
                                data-testid={`timeline-track-${layer.id}-${property}`}
                              >
                                <div className="sticky left-0 z-10 flex min-w-0 items-center gap-1 border-r border-border bg-background pl-8 pr-2">
                                  <span className="shrink-0 font-medium text-muted-foreground">{label}</span>
                                  <span className="n-mono min-w-0 flex-1 truncate text-right text-[9px] text-foreground/80" title={formatMotionValue(value)}>
                                    {formatMotionValue(value)}
                                  </span>
                                  <button
                                    type="button"
                                    aria-label={t('timeline.addKeyAtPlayhead')}
                                    title={t('timeline.addKeyAtPlayhead')}
                                    data-testid={`timeline-add-key-${layer.id}-${property}`}
                                    onClick={(event) => {
                                      event.stopPropagation();
                                      selectOrAddKeyAtPlayhead(layer, property);
                                    }}
                                    className={cn(
                                      'grid size-5 shrink-0 place-items-center rounded outline-none hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring',
                                      atPlayhead >= 0 ? 'text-primary' : 'text-muted-foreground',
                                    )}
                                  >
                                    <span
                                      aria-hidden="true"
                                      className={cn(
                                        'block size-2 rotate-45 border',
                                        atPlayhead >= 0 ? 'border-primary bg-primary' : 'border-muted-foreground',
                                      )}
                                    />
                                  </button>
                                </div>
                                <div
                                  className="relative cursor-crosshair touch-none"
                                  data-testid={`timeline-lane-${layer.id}-${property}`}
                                  onPointerDown={(event) => onLanePointerDown(event, layer, property)}
                                >
                                  <span className="pointer-events-none absolute inset-x-0 top-1/2 h-px bg-border/60" aria-hidden="true" />
                                  {keys.map((key, index) => {
                                    const ref: KeyframeRef = { layerId: layer.id, property, index };
                                    const selected = keySelection.some((item) => refEquals(item, ref));
                                    return (
                                      <button
                                        key={`${key.t}-${index}-${String(key.v)}`}
                                        type="button"
                                        aria-label={`${label} ${formatTime(key.t)} ${formatMotionValue(key.v)}`}
                                        aria-pressed={selected}
                                        title={`${formatTime(key.t)} · ${formatMotionValue(key.v)} · ${t(
                                          EASING_OPTIONS.find((option) => option.value === (key.ease ?? 'linear'))?.labelKey ?? 'easing.linear',
                                        )}`}
                                        data-testid={`timeline-key-${layer.id}-${property}-${index}`}
                                        onPointerDown={(event) => startKeyDrag(event, ref)}
                                        onClick={(event) => {
                                          event.stopPropagation();
                                          if (event.detail === 0) {
                                            selectLayer(layer.id, 'replace');
                                            setKeySelection([ref]);
                                            setPlaying(false);
                                            playSound('select');
                                          }
                                        }}
                                        className="absolute top-1/2 grid size-5 -translate-x-1/2 -translate-y-1/2 place-items-center rounded-full outline-none focus-visible:ring-2 focus-visible:ring-ring"
                                        style={{ left: `${(key.t / duration) * 100}%` }}
                                      >
                                        <span
                                          aria-hidden="true"
                                          className={cn(
                                            'block size-2.5 rotate-45 border transition-colors',
                                            selected
                                              ? 'border-primary bg-primary shadow-[0_0_0_2px_color-mix(in_srgb,var(--primary)_35%,transparent)]'
                                              : 'border-primary bg-card hover:bg-primary/40',
                                          )}
                                        />
                                      </button>
                                    );
                                  })}
                                </div>
                              </div>
                            );
                          })
                        : null}
                    </div>
                  );
                })}

                <div
                  aria-hidden="true"
                  data-testid="timeline-playhead"
                  className="pointer-events-none absolute bottom-0 top-0 z-10 w-px bg-primary"
                  style={{ left: playheadLeft }}
                >
                  <span className="absolute -left-[5px] top-0 block size-[11px] rounded-full border-2 border-primary bg-background" />
                </div>
              </div>
            </div>
          </div>
        )
      ) : null}
    </section>
  );
}
