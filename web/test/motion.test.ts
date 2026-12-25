import { describe, expect, it } from 'vitest';
import type { CardDoc, Layer } from '@nocturne/core';
import {
  EASING_OPTIONS,
  FILL_COLOR_TOKENS,
  MOTION_PROPERTIES,
  baseMotionValue,
  bezierOf,
  bezierString,
  clampMotionValue,
  currentTrackValue,
  easingLabelKey,
  formatMotionValue,
  formatTime,
  roundTime,
  snapTime,
  timelineDurationOf,
} from '../src/editor/motion';

function badgeLayer(): Layer {
  return { id: 'badge', type: 'badge', x: 0, y: 0, w: 100, h: 28, props: { label: 'Badge' }, z: 1 };
}

describe('timeline motion helpers', () => {
  it('covers every motion property and easing option', () => {
    expect(MOTION_PROPERTIES).toEqual(['opacity', 'x', 'y', 'scale', 'rotate', 'fill', 'countUp']);
    expect(EASING_OPTIONS.map((option) => option.value)).toContain('linear');
    expect(EASING_OPTIONS.map((option) => option.value)).toContain('cubic-bezier(0.34, 1.56, 0.64, 1)');
    expect(easingLabelKey(undefined)).toBe('easing.linear');
    expect(easingLabelKey('ease-out')).toBe('easing.easeOut');
    expect(easingLabelKey('cubic-bezier(0.16, 1, 0.3, 1)')).toBe('easing.smooth');
    expect(easingLabelKey('cubic-bezier(0.1, 0.2, 0.3, 0.4)' as never)).toBe('easing.custom');
    expect(bezierOf('ease-out')).toEqual([0, 0, 0.58, 1]);
    expect(bezierOf('cubic-bezier(0.16, 1, 0.3, 1)')).toEqual([0.16, 1, 0.3, 1]);
    expect(bezierString([0.16, 1, 0.3, 1])).toBe('cubic-bezier(0.16, 1, 0.3, 1)');
    expect(bezierString([2, 9, -1, -9])).toBe('cubic-bezier(1, 5, 0, -5)');
    expect(FILL_COLOR_TOKENS).toContain('accent');
    expect(FILL_COLOR_TOKENS).toContain('text');
  });

  it('snaps times to the 0.05s grid, playhead and other keys', () => {
    expect(snapTime(0.52, 3, [])).toBe(0.5);
    expect(snapTime(0.126, 3, [])).toBe(0.15);
    expect(snapTime(0.512, 3, [1.22], 0.05)).toBe(0.5);
    expect(snapTime(1.232, 3, [1.22], 0.05)).toBe(1.22);
    expect(snapTime(2.997, 3, [1.22], 0.05)).toBe(3);
    expect(snapTime(-2, 3, [])).toBe(0);
    expect(snapTime(99, 3, [])).toBe(3);
    expect(roundTime(1.23456)).toBe(1.235);
  });

  it('clamps motion values to schema limits', () => {
    const badge = badgeLayer();
    expect(baseMotionValue(badge, 'opacity')).toBe(1);
    expect(baseMotionValue(badge, 'scale')).toBe(1);
    expect(baseMotionValue(badge, 'fill')).toBe('accent');
    expect(clampMotionValue(badge, 'opacity', 4)).toBe(1);
    expect(clampMotionValue(badge, 'opacity', -1)).toBe(0);
    expect(clampMotionValue(badge, 'scale', 0)).toBe(0.01);
    expect(clampMotionValue(badge, 'scale', 99)).toBe(20);
    expect(clampMotionValue(badge, 'x', 'not a number')).toBe(0);
    expect(clampMotionValue(badge, 'x', 99999)).toBe(10000);
    expect(clampMotionValue(badge, 'fill', '#ff00aa')).toBe('#ff00aa');
    expect(clampMotionValue(badge, 'fill', 'url(javascript:alert(1))')).toBe('accent');
  });

  it('reads base and animated values and formats display strings', () => {
    const badge: Layer = {
      ...badgeLayer(),
      motion: { tracks: [{ property: 'opacity', keys: [{ t: 0, v: 0 }, { t: 1, v: 1 }] }] },
    };
    expect(currentTrackValue(badge, 'opacity', 0.5)).toBe(0.5);
    expect(currentTrackValue(badge, 'scale', 0.5)).toBe(1);
    const doc: CardDoc = {
      version: 1,
      name: 'timing',
      canvas: { width: 320, height: 180 },
      timeline: { duration: 2, loop: false },
      layers: [
        { ...badge, id: 'badge', motion: { tracks: [{ property: 'opacity', keys: [{ t: 0, v: 1 }, { t: 2.5, v: 0 }] }] } },
      ],
    };
    expect(timelineDurationOf(doc)).toBe(2.5);
    const pathDoc: CardDoc = {
      ...doc,
      timeline: { duration: 2, loop: false },
      layers: [{ ...badge, motion: { tracks: [], path: { points: [{ t: 0, x: 0, y: 0 }, { t: 3.5, x: 40, y: -20 }] } } }],
    };
    expect(timelineDurationOf(pathDoc)).toBe(3.5);
    expect(timelineDurationOf({ ...doc, timeline: { duration: 6, loop: true } })).toBe(6);
    expect(formatTime(1.234)).toBe('1.23s');
    expect(formatMotionValue(0.5)).toBe('0.5');
    expect(formatMotionValue(3)).toBe('3');
    expect(formatMotionValue('accent')).toBe('accent');
  });
});
