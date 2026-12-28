import { describe, expect, it } from 'vitest';
import {
  applyEasing,
  compileCountUp,
  compileMotion,
  evaluateNumericTrack,
  evaluateTrackValue,
  wrapWithMotion,
} from '../src/timeline.js';
import type { LayerMotion } from '../src/types.js';

const motion: LayerMotion = {
  tracks: [
    { property: 'opacity', keys: [{ t: 0, v: 0, ease: 'ease-out' }, { t: 0.6, v: 1 }] },
    { property: 'x', keys: [{ t: 0, v: -12, ease: 'linear' }, { t: 0.6, v: 0 }] },
    { property: 'y', keys: [{ t: 0, v: 16, ease: 'ease-out' }, { t: 0.6, v: 0 }] },
    { property: 'scale', keys: [{ t: 0.2, v: 0.9, ease: 'cubic-bezier(0.2, 0.8, 0.2, 1)' }, { t: 0.8, v: 1 }] },
    { property: 'rotate', keys: [{ t: 0, v: -4, ease: 'ease-in-out' }, { t: 0.6, v: 0 }] },
    { property: 'fill', keys: [{ t: 0, v: 'accent' }, { t: 0.6, v: 'accentBright' }] },
    { property: 'countUp', keys: [{ t: 0, v: 0, ease: 'ease-out' }, { t: 1, v: 120 }] },
  ],
};

describe('timeline compiler', () => {
  it('compiles tracks to CSS keyframes, loops, transforms and SMIL samples', () => {
    const compiled = compileMotion(motion, { duration: 2, loop: true, prefix: 'n-test', layerId: 'hero' });
    expect(compiled).toMatchSnapshot();
    expect(compiled.wrappers.map((wrapper) => wrapper.property)).toEqual(['fill', 'opacity', 'x', 'y', 'scale', 'rotate']);
    expect(compiled.css).toContain('animation: n-test-hero-opacity-kf 2s linear 0s infinite both;');
    const sized = compileMotion(motion, { duration: 2, loop: false, prefix: 'n-test', layerId: 'hero', width: 320, height: 180 });
    expect(sized.css).toContain('transform-origin: 160px 90px; transform-box: view-box;');
    expect(sized.css).not.toContain('transform-box: fill-box;');
    expect(compiled.css).toContain('animation-timing-function: ease-out;');
    expect(compiled.css).toContain('cubic-bezier(0.2, 0.8, 0.2, 1)');
    expect(compiled.css).toContain('transform-origin: center; transform-box: fill-box;');
    expect(compiled.css).toContain('@media (prefers-reduced-motion: reduce)');
    expect(compiled.countUp?.frames).toHaveLength(25);
    expect(compiled.countUp?.smil).toContain('<set begin="2s" to="120"/>');
  });

  it('compiles a single-pass entrance with loop off', () => {
    const compiled = compileMotion(
      { tracks: [{ property: 'opacity', keys: [{ t: 0, v: 0, ease: 'ease-out' }, { t: 0.75, v: 1 }] }] },
      { duration: 4.2, loop: false, prefix: 'n-test', layerId: 'identity' },
    );
    expect(compiled.css).toContain('animation: n-test-identity-opacity-kf 4.2s linear 0s 1 both;');
    expect(compiled.css).toMatch(/17\.8571% \{ opacity: 1; \}/);
  });

  it('honours an explicit track loop even when the timeline loop is off', () => {
    const compiled = compileMotion(
      {
        tracks: [
          { property: 'rotate', keys: [{ t: 0, v: 0, ease: 'linear' }, { t: 1, v: 360 }], loop: true },
          { property: 'opacity', keys: [{ t: 0, v: 0, ease: 'ease-out' }, { t: 0.5, v: 1 }] },
        ],
      },
      { duration: 2, loop: false, prefix: 'n-test', layerId: 'badge' },
    );
    expect(compiled.css).toContain('animation: n-test-badge-rotate-kf 2s linear 0s infinite both;');
    expect(compiled.css).toContain('animation: n-test-badge-opacity-kf 2s linear 0s 1 both;');
    const still = compileMotion(
      { tracks: [{ property: 'rotate', keys: [{ t: 0, v: 0, ease: 'linear' }, { t: 1, v: 360 }], loop: true }] },
      { duration: 2, loop: false, static: true, prefix: 'n-test', layerId: 'badge' },
    );
    expect(still.css).toBe('');
    expect(still.wrappers[0]?.baseStyle).toBe('transform: rotate(360deg)');
  });

  it('uses the final state as the base style in static mode', () => {
    const compiled = compileMotion(motion, { duration: 2, loop: true, static: true, prefix: 'n-test', layerId: 'hero' });
    expect(compiled.css).toBe('');
    expect(compiled.wrappers.find((wrapper) => wrapper.property === 'opacity')?.baseStyle).toBe('opacity: 1');
    expect(compiled.wrappers.find((wrapper) => wrapper.property === 'fill')?.baseStyle).toBe('color: accentBright');
    expect(compiled.countUp).toEqual({ frames: [], finalValue: 120, smil: '' });
  });

  it('wraps content in deterministic nested groups', () => {
    const compiled = compileMotion(motion, { duration: 2, loop: false, prefix: 'n-test', layerId: 'hero' });
    const markup = wrapWithMotion('<rect/>', compiled);
    expect(markup).toMatchSnapshot();
    expect(markup.indexOf('n-test-hero-fill')).toBeLessThan(markup.indexOf('n-test-hero-opacity'));
    expect(markup.indexOf('n-test-hero-opacity')).toBeLessThan(markup.indexOf('n-test-hero-rotate'));
  });

  it('samples countUp frames at a fixed rate', () => {
    const countUp = compileCountUp(
      { property: 'countUp', keys: [{ t: 0, v: 0, ease: 'linear' }, { t: 1, v: 12 }] },
      { duration: 1, fps: 12 },
    );
    expect(countUp.finalValue).toBe(12);
    expect(countUp.frames.map((frame) => frame.v)).toEqual([0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12]);
    expect(countUp.smil).toMatchSnapshot();
    expect(() => compileCountUp(motion.tracks[6]!, { duration: 1, fps: 30 })).toThrow(/between 12 and 24 fps/);
  });

  it('evaluates easing presets and track segments', () => {
    expect(applyEasing('linear', 0.4)).toBe(0.4);
    expect(applyEasing('ease-out', 0.5)).toBeGreaterThan(0.5);
    expect(applyEasing('ease-in', 0.5)).toBeLessThan(0.5);
    expect(applyEasing('ease-in-out', 0.5)).toBeCloseTo(0.5, 4);
    const track = { property: 'x' as const, keys: [{ t: 1, v: 10, ease: 'linear' as const }, { t: 3, v: 30 }] };
    expect(evaluateNumericTrack(track, 0)).toBe(10);
    expect(evaluateNumericTrack(track, 2)).toBe(20);
    expect(evaluateNumericTrack(track, 5)).toBe(30);
    const fillTrack = { property: 'fill' as const, keys: [{ t: 0, v: 'accent' }, { t: 1, v: 'text' }] };
    expect(evaluateTrackValue(fillTrack, 0.2)).toBe('accent');
    expect(evaluateTrackValue(fillTrack, 1)).toBe('text');
  });
});
