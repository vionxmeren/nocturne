import type { Layer } from '@nocturne/core';
import type { Guide } from './store';

export interface Point {
  x: number;
  y: number;
}

export interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

export type ResizeHandle = 'nw' | 'n' | 'ne' | 'e' | 'se' | 's' | 'sw' | 'w';

export const RESIZE_HANDLES: ResizeHandle[] = ['nw', 'n', 'ne', 'e', 'se', 's', 'sw', 'w'];

export function rectOfLayer(layer: Layer): Rect {
  return { x: layer.x, y: layer.y, w: layer.w, h: layer.h };
}

export function selectionBounds(layers: Layer[]): Rect {
  if (layers.length === 0) return { x: 0, y: 0, w: 0, h: 0 };
  const left = Math.min(...layers.map((layer) => layer.x));
  const top = Math.min(...layers.map((layer) => layer.y));
  const right = Math.max(...layers.map((layer) => layer.x + layer.w));
  const bottom = Math.max(...layers.map((layer) => layer.y + layer.h));
  return { x: left, y: top, w: right - left, h: bottom - top };
}

export function layerCenter(layer: Pick<Layer, 'x' | 'y' | 'w' | 'h'>): Point {
  return { x: layer.x + layer.w / 2, y: layer.y + layer.h / 2 };
}

export function rotateVector(x: number, y: number, degrees: number): Point {
  const radians = (degrees * Math.PI) / 180;
  const cos = Math.cos(radians);
  const sin = Math.sin(radians);
  return { x: x * cos - y * sin, y: x * sin + y * cos };
}

export function inverseRotateVector(x: number, y: number, degrees: number): Point {
  const radians = (degrees * Math.PI) / 180;
  const cos = Math.cos(radians);
  const sin = Math.sin(radians);
  return { x: x * cos + y * sin, y: -x * sin + y * cos };
}

/** Rotation-aware point test in layer-local coordinates. */
export function pointInLayer(layer: Layer, point: Point): boolean {
  const center = layerCenter(layer);
  const dx = point.x - center.x;
  const dy = point.y - center.y;
  const local = inverseRotateVector(dx, dy, layer.rotate ?? 0);
  return Math.abs(local.x) <= layer.w / 2 && Math.abs(local.y) <= layer.h / 2;
}

/** Expects layers ordered topmost first. */
export function hitTestLayers(layers: Layer[], point: Point, filter?: (layer: Layer) => boolean): Layer | null {
  for (const layer of layers) {
    if (filter && !filter(layer)) continue;
    if (pointInLayer(layer, point)) return layer;
  }
  return null;
}

function nearestSnap(lines: number[], targets: number[], threshold: number): { delta: number; target: number } | null {
  let best: { delta: number; target: number } | null = null;
  for (const line of lines) {
    for (const target of targets) {
      const delta = target - line;
      if (Math.abs(delta) <= threshold && (!best || Math.abs(delta) < Math.abs(best.delta))) {
        best = { delta, target };
      }
    }
  }
  return best;
}

function edgeTargets(rects: Rect[]): { x: number[]; y: number[] } {
  const x: number[] = [];
  const y: number[] = [];
  for (const rect of rects) {
    x.push(rect.x, rect.x + rect.w / 2, rect.x + rect.w);
    y.push(rect.y, rect.y + rect.h / 2, rect.y + rect.h);
  }
  return { x, y };
}

export function computeMoveSnap(
  bounds: Rect,
  siblingRects: Rect[],
  canvas: { width: number; height: number },
  threshold = 6,
): { dx: number; dy: number; guides: Guide[] } {
  const sibling = edgeTargets(siblingRects);
  const xTargets = [0, canvas.width / 2, canvas.width, ...sibling.x];
  const yTargets = [0, canvas.height / 2, canvas.height, ...sibling.y];
  const movingX = [bounds.x, bounds.x + bounds.w / 2, bounds.x + bounds.w];
  const movingY = [bounds.y, bounds.y + bounds.h / 2, bounds.y + bounds.h];
  const snapX = nearestSnap(movingX, xTargets, threshold);
  const snapY = nearestSnap(movingY, yTargets, threshold);
  const guides: Guide[] = [];
  if (snapX) guides.push({ axis: 'x', position: snapX.target });
  if (snapY) guides.push({ axis: 'y', position: snapY.target });
  return { dx: snapX?.delta ?? 0, dy: snapY?.delta ?? 0, guides };
}

export function isCornerHandle(handle: ResizeHandle): boolean {
  return handle === 'nw' || handle === 'ne' || handle === 'se' || handle === 'sw';
}

export function resizeRect(
  handle: ResizeHandle,
  start: Rect,
  dx: number,
  dy: number,
  keepAspect = false,
  minSize = 16,
): Rect {
  if (keepAspect && isCornerHandle(handle)) {
    const scaleX = (start.w + (handle.includes('e') ? dx : -dx)) / start.w;
    const scaleY = (start.h + (handle.includes('s') ? dy : -dy)) / start.h;
    let scale = Math.abs(scaleX - 1) >= Math.abs(scaleY - 1) ? scaleX : scaleY;
    const minScale = Math.max(minSize / start.w, minSize / start.h);
    scale = Math.max(minScale, scale);
    const w = start.w * scale;
    const h = start.h * scale;
    const x = handle.includes('w') ? start.x + start.w - w : start.x;
    const y = handle.includes('n') ? start.y + start.h - h : start.y;
    return { x, y, w, h };
  }

  let left = start.x;
  let top = start.y;
  let right = start.x + start.w;
  let bottom = start.y + start.h;

  if (handle.includes('w')) left = start.x + dx;
  if (handle.includes('e')) right = start.x + start.w + dx;
  if (handle.includes('n')) top = start.y + dy;
  if (handle.includes('s')) bottom = start.y + start.h + dy;

  if (right - left < minSize) {
    if (handle.includes('w')) left = right - minSize;
    else right = left + minSize;
  }
  if (bottom - top < minSize) {
    if (handle.includes('n')) top = bottom - minSize;
    else bottom = top + minSize;
  }
  return { x: left, y: top, w: right - left, h: bottom - top };
}

export function snapResizeRect(
  rect: Rect,
  handle: ResizeHandle,
  siblingRects: Rect[],
  canvas: { width: number; height: number },
  threshold = 6,
  minSize = 16,
): { rect: Rect; guides: Guide[] } {
  const sibling = edgeTargets(siblingRects);
  const xTargets = [0, canvas.width / 2, canvas.width, ...sibling.x];
  const yTargets = [0, canvas.height / 2, canvas.height, ...sibling.y];
  const next: Rect = { ...rect };
  const guides: Guide[] = [];

  if (handle.includes('e')) {
    const snap = nearestSnap([next.x + next.w], xTargets, threshold);
    if (snap && next.x + next.w + snap.delta - next.x >= minSize) {
      next.w += snap.delta;
      guides.push({ axis: 'x', position: snap.target });
    }
  } else if (handle.includes('w')) {
    const snap = nearestSnap([next.x], xTargets, threshold);
    if (snap) {
      const right = next.x + next.w;
      const newX = next.x + snap.delta;
      if (right - newX >= minSize) {
        next.x = newX;
        next.w = right - newX;
        guides.push({ axis: 'x', position: snap.target });
      }
    }
  }

  if (handle.includes('s')) {
    const snap = nearestSnap([next.y + next.h], yTargets, threshold);
    if (snap && next.y + next.h + snap.delta - next.y >= minSize) {
      next.h += snap.delta;
      guides.push({ axis: 'y', position: snap.target });
    }
  } else if (handle.includes('n')) {
    const snap = nearestSnap([next.y], yTargets, threshold);
    if (snap) {
      const bottom = next.y + next.h;
      const newY = next.y + snap.delta;
      if (bottom - newY >= minSize) {
        next.y = newY;
        next.h = bottom - newY;
        guides.push({ axis: 'y', position: snap.target });
      }
    }
  }

  return { rect: next, guides };
}

export function normalizeDegrees(value: number): number {
  if (!Number.isFinite(value)) return 0;
  let next = value % 360;
  if (next > 180) next -= 360;
  if (next <= -180) next += 360;
  return Math.round(next * 100) / 100;
}

export function rotationFromPointer(center: Point, pointer: Point, snapTo15 = false): number {
  const angle = (Math.atan2(pointer.y - center.y, pointer.x - center.x) * 180) / Math.PI + 90;
  if (snapTo15) return normalizeDegrees(Math.round(angle / 15) * 15);
  return normalizeDegrees(angle);
}

export function rectIntersects(a: Rect, b: Rect): boolean {
  return a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
}

export function normalizeRect(a: Point, b: Point): Rect {
  const x = Math.min(a.x, b.x);
  const y = Math.min(a.y, b.y);
  return { x, y, w: Math.abs(a.x - b.x), h: Math.abs(a.y - b.y) };
}

export function handlePoint(rect: Rect, handle: ResizeHandle): Point {
  const centerX = rect.x + rect.w / 2;
  const centerY = rect.y + rect.h / 2;
  if (handle === 'nw') return { x: rect.x, y: rect.y };
  if (handle === 'n') return { x: centerX, y: rect.y };
  if (handle === 'ne') return { x: rect.x + rect.w, y: rect.y };
  if (handle === 'e') return { x: rect.x + rect.w, y: centerY };
  if (handle === 'se') return { x: rect.x + rect.w, y: rect.y + rect.h };
  if (handle === 's') return { x: centerX, y: rect.y + rect.h };
  if (handle === 'sw') return { x: rect.x, y: rect.y + rect.h };
  return { x: rect.x, y: centerY };
}

export function roundRect(rect: Rect): Rect {
  return {
    x: Math.round(rect.x * 100) / 100,
    y: Math.round(rect.y * 100) / 100,
    w: Math.round(rect.w * 100) / 100,
    h: Math.round(rect.h * 100) / 100,
  };
}
