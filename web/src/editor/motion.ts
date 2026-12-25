import { evaluateTrackValue, type CardDoc, type Easing, type Layer, type MotionProperty } from '@nocturne/core';

export const MOTION_PROPERTIES: MotionProperty[] = ['opacity', 'x', 'y', 'scale', 'rotate', 'fill', 'countUp'];

export const FILL_COLOR_TOKENS = ['accent', 'accentBright', 'text', 'muted', 'card', 'surface', 'rule', 'dot', 'quiet', '#8085C9', '#A9ADE0'];

export interface EasingOption {
  value: Easing;
  labelKey: string;
}

export const EASING_OPTIONS: EasingOption[] = [
  { value: 'linear', labelKey: 'easing.linear' },
  { value: 'ease', labelKey: 'easing.ease' },
  { value: 'ease-in', labelKey: 'easing.easeIn' },
  { value: 'ease-out', labelKey: 'easing.easeOut' },
  { value: 'ease-in-out', labelKey: 'easing.easeInOut' },
  { value: 'cubic-bezier(0.16, 1, 0.3, 1)', labelKey: 'easing.smooth' },
  { value: 'cubic-bezier(0.2, 0.8, 0.2, 1)', labelKey: 'easing.spring' },
  { value: 'cubic-bezier(0.34, 1.56, 0.64, 1)', labelKey: 'easing.back' },
];

export function easingLabelKey(easing: Easing | undefined): string {
  if (!easing) return 'easing.linear';
  return EASING_OPTIONS.find((option) => option.value === easing)?.labelKey ?? 'easing.custom';
}

const NAMED_BEZIERS: Record<string, [number, number, number, number]> = {
  linear: [0, 0, 1, 1],
  ease: [0.25, 0.1, 0.25, 1],
  'ease-in': [0.42, 0, 1, 1],
  'ease-out': [0, 0, 0.58, 1],
  'ease-in-out': [0.42, 0, 0.58, 1],
};

export function bezierOf(easing: Easing | undefined): [number, number, number, number] {
  if (!easing) return [0, 0, 1, 1];
  if (NAMED_BEZIERS[easing]) return [...NAMED_BEZIERS[easing]!] as [number, number, number, number];
  const match = /^cubic-bezier\(\s*([^,]+),\s*([^,]+),\s*([^,]+),\s*([^)]+)\)$/.exec(easing);
  if (!match) return [0.25, 0.1, 0.25, 1];
  const values = [match[1]!, match[2]!, match[3]!, match[4]!].map((part) => Number(part)) as [number, number, number, number];
  return values.every(Number.isFinite) ? values : [0.25, 0.1, 0.25, 1];
}

export function bezierString(values: [number, number, number, number]): Easing {
  const round = (value: number, min: number, max: number) => Math.round(Math.min(max, Math.max(min, value)) * 100) / 100;
  const [x1, y1, x2, y2] = [round(values[0], 0, 1), round(values[1], -5, 5), round(values[2], 0, 1), round(values[3], -5, 5)];
  return `cubic-bezier(${x1}, ${y1}, ${x2}, ${y2})`;
}

export function isCustomBezier(easing: Easing | undefined): boolean {
  return Boolean(easing && easing.startsWith('cubic-bezier('));
}

export function timelineDurationOf(card: Pick<CardDoc, 'timeline' | 'layers'>): number {
  let max = 0;
  for (const layer of card.layers) {
    for (const track of layer.motion?.tracks ?? []) {
      for (const key of track.keys) max = Math.max(max, key.t);
    }
    for (const point of layer.motion?.path?.points ?? []) max = Math.max(max, point.t);
  }
  return Math.max(card.timeline?.duration ?? 3, max);
}

function numericProp(layer: Layer, key: string): number | undefined {
  const value = (layer.props as Record<string, unknown>)[key];
  return typeof value === 'number' && Number.isFinite(value) ? value : undefined;
}

/** Base values used when the first keyframe on an empty track is created. */
export function baseMotionValue(layer: Layer, property: MotionProperty): number | string {
  switch (property) {
    case 'opacity':
      return layer.opacity ?? 1;
    case 'x':
      return 0;
    case 'y':
      return 0;
    case 'scale':
      return 1;
    case 'rotate':
      return 0;
    case 'fill':
      return 'accent';
    case 'countUp':
      return numericProp(layer, 'value') ?? (layer.type === 'stat' || layer.type === 'tile' ? Number((layer.props as { value?: number | string }).value) || 0 : 0);
  }
}

export function clampMotionValue(layer: Layer, property: MotionProperty, value: number | string): number | string {
  if (property === 'fill') {
    const text = String(value).trim();
    return /^(?:[a-zA-Z][a-zA-Z0-9-]*|#(?:[0-9a-fA-F]{3}|[0-9a-fA-F]{4}|[0-9a-fA-F]{6}|[0-9a-fA-F]{8})|(?:rgb|rgba|hsl|hsla)\([^);]*\))$/.test(text) ? text : 'accent';
  }
  const numeric = typeof value === 'number' ? value : Number(value);
  if (!Number.isFinite(numeric)) return typeof baseMotionValue(layer, property) === 'number' ? (baseMotionValue(layer, property) as number) : 0;
  if (property === 'opacity') return Math.min(1, Math.max(0, numeric));
  if (property === 'scale') return Math.max(0.01, Math.min(20, numeric));
  if (property === 'countUp') return numeric;
  return Math.min(10000, Math.max(-10000, numeric));
}

export function currentTrackValue(layer: Layer, property: MotionProperty, time: number): number | string {
  const track = layer.motion?.tracks.find((candidate) => candidate.property === property);
  if (!track || track.keys.length === 0) return baseMotionValue(layer, property);
  return evaluateTrackValue(track, time);
}

export function roundTime(value: number): number {
  return Math.round(value * 1000) / 1000;
}

export function snapTime(time: number, duration: number, references: number[], threshold = 0.05): number {
  const clamped = Math.min(duration, Math.max(0, time));
  let best = Math.round(clamped / 0.05) * 0.05;
  let bestDistance = Math.abs(best - clamped);
  for (const reference of [0, duration, ...references]) {
    const distance = Math.abs(reference - clamped);
    if (distance <= threshold && distance < bestDistance) {
      best = reference;
      bestDistance = distance;
    }
  }
  return Math.round(Math.min(duration, Math.max(0, best)) * 1000) / 1000;
}

export function formatTime(seconds: number): string {
  return `${seconds.toFixed(2)}s`;
}

export function formatMotionValue(value: number | string): string {
  return typeof value === 'number' ? (Number.isInteger(value) ? String(value) : String(Math.round(value * 100) / 100)) : value;
}
