import type { Easing, Keyframe, LayerMotion, MotionProperty, MotionTrack } from './types.js';

export const MOTION_PRESET_NAMES = [
  'rise',
  'fade',
  'grow',
  'pop',
  'tilein',
  'slidein',
  'arrowin',
  'roll',
  'sheen',
  'ring',
  'marquee',
] as const;

export type MotionPresetName = (typeof MOTION_PRESET_NAMES)[number];

export interface PresetTiming {
  /** Seconds from the start of the timeline where the preset begins. Default 0. */
  start?: number;
  /** Length of the preset in seconds. Default 0.8. */
  duration?: number;
}

export const PRESET_PROPERTIES: MotionProperty[] = ['opacity', 'x', 'y', 'scale', 'rotate', 'fill', 'countUp'];

const EASE_OUT: Easing = 'ease-out';
const EASE_IN_OUT: Easing = 'ease-in-out';
const SPRING: Easing = 'cubic-bezier(0.2, 0.8, 0.2, 1)';

function roundTime(value: number): number {
  return Math.round(Math.max(0, Math.min(120, value)) * 1000) / 1000;
}

function track(
  property: MotionProperty,
  keys: Array<{ t: number; v: number | string; ease?: Easing }>,
  start: number,
  loop = false,
): MotionTrack {
  const next: MotionTrack = {
    property,
    keys: keys.map((key) => {
      const frame: Keyframe = { t: roundTime(start + key.t), v: key.v };
      if (key.ease) frame.ease = key.ease;
      return frame;
    }),
  };
  if (loop) next.loop = true;
  return next;
}

/**
 * Builds the keyframe tracks for one of the shipped motion presets. Times are
 * relative to `start`; values are local to the layer (x/y are offsets from the
 * base layout, which is how the timeline compiler applies them).
 */
export function createMotionPreset(name: MotionPresetName, timing: PresetTiming = {}): LayerMotion {
  const start = Math.max(0, timing.start ?? 0);
  const d = Math.max(0.08, timing.duration ?? 0.8);
  const opacity = (from: number, to: number, ease: Easing = EASE_OUT, end = d): MotionTrack =>
    track('opacity', [{ t: 0, v: from, ease }, { t: end, v: to }], start);

  switch (name) {
    case 'rise':
      return {
        tracks: [
          opacity(0, 1),
          track('y', [{ t: 0, v: 14, ease: EASE_OUT }, { t: d, v: 0 }], start),
        ],
      };
    case 'fade':
      return { tracks: [opacity(0, 1)] };
    case 'grow':
      return {
        tracks: [
          opacity(0, 1),
          track('scale', [{ t: 0, v: 0.92, ease: EASE_OUT }, { t: d, v: 1 }], start),
        ],
      };
    case 'pop':
      return {
        tracks: [
          opacity(0, 1, EASE_OUT, d * 0.55),
          track('scale', [{ t: 0, v: 0.72, ease: SPRING }, { t: d * 0.62, v: 1.06, ease: EASE_IN_OUT }, { t: d, v: 1 }], start),
        ],
      };
    case 'tilein':
      return {
        tracks: [
          opacity(0, 1),
          track('y', [{ t: 0, v: 22, ease: SPRING }, { t: d, v: 0 }], start),
          track('scale', [{ t: 0, v: 0.92, ease: SPRING }, { t: d, v: 1 }], start),
        ],
      };
    case 'slidein':
      return {
        tracks: [
          opacity(0, 1),
          track('x', [{ t: 0, v: -18, ease: EASE_OUT }, { t: d, v: 0 }], start),
        ],
      };
    case 'arrowin':
      return {
        tracks: [
          opacity(0, 1, EASE_OUT, d * 0.8),
          track('x', [{ t: 0, v: -14, ease: EASE_OUT }, { t: d * 0.8, v: 0 }], start),
        ],
      };
    case 'roll':
      return {
        tracks: [
          opacity(0, 1),
          track('rotate', [{ t: 0, v: -12, ease: SPRING }, { t: d, v: 0 }], start),
        ],
      };
    case 'sheen':
      return {
        tracks: [
          track('opacity', [{ t: 0, v: 0.55, ease: EASE_IN_OUT }, { t: d / 2, v: 1, ease: EASE_IN_OUT }, { t: d, v: 0.55 }], start),
        ],
      };
    case 'ring':
      return {
        tracks: [
          track('rotate', [{ t: 0, v: 0, ease: 'linear' }, { t: d, v: 360 }], start, true),
          track('scale', [{ t: 0, v: 0.96, ease: EASE_IN_OUT }, { t: d / 2, v: 1.03, ease: EASE_IN_OUT }, { t: d, v: 0.96 }], start, true),
        ],
      };
    case 'marquee':
      return {
        tracks: [
          track('x', [{ t: 0, v: -16, ease: 'linear' }, { t: d, v: 16 }], start, true),
          track('y', [{ t: 0, v: 0, ease: EASE_IN_OUT }, { t: d / 2, v: -4, ease: EASE_IN_OUT }, { t: d, v: 0 }], start, true),
        ],
      };
  }
}

/**
 * Returns a preset's tracks starting at 0, shifted by delay and clamped to fit
 * `timelineDuration`. Used by the starter generator and remix.
 */
export function presetTracksWithin(name: MotionPresetName, duration: number, delay = 0, timelineDuration = Number.POSITIVE_INFINITY): MotionTrack[] {
  const maxEnd = Math.max(0.1, Math.min(duration + delay, Number.isFinite(timelineDuration) ? timelineDuration : Number.POSITIVE_INFINITY));
  const actualDuration = Math.max(0.08, maxEnd - delay);
  const motion = createMotionPreset(name, { start: delay, duration: actualDuration });
  return motion.tracks
    .map((item) => ({
      ...item,
      keys: item.keys
        .map((key) => ({ ...key, t: roundTime(Math.min(key.t, Number.isFinite(timelineDuration) ? timelineDuration : key.t)) }))
        .filter((key, index, list) => index === 0 || key.t > list[index - 1]!.t),
    }))
    .filter((item) => item.keys.length > 0);
}

/**
 * Applies a preset to a layer's motion. Transform and opacity tracks are
 * replaced; data-driven `fill` and `countUp` tracks are preserved so restyling
 * or remixing never loses counters or color transitions.
 */
export function applyMotionPreset(existing: LayerMotion | undefined, name: MotionPresetName, timing: PresetTiming = {}): LayerMotion {
  const preset = createMotionPreset(name, timing);
  const kept = (existing?.tracks ?? []).filter((item) => item.property === 'fill' || item.property === 'countUp');
  const replaced = new Set(preset.tracks.map((item) => item.property));
  const merged = [
    ...kept.filter((item) => !replaced.has(item.property)),
    ...preset.tracks,
  ];
  return { tracks: merged };
}

export function isMotionPresetName(value: unknown): value is MotionPresetName {
  return typeof value === 'string' && (MOTION_PRESET_NAMES as readonly string[]).includes(value);
}
