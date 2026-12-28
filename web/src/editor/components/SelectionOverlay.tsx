import { useRef, useState, type PointerEvent as ReactPointerEvent } from 'react';
import { RotateCw } from '@keyline-icons/react';
import type { CardDoc, Layer } from '@nocturne/core';
import { useI18n } from '@/i18n/provider';
import { playSound } from '@/lib/sound';
import {
  RESIZE_HANDLES,
  inverseRotateVector,
  layerCenter,
  normalizeDegrees,
  rectOfLayer,
  resizeRect,
  rotateVector,
  rotationFromPointer,
  roundRect,
  selectionBounds,
  snapResizeRect,
  type Point,
  type Rect,
  type ResizeHandle,
} from '../geometry';
import {
  beginGesture,
  cancelGesture,
  endGesture,
  updateGesture,
  useEditorStore,
  type Guide,
} from '../store';
import { descendantIds } from '../layerDefaults';

export interface SelectionOverlayProps {
  layers: Layer[];
  allLayers: Layer[];
  card: CardDoc;
  zoom: number;
  snapEnabled: boolean;
  coarsePointer: boolean;
  getCanvasPoint: (clientX: number, clientY: number) => Point;
}

type ResizeSession = {
  kind: 'resize';
  handle: ResizeHandle;
  pointerId: number;
  startCanvas: Point;
  startBounds: Rect;
  startRect: Rect;
  startLayers: Array<{ id: string; x: number; y: number; w: number; h: number }>;
  startDescendants: Array<{ id: string; x: number; y: number; w: number; h: number }>;
  rotation: number;
  started: boolean;
};

type RotateSession = {
  kind: 'rotate';
  pointerId: number;
  layerId: string;
  center: Point;
  started: boolean;
};

type Session = ResizeSession | RotateSession;

function round2(value: number): number {
  return Math.round(value * 100) / 100;
}

const HANDLE_CURSOR: Record<ResizeHandle, string> = {
  nw: 'nwse-resize',
  n: 'ns-resize',
  ne: 'nesw-resize',
  e: 'ew-resize',
  se: 'nwse-resize',
  s: 'ns-resize',
  sw: 'nesw-resize',
  w: 'ew-resize',
};

/** Localized accessible names for the resize handles. */
const HANDLE_LABEL_KEYS: Record<ResizeHandle, string> = {
  nw: 'stage.handleNw',
  n: 'stage.handleN',
  ne: 'stage.handleNe',
  e: 'stage.handleE',
  se: 'stage.handleSe',
  s: 'stage.handleS',
  sw: 'stage.handleSw',
  w: 'stage.handleW',
};

const HANDLE_POSITION: Record<ResizeHandle, { left: string; top: string }> = {
  nw: { left: '0%', top: '0%' },
  n: { left: '50%', top: '0%' },
  ne: { left: '100%', top: '0%' },
  e: { left: '100%', top: '50%' },
  se: { left: '100%', top: '100%' },
  s: { left: '50%', top: '100%' },
  sw: { left: '0%', top: '100%' },
  w: { left: '0%', top: '50%' },
};

/**
 * Selection box with eight resize handles and a rotate handle. Pointer events
 * are captured per handle and written into the store gesture buffer, so one
 * drag becomes one undo step.
 */
export function SelectionOverlay({
  layers,
  allLayers,
  card,
  zoom,
  snapEnabled,
  coarsePointer,
  getCanvasPoint,
}: SelectionOverlayProps) {
  const { t } = useI18n();
  const sessionRef = useRef<Session | null>(null);
  const [announcement, setAnnouncement] = useState('');
  const single = layers.length === 1 ? layers[0]! : null;
  const bounds = selectionBounds(layers);
  const rotation = single ? single.rotate ?? 0 : 0;
  const selectedIds = new Set(layers.map((layer) => layer.id));
  const siblingRects = allLayers.filter((layer) => !selectedIds.has(layer.id)).map(rectOfLayer);

  const hitSize = (coarsePointer ? 44 : 22) / zoom;
  const visualSize = 10 / zoom;
  const outline = 1.5 / zoom;
  const rotateOffset = 30 / zoom;

  const startResize = (handle: ResizeHandle, event: ReactPointerEvent<HTMLButtonElement>) => {
    event.stopPropagation();
    event.preventDefault();
    sessionRef.current = {
      kind: 'resize',
      handle,
      pointerId: event.pointerId,
      startCanvas: getCanvasPoint(event.clientX, event.clientY),
      startBounds: bounds,
      startRect: single ? rectOfLayer(single) : bounds,
      startLayers: layers.map((layer) => ({ id: layer.id, x: layer.x, y: layer.y, w: layer.w, h: layer.h })),
      startDescendants:
        single?.type === 'group'
          ? allLayers
              .filter((layer) => descendantIds(card, single.id).includes(layer.id))
              .map((layer) => ({ id: layer.id, x: layer.x, y: layer.y, w: layer.w, h: layer.h }))
          : [],
      rotation,
      started: false,
    };
    event.currentTarget.setPointerCapture?.(event.pointerId);
  };

  const startRotate = (event: ReactPointerEvent<HTMLButtonElement>) => {
    event.stopPropagation();
    event.preventDefault();
    if (!single) return;
    sessionRef.current = {
      kind: 'rotate',
      pointerId: event.pointerId,
      layerId: single.id,
      center: layerCenter(single),
      started: false,
    };
    event.currentTarget.setPointerCapture?.(event.pointerId);
  };

  const onPointerMove = (event: ReactPointerEvent<HTMLButtonElement>) => {
    const session = sessionRef.current;
    if (!session || session.pointerId !== event.pointerId) return;
    const point = getCanvasPoint(event.clientX, event.clientY);
    const state = useEditorStore.getState();

    if (session.kind === 'rotate') {
      const dx = (point.x - session.center.x) * zoom;
      const dy = (point.y - session.center.y) * zoom;
      if (!session.started) {
        if (Math.hypot(dx, dy) < 2) return;
        session.started = true;
        beginGesture('Rotate');
        playSound('dragStart');
      }
      const nextRotation = rotationFromPointer(session.center, point, event.shiftKey);
      updateGesture(({ card: draftCard }) => {
        const target = draftCard.layers.find((layer) => layer.id === session.layerId);
        if (!target) return;
        const normalized = normalizeDegrees(nextRotation);
        if (normalized === 0) delete target.rotate;
        else target.rotate = normalized;
      });
      return;
    }

    const dx = point.x - session.startCanvas.x;
    const dy = point.y - session.startCanvas.y;
    if (!session.started) {
      if (Math.hypot(dx * zoom, dy * zoom) < 1.5) return;
      session.started = true;
      beginGesture('Resize');
      playSound('dragStart');
    }

    let guides: Guide[] = [];
    if (session.startLayers.length === 1) {
      const base = session.startLayers[0]!;
      if (session.rotation !== 0) {
        const localDelta = inverseRotateVector(dx, dy, session.rotation);
        const localRect = resizeRect(session.handle, session.startRect, localDelta.x, localDelta.y, event.shiftKey, 8);
        const localShift = {
          x: localRect.x + localRect.w / 2 - (session.startRect.x + session.startRect.w / 2),
          y: localRect.y + localRect.h / 2 - (session.startRect.y + session.startRect.h / 2),
        };
        const worldShift = rotateVector(localShift.x, localShift.y, session.rotation);
        const center = {
          x: session.startRect.x + session.startRect.w / 2 + worldShift.x,
          y: session.startRect.y + session.startRect.h / 2 + worldShift.y,
        };
        const nextRect: Rect = {
          x: round2(center.x - localRect.w / 2),
          y: round2(center.y - localRect.h / 2),
          w: Math.max(4, round2(localRect.w)),
          h: Math.max(4, round2(localRect.h)),
        };
        state.setGuides([]);
        updateGesture(({ card: draftCard }) => {
          const target = draftCard.layers.find((layer) => layer.id === base.id);
          if (!target) return;
          target.x = nextRect.x;
          target.y = nextRect.y;
          target.w = nextRect.w;
          target.h = nextRect.h;
          if (session.startDescendants.length > 0) {
            const scaleX = nextRect.w / Math.max(1, session.startRect.w);
            const scaleY = nextRect.h / Math.max(1, session.startRect.h);
            for (const child of session.startDescendants) {
              const layer = draftCard.layers.find((item) => item.id === child.id);
              if (!layer) continue;
              layer.x = round2(nextRect.x + (child.x - session.startRect.x) * scaleX);
              layer.y = round2(nextRect.y + (child.y - session.startRect.y) * scaleY);
              layer.w = Math.max(4, round2(child.w * scaleX));
              layer.h = Math.max(4, round2(child.h * scaleY));
            }
          }
        });
        return;
      }

      let candidate = roundRect(resizeRect(session.handle, session.startRect, dx, dy, event.shiftKey, 8));
      if (snapEnabled) {
        const snapped = snapResizeRect(candidate, session.handle, siblingRects, card.canvas, 6 / zoom, 8);
        candidate = roundRect(snapped.rect);
        guides = snapped.guides;
      }
      state.setGuides(guides);
      updateGesture(({ card: draftCard }) => {
        const target = draftCard.layers.find((layer) => layer.id === base.id);
        if (!target) return;
        target.x = round2(candidate.x);
        target.y = round2(candidate.y);
        target.w = Math.max(4, round2(candidate.w));
        target.h = Math.max(4, round2(candidate.h));
        if (session.startDescendants.length > 0) {
          const scaleX = candidate.w / Math.max(1, session.startRect.w);
          const scaleY = candidate.h / Math.max(1, session.startRect.h);
          for (const child of session.startDescendants) {
            const layer = draftCard.layers.find((item) => item.id === child.id);
            if (!layer) continue;
            layer.x = round2(candidate.x + (child.x - session.startRect.x) * scaleX);
            layer.y = round2(candidate.y + (child.y - session.startRect.y) * scaleY);
            layer.w = Math.max(4, round2(child.w * scaleX));
            layer.h = Math.max(4, round2(child.h * scaleY));
          }
        }
      });
      return;
    }

    let candidate = roundRect(resizeRect(session.handle, session.startBounds, dx, dy, event.shiftKey, 16));
    if (snapEnabled) {
      const snapped = snapResizeRect(candidate, session.handle, siblingRects, card.canvas, 6 / zoom, 16);
      candidate = roundRect(snapped.rect);
      guides = snapped.guides;
    }
    state.setGuides(guides);
    const scaleX = candidate.w / Math.max(1, session.startBounds.w);
    const scaleY = candidate.h / Math.max(1, session.startBounds.h);
    updateGesture(({ card: draftCard }) => {
      for (const base of session.startLayers) {
        const target = draftCard.layers.find((layer) => layer.id === base.id);
        if (!target) continue;
        target.x = round2(candidate.x + (base.x - session.startBounds.x) * scaleX);
        target.y = round2(candidate.y + (base.y - session.startBounds.y) * scaleY);
        target.w = Math.max(4, round2(base.w * scaleX));
        target.h = Math.max(4, round2(base.h * scaleY));
      }
    });
  };

  const finish = (event: ReactPointerEvent<HTMLButtonElement>, cancelled: boolean) => {
    const session = sessionRef.current;
    if (!session || session.pointerId !== event.pointerId) return;
    if (event.currentTarget.hasPointerCapture?.(event.pointerId)) {
      event.currentTarget.releasePointerCapture(event.pointerId);
    }
    sessionRef.current = null;
    if (!session.started) return;
    useEditorStore.getState().setGuides([]);
    if (cancelled) {
      cancelGesture();
      return;
    }
    endGesture(session.kind === 'resize' ? 'Resize' : 'Rotate');
    // Announce bounds once the gesture settles instead of on every pointer move.
    setAnnouncement(`${Math.round(bounds.w)} × ${Math.round(bounds.h)}`);
    playSound('drop');
  };

  const handlers = {
    onPointerMove,
    onPointerUp: (event: ReactPointerEvent<HTMLButtonElement>) => finish(event, false),
    onPointerCancel: (event: ReactPointerEvent<HTMLButtonElement>) => finish(event, true),
  };

  return (
    <div
      data-testid="selection-overlay"
      data-overlay="true"
      className="pointer-events-none absolute"
      style={{
        left: bounds.x,
        top: bounds.y,
        width: bounds.w,
        height: bounds.h,
        transform: rotation ? `rotate(${rotation}deg)` : undefined,
        transformOrigin: 'center',
        boxShadow: `0 0 0 ${outline}px var(--primary)`,
      }}
    >
      {single && rotation ? (
        <span
          aria-hidden="true"
          className="absolute left-1/2 bg-primary"
          style={{
            width: outline,
            height: rotateOffset,
            top: -rotateOffset,
            transform: 'translateX(-50%)',
          }}
        />
      ) : null}
      {single ? (
        <button
          type="button"
          tabIndex={-1}
          aria-label={t('stage.handleRotate')}
          data-handle="rotate"
          onPointerDown={startRotate}
          {...handlers}
          className="pointer-events-auto absolute left-1/2 grid place-items-center rounded-full border border-primary bg-background text-foreground shadow"
          style={{
            width: hitSize,
            height: hitSize,
            top: -rotateOffset,
            transform: 'translate(-50%, -50%)',
            cursor: 'grab',
            touchAction: 'none',
          }}
        >
          <span
            className="grid place-items-center rounded-full border border-primary bg-card"
            style={{ width: Math.max(18, 16 / zoom), height: Math.max(18, 16 / zoom) }}
            aria-hidden="true"
          >
            <RotateCw style={{ width: visualSize + 2 / zoom, height: visualSize + 2 / zoom }} aria-hidden="true" />
          </span>
        </button>
      ) : null}
      {RESIZE_HANDLES.map((handle) => {
        const position = HANDLE_POSITION[handle];
        return (
          <button
            key={handle}
            type="button"
            tabIndex={-1}
            aria-label={t(HANDLE_LABEL_KEYS[handle])}
            data-handle={handle}
            onPointerDown={(event) => startResize(handle, event)}
            {...handlers}
            className="pointer-events-auto absolute grid place-items-center rounded-sm bg-transparent p-0 touch-none"
            style={{
              left: position.left,
              top: position.top,
              width: hitSize,
              height: hitSize,
              transform: 'translate(-50%, -50%)',
              cursor: HANDLE_CURSOR[handle],
            }}
          >
            <span
              aria-hidden="true"
              className="block rounded-[2px] border bg-background"
              style={{
                width: visualSize,
                height: visualSize,
                borderWidth: outline,
                borderColor: 'var(--primary)',
              }}
            />
          </button>
        );
      })}
      {/* Bounds are announced once a resize or rotate gesture ends; the inspector mirrors values live. */}
      <span className="sr-only" aria-live="polite" aria-atomic="true">
        {announcement}
      </span>
    </div>
  );
}
