import { ChevronDown, Crosshair, Frame, Minus, Plus } from '@keyline-icons/react';
import { useCallback, useEffect, useId, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useI18n } from '@/i18n/provider';
import { cn } from '@/lib/utils';
import { RangeSlider } from '@/components/ui/slider';
import { activeCardOf, useEditorStore } from '../../store';
import { ToolbarButton, TooltipHint } from './ToolbarKit';

const ZOOM_MIN = 25;
const ZOOM_MAX = 400;
const ZOOM_STEP = 5;
const ZOOM_PRESETS = [50, 100, 200, 400] as const;
const PANEL_WIDTH = 288;

/** Zoom percentage button and its slider popover: slider, presets, Fit and Selection. */
export function ZoomControl({ compact }: { compact: boolean }) {
  const { t } = useI18n();
  const zoom = useEditorStore((state) => state.zoom);
  const setViewport = useEditorStore((state) => state.setViewport);
  const fitStage = useEditorStore((state) => state.fitStage);
  const zoomToSelection = useEditorStore((state) => state.zoomToSelection);
  const zoomBy = useEditorStore((state) => state.zoomBy);

  const [open, setOpen] = useState(false);
  const [position, setPosition] = useState<{ left: number; top: number } | null>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const panelId = useId();

  const percent = Math.round(zoom * 100);
  const sliderValue = Math.min(ZOOM_MAX, Math.max(ZOOM_MIN, percent));

  const setZoomPercent = useCallback(
    (value: number) => {
      const nextZoom = Math.min(4, Math.max(0.25, value / 100));
      const state = useEditorStore.getState();
      const cardNow = activeCardOf(state);
      setViewport(nextZoom, {
        x: (state.viewport.width - cardNow.canvas.width * nextZoom) / 2,
        y: (state.viewport.height - cardNow.canvas.height * nextZoom) / 2,
      });
    },
    [setViewport],
  );

  const reposition = useCallback(() => {
    const trigger = triggerRef.current;
    if (!trigger) return;
    const rect = trigger.getBoundingClientRect();
    const panel = panelRef.current;
    const width = panel?.offsetWidth || PANEL_WIDTH;
    const height = panel?.offsetHeight || 240;
    const margin = 8;
    const left = Math.max(margin, Math.min(rect.right - width, window.innerWidth - width - margin));
    const below = rect.bottom + 8;
    const top = below + height <= window.innerHeight - margin ? below : Math.max(margin, rect.top - height - 8);
    setPosition((current) => (current && current.left === left && current.top === top ? current : { left, top }));
  }, []);

  useLayoutEffect(() => {
    if (!open) return;
    reposition();
    window.addEventListener('resize', reposition);
    window.addEventListener('scroll', reposition, true);
    return () => {
      window.removeEventListener('resize', reposition);
      window.removeEventListener('scroll', reposition, true);
    };
  }, [open, reposition]);

  // Focus the panel when it opens so keyboard users land inside the popover.
  useEffect(() => {
    if (!open) return;
    panelRef.current?.focus({ preventScroll: true });
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const onPointerDown = (event: PointerEvent) => {
      const target = event.target as Node | null;
      if (!target) return;
      if (triggerRef.current?.contains(target) || panelRef.current?.contains(target)) return;
      setOpen(false);
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return;
      event.preventDefault();
      event.stopPropagation();
      setOpen(false);
      triggerRef.current?.focus({ preventScroll: true });
    };
    document.addEventListener('pointerdown', onPointerDown, true);
    document.addEventListener('keydown', onKeyDown, true);
    return () => {
      document.removeEventListener('pointerdown', onPointerDown, true);
      document.removeEventListener('keydown', onKeyDown, true);
    };
  }, [open]);

  const closeAnd = (action: () => void) => {
    action();
  };

  return (
    <>
      <ToolbarButton
        ref={triggerRef}
        data-testid="zoom-trigger"
        label={`${t('topbar.zoom')} ${percent}%`}
        tooltip={<TooltipHint label={t('topbar.zoom')} />}
        compact={compact}
        className={cn('gap-1', compact ? 'w-auto px-2.5' : 'w-auto px-3')}
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-controls={open ? panelId : undefined}
        onClick={() => setOpen((value) => !value)}
      >
        <span className="n-mono leading-none">{percent}%</span>
        <ChevronDown className="size-3 text-muted-foreground" aria-hidden="true" />
      </ToolbarButton>
      {open
        ? createPortal(
            <div
              ref={panelRef}
              onPointerDown={(event) => event.stopPropagation()}
              id={panelId}
              role="dialog"
              aria-label={t('topbar.zoom')}
              tabIndex={-1}
              data-testid="zoom-popover"
              style={{ position: 'fixed', left: position?.left ?? 0, top: position?.top ?? 0, width: PANEL_WIDTH }}
              className={cn(
                'z-[70] flex flex-col gap-3 rounded-2xl border border-border bg-card p-3 text-foreground shadow-2xl outline-none',
                position ? 'opacity-100' : 'invisible',
              )}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] font-semibold uppercase tracking-[0.14em] text-muted-foreground">
                  {t('topbar.zoom')}
                </span>
                <span className="n-mono text-xs text-foreground" data-testid="zoom-popover-value">
                  {percent}%
                </span>
              </div>

              <div className="flex items-center gap-2">
                <ToolbarButton
                  label={t('stage.zoomOut')}
                  compact={compact}
                  icon={<Minus className="size-4" aria-hidden="true" />}
                  onClick={() => zoomBy(1 / 1.2)}
                />
                <div className="min-w-0 flex-1">
                  <RangeSlider
                    min={ZOOM_MIN}
                    max={ZOOM_MAX}
                    step={ZOOM_STEP}
                    value={sliderValue}
                    showTicks={false}
                    className="bg-background/70 ring-1 ring-inset ring-border"
                    aria-label={t('topbar.zoomLevel')}
                    formatValueText={(value) => `${value}%`}
                    onValueChange={setZoomPercent}
                  />
                </div>
                <ToolbarButton
                  label={t('stage.zoomIn')}
                  compact={compact}
                  icon={<Plus className="size-4" aria-hidden="true" />}
                  onClick={() => zoomBy(1.2)}
                />
              </div>

              <div className="flex flex-col gap-1.5">
                <span className="text-[11px] font-medium text-muted-foreground">{t('topbar.zoomPresets')}</span>
                <div className="grid grid-cols-4 gap-1">
                  {ZOOM_PRESETS.map((preset) => (
                    <ToolbarButton
                      key={preset}
                      label={`${preset}%`}
                      compact={compact}
                      showLabel
                      pressed={percent === preset}
                      className={cn('border border-border px-2', compact ? 'h-8 text-xs' : 'h-11 text-xs')}
                      onClick={() => setZoomPercent(preset)}
                    />
                  ))}
                </div>
              </div>

              <div className="flex flex-col gap-1 border-t border-border pt-2">
                <ToolbarButton
                  label={t('stage.zoomFit')}
                  compact={compact}
                  showLabel
                  icon={<Frame className="size-4" aria-hidden="true" />}
                  className={cn('justify-start', compact ? 'h-8 px-2.5 text-xs' : 'h-11 px-3 text-[13px]')}
                  onClick={() => closeAnd(fitStage)}
                />
                <ToolbarButton
                  label={t('stage.zoomSelection')}
                  compact={compact}
                  showLabel
                  icon={<Crosshair className="size-4" aria-hidden="true" />}
                  className={cn('justify-start', compact ? 'h-8 px-2.5 text-xs' : 'h-11 px-3 text-[13px]')}
                  onClick={() => closeAnd(zoomToSelection)}
                />
              </div>
            </div>,
            document.body,
          )
        : null}
    </>
  );
}
