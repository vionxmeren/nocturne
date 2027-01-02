import type { CardDoc, Layer, LayerMotion, MotionProperty } from '@nocturne/core';
import { MOTION_PROPERTIES, roundTime } from '../motion';
import { layersTopDown } from '../layerDefaults';

export type TimelineHeaderTier = 'full' | 'compact' | 'phone';

export interface TimelineLayout {
  /** Header presentation: full inline controls, compact desktop/tablet, or phone. */
  tier: TimelineHeaderTier;
  /** True when the header renders every inline control (Play through Collapse). */
  headerFull: boolean;
  /** Narrow controls: two-row key editor and hidden secondary header controls. */
  compact: boolean;
  /** Phone touch density: 44 px rows, hidden icons and badges in the left column. */
  dense: boolean;
  /** Embedded phone timeline sheet. */
  embedded: boolean;
  /** Sticky left track column width in px. */
  leftColumn: number;
  /** Layer row height in px at fine pointer; coarse rows use 44 px. */
  layerRowHeight: number;
  /** Property row height in px at fine pointer; coarse rows use 44 px. */
  trackRowHeight: number;
  /** Whether property value readouts fit in the left column. */
  showValues: boolean;
}

export const TIMELINE_HEADER_HEIGHT = 44;
export const TIMELINE_COLLAPSED_HEIGHT = 40;
export const TIMELINE_DEFAULT_HEIGHT = 224;
export const TIMELINE_MIN_HEIGHT = 140;
export const TIMELINE_MAX_HEIGHT = 480;
export const TIMELINE_LAYER_ROW_HEIGHT = 32;
export const TIMELINE_TRACK_ROW_HEIGHT = 28;

export function resolveTimelineLayout(input: {
  width: number;
  breakpoint: 'desktop' | 'tablet' | 'phone';
  embedded: boolean;
  coarse: boolean;
  collapsed: boolean;
}): TimelineLayout {
  const { width, breakpoint, embedded, coarse, collapsed } = input;
  const measured = width > 0 ? width : breakpoint === 'phone' ? 390 : breakpoint === 'tablet' ? 820 : 840;
  const phone = embedded || breakpoint === 'phone';
  const leftColumn = phone
    ? measured < 360
      ? 108
      : 114
    : breakpoint === 'tablet'
      ? 152
      : measured >= 700
        ? 204
        : 152;
  const headerFull = !embedded && !collapsed && breakpoint !== 'phone' && measured >= (coarse ? 920 : 840);
  const tier: TimelineHeaderTier = headerFull ? 'full' : phone ? 'phone' : 'compact';
  return {
    tier,
    headerFull,
    compact: phone || measured < 520,
    dense: phone,
    embedded,
    leftColumn,
    layerRowHeight: TIMELINE_LAYER_ROW_HEIGHT,
    trackRowHeight: TIMELINE_TRACK_ROW_HEIGHT,
    showValues: leftColumn >= 196,
  };
}

/* ------------------------------------------------------------------ */
/* Ruler ticks                                                         */
/* ------------------------------------------------------------------ */

export const TICK_STEPS = [0.05, 0.1, 0.25, 0.5, 1, 2, 5, 10, 15, 30, 60, 120] as const;

export interface RulerTick {
  time: number;
  /** Major ticks carry labels and extend taller. */
  major: boolean;
  label?: string;
  align: 'start' | 'center' | 'end';
  /** Position in percent of the lane width. */
  left: number;
}

export function rulerStepFor(pixelsPerSecond: number, minSpacing = 56): number {
  if (!Number.isFinite(pixelsPerSecond) || pixelsPerSecond <= 0) return 1;
  for (const step of TICK_STEPS) {
    if (step * pixelsPerSecond >= minSpacing) return step;
  }
  return TICK_STEPS[TICK_STEPS.length - 1]!;
}

export function formatTickLabel(time: number, step: number): string {
  const decimals = step < 0.1 ? 2 : step < 1 ? 1 : 0;
  const value = Number(time.toFixed(decimals));
  return `${value}s`;
}

/**
 * Builds major (labelled) and minor ticks from a pixel density so labels never
 * collide. The final duration gets its own label only when there is room left
 * after the last regular tick; a regular tick that lands on the end is aligned
 * inside the ruler instead.
 */
export function computeRulerTicks(duration: number, laneWidth: number, minSpacing = 56): RulerTick[] {
  if (!Number.isFinite(duration) || duration <= 0 || laneWidth <= 0) return [];
  const pixelsPerSecond = laneWidth / duration;
  const step = rulerStepFor(pixelsPerSecond, minSpacing);
  const ticks: RulerTick[] = [];
  const seen = new Set<string>();

  const push = (tick: RulerTick) => {
    const key = tick.time.toFixed(4);
    if (seen.has(key)) return;
    seen.add(key);
    ticks.push(tick);
  };

  // Minor ticks: densest clean division of the major step that still reads.
  let divisions = 1;
  for (const candidate of [2, 4, 5]) {
    if ((step / candidate) * pixelsPerSecond >= 12) divisions = candidate;
  }
  if (divisions > 1) {
    const minorStep = step / divisions;
    const count = Math.floor(duration / minorStep + 1e-6);
    for (let index = 1; index < count; index += 1) {
      const time = roundTime(index * minorStep);
      if (Math.abs(time / step - Math.round(time / step)) < 1e-4) continue;
      if (duration - time < (step * 0.05)) continue;
      push({ time, major: false, align: 'center', left: (time / duration) * 100 });
    }
  }

  const majorCount = Math.floor(duration / step + 1e-6);
  let lastMajor = 0;
  for (let index = 0; index <= majorCount; index += 1) {
    const time = roundTime(index * step);
    if (time > duration + 1e-6) break;
    lastMajor = time;
    const distanceToEnd = (duration - time) * pixelsPerSecond;
    let align: RulerTick['align'] = 'center';
    if (time <= 0) align = 'start';
    else if (distanceToEnd <= 34) align = 'end';
    push({
      time,
      major: true,
      label: formatTickLabel(time, step),
      align,
      left: Math.min(100, (time / duration) * 100),
    });
  }

  // Add the exact duration only when its label cannot collide with the last
  // regular tick.
  const gap = duration - lastMajor;
  if (gap > 1e-4) {
    const gapPx = gap * pixelsPerSecond;
    if (gapPx >= Math.max(40, minSpacing * 0.7)) {
      const decimals = Number.isInteger(duration)
        ? 0
        : Math.abs(duration * 10 - Math.round(duration * 10)) > 1e-6
          ? 2
          : 1;
      push({
        time: roundTime(duration),
        major: true,
        label: `${Number(duration.toFixed(decimals))}s`,
        align: 'end',
        left: 100,
      });
    }
  }

  return ticks.sort((a, b) => a.time - b.time);
}

/* ------------------------------------------------------------------ */
/* Layer hierarchy                                                     */
/* ------------------------------------------------------------------ */

export interface TimelineLayerRow {
  layer: Layer;
  depth: number;
}

/**
 * Flattens layers into z-order top-down rows, nesting children directly below
 * their group parent so groups read as folders in the track list.
 */
export function buildLayerRows(card: Pick<CardDoc, 'layers'>): TimelineLayerRow[] {
  const topDown = layersTopDown(card as CardDoc);
  const groupIds = new Set(card.layers.filter((layer) => layer.type === 'group').map((layer) => layer.id));
  const parentOf = (layer: Layer) => (layer.parentId && groupIds.has(layer.parentId) ? layer.parentId : null);
  const rows: TimelineLayerRow[] = [];
  const visited = new Set<string>();
  const build = (parentId: string | null, depth: number) => {
    for (const layer of topDown) {
      if (parentOf(layer) !== parentId) continue;
      if (visited.has(layer.id)) continue;
      visited.add(layer.id);
      rows.push({ layer, depth });
      if (layer.type === 'group') build(layer.id, depth + 1);
    }
  };
  build(null, 0);
  // Defensive fallback for malformed parent links: never drop a layer.
  for (const layer of topDown) {
    if (!visited.has(layer.id)) rows.push({ layer, depth: 0 });
  }
  return rows;
}

/* ------------------------------------------------------------------ */
/* Tracks and keys                                                     */
/* ------------------------------------------------------------------ */

export interface KeyframeRef {
  layerId: string;
  property: MotionProperty;
  index: number;
}

export function refEquals(a: KeyframeRef, b: KeyframeRef): boolean {
  return a.layerId === b.layerId && a.property === b.property && a.index === b.index;
}

export function layerTrackSummary(layer: Layer): { tracks: number; keys: number } {
  const tracks = layer.motion?.tracks ?? [];
  return { tracks: tracks.length, keys: tracks.reduce((total, track) => total + track.keys.length, 0) };
}

export interface KeySpan {
  /** First key position in percent of the lane width. */
  start: number;
  /** Last key position in percent of the lane width. */
  end: number;
}

/**
 * Percent span from the first to the last key, drawn behind lanes and summary
 * rows as a quiet range band. Returns null with fewer than two distinct keys.
 */
export function keySpanPercent(times: number[], duration: number): KeySpan | null {
  if (times.length < 2 || !Number.isFinite(duration) || duration <= 0) return null;
  const first = Math.min(...times);
  const last = Math.max(...times);
  if (last - first < 1e-6) return null;
  const clamp = (value: number) => Math.max(0, Math.min(100, (value / duration) * 100));
  return { start: clamp(first), end: clamp(last) };
}

/**
 * Properties shown for an expanded layer: every existing track in canonical
 * order plus Opacity, which is always available as the entry-level property.
 */
export function visibleProperties(layer: Layer): MotionProperty[] {
  const existing = new Set((layer.motion?.tracks ?? []).map((track) => track.property));
  return MOTION_PROPERTIES.filter((property) => property === 'opacity' || existing.has(property));
}

export function addableProperties(layer: Layer): MotionProperty[] {
  const existing = new Set((layer.motion?.tracks ?? []).map((track) => track.property));
  return MOTION_PROPERTIES.filter((property) => property !== 'opacity' && !existing.has(property));
}

export function allCardKeys(card: Pick<CardDoc, 'layers'>): Array<{ ref: KeyframeRef; layerId: string; property: MotionProperty; index: number; time: number }> {
  const result: Array<{ ref: KeyframeRef; layerId: string; property: MotionProperty; index: number; time: number }> = [];
  for (const layer of card.layers) {
    for (const track of layer.motion?.tracks ?? []) {
      track.keys.forEach((key, index) => {
        result.push({
          ref: { layerId: layer.id, property: track.property, index },
          layerId: layer.id,
          property: track.property,
          index,
          time: key.t,
        });
      });
    }
  }
  return result;
}

/* ------------------------------------------------------------------ */
/* Geometry and formatting                                             */
/* ------------------------------------------------------------------ */

export interface RectLike {
  left: number;
  top: number;
  right: number;
  bottom: number;
}

export function normalizeRect(x0: number, y0: number, x1: number, y1: number): RectLike {
  return {
    left: Math.min(x0, x1),
    top: Math.min(y0, y1),
    right: Math.max(x0, x1),
    bottom: Math.max(y0, y1),
  };
}

export function rectsIntersect(a: RectLike, b: RectLike): boolean {
  return a.left <= b.right && a.right >= b.left && a.top <= b.bottom && a.bottom >= b.top;
}

export function timeDisplay(playhead: number, duration: number): string {
  return `${playhead.toFixed(2)}s / ${duration.toFixed(1)}s`;
}

export function clampTimelineTime(time: number, duration: number): number {
  if (!Number.isFinite(time)) return 0;
  return roundTime(Math.min(duration, Math.max(0, time)));
}

export function stepPlayheadBy(playhead: number, duration: number, delta: number): number {
  return clampTimelineTime(playhead + delta, duration);
}

export function trackByProperty(layer: Layer, property: MotionProperty): LayerMotion['tracks'][number] | undefined {
  return layer.motion?.tracks.find((track) => track.property === property);
}
