import { describe, expect, it } from 'vitest';
import { applyMotionPreset, createMotionPreset, isMotionPresetName, MOTION_PRESET_NAMES, presetTracksWithin } from '../src/presets.js';
import { parseCardDoc } from '../src/schema.js';
import type { CardDoc } from '../src/types.js';

describe('motion presets', () => {
  it('builds schema-valid tracks for every preset', () => {
    for (const name of MOTION_PRESET_NAMES) {
      const motion = createMotionPreset(name, { start: 0.2, duration: 0.8 });
      const doc: CardDoc = {
        version: 1,
        name: 'preset',
        canvas: { width: 320, height: 200 },
        timeline: { duration: 2, loop: false },
        layers: [{ id: 'badge', type: 'badge', x: 20, y: 20, w: 120, h: 28, props: { label: 'x' }, motion }],
      };
      expect(() => parseCardDoc(doc), name).not.toThrow();
      for (const track of motion.tracks) {
        for (const key of track.keys) {
          expect(key.t).toBeGreaterThanOrEqual(0.2);
          expect(key.t).toBeLessThanOrEqual(1);
        }
      }
    }
    expect(isMotionPresetName('rise')).toBe(true);
    expect(isMotionPresetName('nope')).toBe(false);
  });

  it('preserves fill and countUp tracks when a preset is applied', () => {
    const existing = {
      tracks: [
        { property: 'opacity' as const, keys: [{ t: 0, v: 0.2 }, { t: 1, v: 1 }] },
        { property: 'fill' as const, keys: [{ t: 0, v: 'accent' }, { t: 1, v: 'accentBright' }] },
        { property: 'countUp' as const, keys: [{ t: 0, v: 0, ease: 'ease-out' as const }, { t: 1, v: 120 }] },
      ],
    };
    const next = applyMotionPreset(existing, 'pop', { start: 0.1, duration: 0.7 });
    expect(next.tracks.map((track) => track.property).sort()).toEqual(['countUp', 'fill', 'opacity', 'scale']);
    expect(next.tracks.find((track) => track.property === 'fill')).toEqual(existing.tracks[1]);
    expect(next.tracks.find((track) => track.property === 'opacity')?.keys[0]?.v).toBe(0);
  });

  it('clamps preset tracks to the timeline duration', () => {
    const tracks = presetTracksWithin('tilein', 0.9, 0.3, 1.0);
    expect(tracks.length).toBeGreaterThan(0);
    for (const track of tracks) {
      for (const key of track.keys) expect(key.t).toBeLessThanOrEqual(1.0);
      for (let index = 1; index < track.keys.length; index += 1) {
        expect(track.keys[index]!.t).toBeGreaterThan(track.keys[index - 1]!.t);
      }
    }
  });
});
