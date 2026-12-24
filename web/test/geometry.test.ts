import { describe, expect, it } from 'vitest';
import type { Layer } from '@nocturne/core';
import {
  computeMoveSnap,
  hitTestLayers,
  normalizeDegrees,
  normalizeRect,
  pointInLayer,
  rectIntersects,
  resizeRect,
  rotationFromPointer,
  selectionBounds,
  snapResizeRect,
} from '../src/editor/geometry';

const badge = (overrides: Partial<Layer> = {}): Layer =>
  ({ id: 'badge', type: 'badge', x: 100, y: 100, w: 100, h: 40, props: { label: 'x' }, ...overrides }) as Layer;

describe('geometry', () => {
  it('computes selection bounds across layers', () => {
    expect(selectionBounds([badge({ x: 10, y: 20, w: 30, h: 40 }), badge({ id: 'b', x: 100, y: 0, w: 50, h: 60 })])).toEqual({
      x: 10,
      y: 0,
      w: 140,
      h: 60,
    });
    expect(selectionBounds([])).toEqual({ x: 0, y: 0, w: 0, h: 0 });
  });

  it('resizes from every handle and respects minimum size', () => {
    const start = { x: 100, y: 100, w: 200, h: 100 };
    expect(resizeRect('se', start, 20, 10)).toEqual({ x: 100, y: 100, w: 220, h: 110 });
    expect(resizeRect('nw', start, 20, 10)).toEqual({ x: 120, y: 110, w: 180, h: 90 });
    expect(resizeRect('n', start, 0, 30)).toEqual({ x: 100, y: 130, w: 200, h: 70 });
    expect(resizeRect('e', start, -500, 0)).toEqual({ x: 100, y: 100, w: 16, h: 100 });
    expect(resizeRect('w', start, 500, 0)).toEqual({ x: 284, y: 100, w: 16, h: 100 });
  });

  it('keeps aspect ratio for corner handles with Shift', () => {
    const start = { x: 100, y: 100, w: 200, h: 100 };
    const grown = resizeRect('se', start, 50, 10, true);
    expect(grown.w / grown.h).toBeCloseTo(2, 5);
    expect(grown.x).toBe(100);
    expect(grown.y).toBe(100);
    const fromTopLeft = resizeRect('nw', start, -100, 10, true);
    expect(fromTopLeft.x + fromTopLeft.w).toBeCloseTo(300, 5);
    expect(fromTopLeft.y + fromTopLeft.h).toBeCloseTo(200, 5);
    expect(fromTopLeft.w / fromTopLeft.h).toBeCloseTo(2, 5);
  });

  it('snaps moves to canvas and sibling edges within the threshold', () => {
    const snap = computeMoveSnap({ x: 2, y: 50, w: 40, h: 20 }, [{ x: 300, y: 50, w: 100, h: 20 }], { width: 880, height: 400 }, 6);
    expect(snap.dx).toBe(-2);
    expect(snap.guides.some((guide) => guide.axis === 'x' && guide.position === 0)).toBe(true);

    const sibling = computeMoveSnap({ x: 255, y: 50, w: 40, h: 20 }, [{ x: 300, y: 50, w: 100, h: 20 }], { width: 880, height: 400 }, 6);
    expect(sibling.dx).toBe(5);
    expect(sibling.guides.some((guide) => guide.axis === 'x' && guide.position === 300)).toBe(true);

    const none = computeMoveSnap({ x: 150, y: 150, w: 40, h: 20 }, [], { width: 880, height: 400 }, 6);
    expect(none.dx).toBe(0);
    expect(none.dy).toBe(0);
    expect(none.guides).toEqual([]);
  });

  it('snaps resize edges and never shrinks below the minimum', () => {
    const snapped = snapResizeRect({ x: 100, y: 100, w: 197, h: 103 }, 'se', [{ x: 300, y: 100, w: 50, h: 50 }], { width: 880, height: 500 }, 6, 8);
    expect(snapped.rect).toEqual({ x: 100, y: 100, w: 200, h: 103 });
    expect(snapped.guides).toEqual([{ axis: 'x', position: 300 }]);
    const min = snapResizeRect({ x: 100, y: 100, w: 10, h: 50 }, 'w', [], { width: 880, height: 400 }, 100, 16);
    expect(min.rect.w).toBeGreaterThanOrEqual(16);
  });

  it('hits rotated layers and returns the topmost layer first', () => {
    const rotated = badge({ x: 100, y: 100, w: 200, h: 40, rotate: 90 });
    expect(pointInLayer(rotated, { x: 200, y: 110 })).toBe(true);
    expect(pointInLayer(rotated, { x: 200, y: 210 })).toBe(true);
    expect(pointInLayer(rotated, { x: 200, y: 230 })).toBe(false);
    expect(pointInLayer(rotated, { x: 110, y: 105 })).toBe(false);
    const top = badge({ id: 'top', x: 90, y: 90, w: 120, h: 60 });
    expect(hitTestLayers([top, rotated], { x: 200, y: 110 })?.id).toBe('top');
    expect(hitTestLayers([top, rotated], { x: 200, y: 110 }, (layer) => layer.id !== 'top')?.id).toBe('badge');
  });

  it('normalizes rotation angles and computes pointer rotation', () => {
    expect(normalizeDegrees(0)).toBe(0);
    expect(normalizeDegrees(190)).toBe(-170);
    expect(normalizeDegrees(-190)).toBe(170);
    expect(rotationFromPointer({ x: 0, y: 0 }, { x: 0, y: -10 })).toBe(0);
    expect(rotationFromPointer({ x: 0, y: 0 }, { x: 10, y: 0 })).toBe(90);
    expect(rotationFromPointer({ x: 0, y: 0 }, { x: 7, y: -9 }, true)).toBe(45);
  });

  it('normalizes marquee rectangles and tests intersection', () => {
    expect(normalizeRect({ x: 50, y: 40 }, { x: 10, y: 5 })).toEqual({ x: 10, y: 5, w: 40, h: 35 });
    expect(rectIntersects({ x: 0, y: 0, w: 10, h: 10 }, { x: 5, y: 5, w: 10, h: 10 })).toBe(true);
    expect(rectIntersects({ x: 0, y: 0, w: 10, h: 10 }, { x: 10, y: 0, w: 10, h: 10 })).toBe(false);
  });
});
