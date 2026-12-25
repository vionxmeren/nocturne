import { DOMParser } from '@xmldom/xmldom';
import { describe, expect, it } from 'vitest';
import { renderCard, renderCardPair } from '../src/renderCard.js';
import { parseCardDoc } from '../src/schema.js';
import { applyEasing, compileMotion, evaluateMotionPath } from '../src/timeline.js';
import type { CardDoc, LayerMotion } from '../src/types.js';

const pathMotion: LayerMotion = {
  tracks: [],
  path: {
    points: [
      { t: 0, x: 0, y: 0, ease: 'cubic-bezier(0.16, 1, 0.3, 1)' },
      { t: 1, x: 100, y: -40, ease: 'ease-in-out' },
      { t: 2, x: 20, y: 60 },
    ],
  },
};

function docWithMotion(motion: LayerMotion): CardDoc {
  return {
    version: 1,
    name: 'path-card',
    canvas: { width: 320, height: 200 },
    timeline: { duration: 2, loop: false },
    layers: [{ id: 'badge', type: 'badge', x: 40, y: 80, w: 120, h: 28, props: { label: 'Path' }, motion }],
  };
}

function parseSvg(svg: string) {
  const errors: string[] = [];
  const parser = new DOMParser({
    errorHandler: {
      warning: (message: string) => errors.push(message),
      error: (message: string) => errors.push(message),
      fatalError: (message: string) => errors.push(message),
    },
  });
  return { document: parser.parseFromString(svg, 'image/svg+xml'), errors };
}

describe('motion paths and custom curves', () => {
  it('evaluates path segments with per-point easing', () => {
    expect(evaluateMotionPath(pathMotion.path, 0)).toEqual({ x: 0, y: 0 });
    expect(evaluateMotionPath(pathMotion.path, 2)).toEqual({ x: 20, y: 60 });
    const mid = evaluateMotionPath(pathMotion.path, 0.5);
    expect(mid.x).toBeGreaterThan(50);
    expect(mid.x).toBeLessThan(100);
    expect(mid.y).toBeLessThan(0);
    expect(evaluateMotionPath(undefined, 1)).toEqual({ x: 0, y: 0 });
  });

  it('compiles paths to sampled translate keyframes and static twins', () => {
    const compiled = compileMotion(pathMotion, { duration: 2, loop: false, prefix: 'n-test', layerId: 'badge' });
    expect(compiled.wrappers.map((wrapper) => wrapper.property)).toContain('path');
    expect(compiled.css).toContain('n-test-badge-path-kf');
    expect(compiled.css).toContain('@media (prefers-reduced-motion: reduce)');
    const staticCompiled = compileMotion(pathMotion, { duration: 2, loop: false, static: true, prefix: 'n-test', layerId: 'badge' });
    expect(staticCompiled.css).toBe('');
    expect(staticCompiled.wrappers.find((wrapper) => wrapper.property === 'path')?.baseStyle).toBe('transform: translate(20px, 60px)');
  });

  it('renders paths and custom cubic-bezier easing deterministically in both themes', () => {
    const doc = docWithMotion(pathMotion);
    const svg = renderCard(doc);
    const { errors } = parseSvg(svg);
    expect(errors).toEqual([]);
    expect(svg).toContain('badge-path-kf');
    expect(svg).toContain('translate(');
    expect(renderCard(doc)).toBe(svg);
    const still = renderCard(doc, { static: true });
    expect(still).not.toContain('@keyframes');
    expect(still).not.toContain('animation:');
    expect(still).toContain('transform: translate(20px, 60px)');
    const pair = renderCardPair(doc);
    const strip = (value: string) => value.replace(/#[0-9a-fA-F]{6}/g, '#COLOR');
    expect(strip(pair.paper)).toBe(strip(pair.dusk));
    expect(applyEasing('cubic-bezier(0.16, 1, 0.3, 1)', 0.5)).toBeGreaterThan(0.5);
  });

  it('validates path points and empty motion', () => {
    expect(parseCardDoc(docWithMotion(pathMotion)).layers).toHaveLength(1);
    expect(() => parseCardDoc(docWithMotion({ tracks: [] }))).toThrow(/at least one track or a path/);
    expect(() =>
      parseCardDoc({
        ...docWithMotion(pathMotion),
        layers: [{ ...docWithMotion(pathMotion).layers[0]!, motion: { tracks: [], path: { points: [{ t: 1, x: 0, y: 0 }, { t: 0, x: 1, y: 1 }] } } }],
      }),
    ).toThrow(/ordered/);
    expect(() => parseCardDoc(docWithMotion({ tracks: [], path: { points: [{ t: 0, x: 0, y: 0 }] } }))).toThrow();
    expect(() =>
      parseCardDoc({
        ...docWithMotion(pathMotion),
        timeline: { duration: 1 },
      }),
    ).toThrow(/duration/);
  });
});
