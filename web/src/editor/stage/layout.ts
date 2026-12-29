/**
 * Pure stage layout math. Everything here works in stage-local CSS pixels so
 * the floating controls can be placed and tested without a layout engine.
 */

export interface Point {
  x: number;
  y: number;
}

export interface Size {
  width: number;
  height: number;
}

/** Axis-aligned box in viewport or stage-local coordinates. */
export interface Box {
  left: number;
  top: number;
  width: number;
  height: number;
}

/** Edges in viewport or stage-local coordinates. */
export interface Bounds {
  left: number;
  top: number;
  right: number;
  bottom: number;
}

export function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

export function boxesOverlap(a: Bounds, b: Bounds): boolean {
  return a.left < b.right && a.right > b.left && a.top < b.bottom && a.bottom > b.top;
}

export function overlapArea(a: Bounds, b: Bounds): number {
  const width = Math.min(a.right, b.right) - Math.max(a.left, b.left);
  const height = Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top);
  return width > 0 && height > 0 ? width * height : 0;
}

export function boundsOfBox(box: Box): Bounds {
  return { left: box.left, top: box.top, right: box.left + box.width, bottom: box.top + box.height };
}

export function boxFromBounds(bounds: Bounds): Box {
  return { left: bounds.left, top: bounds.top, width: bounds.right - bounds.left, height: bounds.bottom - bounds.top };
}

export type ToolbarSide = 'card-above' | 'card-below' | 'above' | 'below';

export interface SelectionToolbarInput {
  /** Selection bounds in stage-local CSS pixels. */
  selection: Bounds;
  /** Card frame in stage-local CSS pixels. */
  card: Bounds;
  stage: Size;
  /** Rendered toolbar size in CSS pixels. */
  size: Size;
  /** Stage chrome the bar should not cover (tool rail, zoom HUD, focus exit). */
  avoid?: Bounds[];
  inset?: number;
  gap?: number;
}

export interface FloatingPlacement {
  left: number;
  top: number;
  side: ToolbarSide;
}

/**
 * Places the contextual selection toolbar. It prefers sitting outside the card
 * frame (above, then below), falls back to above or below the selection, never
 * escapes the stage, and avoids chrome rectangles such as the tool rail.
 */
export function placeSelectionToolbar(input: SelectionToolbarInput): FloatingPlacement {
  const { selection, card, stage, size, avoid = [], inset = 8, gap = 10 } = input;
  const width = Math.max(0, size.width);
  const height = Math.max(0, size.height);
  const maxLeft = Math.max(inset, stage.width - inset - width);
  const centerX = (selection.left + selection.right) / 2;
  const left = clamp(centerX - width / 2, inset, maxLeft);
  const maxTop = Math.max(inset, stage.height - inset - height);
  const rectAt = (top: number): Bounds => ({ left, top, right: left + width, bottom: top + height });
  const insideStage = (top: number) => top >= inset - 0.01 && top <= maxTop + 0.01;
  const collides = (rect: Bounds) => avoid.some((chrome) => boxesOverlap(rect, chrome));
  const selectionInCard =
    selection.left >= card.left - 4 &&
    selection.right <= card.right + 4 &&
    selection.top >= card.top - 4 &&
    selection.bottom <= card.bottom + 4;

  const candidates: Array<{ top: number; side: ToolbarSide }> = [];
  if (selectionInCard) {
    candidates.push({ top: card.top - gap - height, side: 'card-above' });
    candidates.push({ top: card.bottom + gap, side: 'card-below' });
  }
  candidates.push({ top: selection.top - gap - height, side: 'above' });
  candidates.push({ top: selection.bottom + gap, side: 'below' });

  for (const candidate of candidates) {
    if (!insideStage(candidate.top)) continue;
    if (collides(rectAt(candidate.top))) continue;
    return { left, top: candidate.top, side: candidate.side };
  }

  // Nothing fits cleanly: pick whichever side overlaps chrome the least, then
  // clamp inside the stage so the bar never escapes or clips.
  const sides: Array<{ top: number; side: ToolbarSide }> = [
    { top: selection.top - gap - height, side: 'above' },
    { top: selection.bottom + gap, side: 'below' },
  ];
  let best: FloatingPlacement = { left, top: clamp(sides[0]!.top, inset, maxTop), side: 'above' };
  let bestScore = Number.POSITIVE_INFINITY;
  for (const side of sides) {
    const top = clamp(side.top, inset, maxTop);
    const rect = rectAt(top);
    let score = 0;
    for (const chrome of avoid) score += overlapArea(rect, chrome);
    if (side.top < inset) score += (inset - side.top) * width;
    if (side.top > maxTop) score += (side.top - maxTop) * width;
    if (score < bestScore) {
      bestScore = score;
      best = { left, top, side: side.side };
    }
  }
  return best;
}

/**
 * Viewport-space region a context menu may occupy: inside the stage, below the
 * tool rail, and above the zoom HUD so phone menus never cover the dock or the
 * zoom controls. Falls back to the plain stage inset when chrome leaves too
 * little room.
 */
export function contextMenuRegion(stage: Bounds, rail: Bounds | null, hud: Bounds | null, inset = 8): Bounds {
  const left = stage.left + inset;
  const right = Math.max(left, stage.right - inset);
  const fullTop = stage.top + inset;
  const fullBottom = Math.max(fullTop, stage.bottom - inset);
  const top = rail ? Math.max(fullTop, rail.bottom + inset) : fullTop;
  const bottom = hud ? Math.min(fullBottom, hud.top - inset) : fullBottom;
  if (bottom - top < 160) return { left, top: fullTop, right, bottom: fullBottom };
  return { left, top, right, bottom };
}

export interface InlineEditorInput {
  layer: { x: number; y: number; w: number; h: number };
  pan: Point;
  zoom: number;
  stage: Size;
  inset?: number;
  minWidth?: number;
  minHeight?: number;
}

/** Minimum inline editor height: 52 px fits two 20 px lines plus padding and border. */
export const INLINE_EDITOR_MIN_HEIGHT = 52;

/**
 * Screen-space box for the inline text editor. It stays readable at any zoom:
 * fixed minimum height, 160 px minimum width, clamped inside the stage.
 */
export function inlineEditorBox(input: InlineEditorInput): Box {
  const { layer, pan, zoom, stage, inset = 8, minWidth = 160, minHeight = INLINE_EDITOR_MIN_HEIGHT } = input;
  const maxWidth = Math.max(minWidth, stage.width - inset * 2);
  const maxHeight = Math.max(minHeight, stage.height - inset * 2);
  const width = clamp(Math.max(minWidth, layer.w * zoom), minWidth, maxWidth);
  const height = clamp(Math.max(minHeight, layer.h * zoom), minHeight, maxHeight);
  const left = clamp(pan.x + layer.x * zoom, inset, Math.max(inset, stage.width - inset - width));
  const top = clamp(pan.y + layer.y * zoom, inset, Math.max(inset, stage.height - inset - height));
  return { left, top, width, height };
}

/** Shifts pan by half of the stage size change so the visual center stays put. */
export function panForResizedStage(previous: Size, next: Size, pan: Point): Point {
  return {
    x: pan.x + (next.width - previous.width) / 2,
    y: pan.y + (next.height - previous.height) / 2,
  };
}

/**
 * Phone focus-mode exit geometry. True screen centering at 64 px collides with
 * the coarse-pointer tool rail at 390 and 320 px, so the exit is centered in
 * the free space to the right of the rail, under the top bar.
 */
export const PHONE_FOCUS_EXIT = { top: 64, railClearance: 128, right: 12, width: 177, height: 48 } as const;

export function phoneFocusExitBox(viewport: Size): Bounds {
  const { top, railClearance, right, width, height } = PHONE_FOCUS_EXIT;
  const freeCenter = (railClearance + (viewport.width - right)) / 2;
  const maxLeft = Math.max(railClearance, viewport.width - right - width);
  const left = clamp(freeCenter - width / 2, railClearance, maxLeft);
  return { left, top, right: left + width, bottom: top + height };
}
