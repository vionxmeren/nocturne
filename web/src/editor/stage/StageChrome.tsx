import { Frame, HandPointer, Maximize, Minus, MousePointer, Plus } from '@keyline-icons/react';
import type { ReactNode } from 'react';
import { useI18n } from '@/i18n/provider';
import { cn } from '@/lib/utils';
import { Tooltip } from '@/components/ui/tooltip';
import { SHORTCUTS, ShortcutKeycaps, TooltipHint } from '../components/toolbar/ToolbarKit';

/** How long the one-time pan hint stays on fine-pointer stages. */
export const PAN_HINT_DURATION_MS = 4000;

/** Shared floating-chrome surface: hairline border, inset top light and a soft drop shadow. */
const STAGE_SURFACE =
  'border border-border/80 bg-card/90 shadow-[0_18px_40px_-22px_rgba(0,0,0,0.9),inset_0_1px_0_rgba(221,221,245,0.06)] backdrop-blur-md';

const RAIL_BUTTON_CLASS =
  'inline-flex h-9 shrink-0 cursor-pointer items-center justify-center gap-1.5 rounded-xl px-2.5 text-[11px] font-medium outline-none transition-[color,background-color,box-shadow] duration-150 focus-visible:ring-2 focus-visible:ring-ring pointer-coarse:h-11 pointer-coarse:min-w-11';

const RAIL_ACTIVE_CLASS =
  'bg-primary/20 text-foreground ring-1 ring-inset ring-primary/50 shadow-[inset_0_1px_0_rgba(221,221,245,0.12)]';

const RAIL_IDLE_CLASS = 'text-muted-foreground hover:bg-muted/80 hover:text-foreground active:bg-muted';

const HUD_BUTTON_CLASS =
  'inline-flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-lg text-muted-foreground outline-none transition-[color,background-color,box-shadow] duration-150 hover:bg-muted/80 hover:text-foreground active:bg-muted focus-visible:ring-2 focus-visible:ring-ring pointer-coarse:h-11 pointer-coarse:w-11';

export interface StageToolRailProps {
  handTool: boolean;
  onSelectTool: () => void;
  onHandTool: () => void;
}

/** Top-left tool rail: Select (V) and Hand (H, hold Space or drag with two fingers). */
export function StageToolRail({ handTool, onSelectTool, onHandTool }: StageToolRailProps) {
  const { t } = useI18n();
  return (
    <div
      role="toolbar"
      aria-label={t('stage.toolRail')}
      aria-orientation="horizontal"
      data-overlay="true"
      data-stage-chrome="rail"
      className={cn('absolute left-3 top-3 z-20 flex items-center gap-1 rounded-2xl p-1', STAGE_SURFACE)}
      onPointerDown={(event) => event.stopPropagation()}
    >
      <span
        aria-hidden="true"
        className="hidden items-center gap-1.5 pl-2 pr-1 text-[9px] font-semibold uppercase tracking-[0.1em] text-muted-foreground sm:inline-flex"
      >
        <span className="size-1 shrink-0 rounded-full bg-primary/80" />
        {t('stage.toolsLabel')}
      </span>
      <span aria-hidden="true" className="mx-0.5 hidden h-5 w-px shrink-0 bg-border/80 sm:block" />
      <Tooltip content={<TooltipHint label={t('stage.selectTool')} keys={SHORTCUTS.selectTool} />} side="bottom">
        <button
          type="button"
          aria-label={t('stage.selectTool')}
          aria-pressed={!handTool}
          onClick={onSelectTool}
          className={cn(RAIL_BUTTON_CLASS, !handTool ? RAIL_ACTIVE_CLASS : RAIL_IDLE_CLASS)}
        >
          <MousePointer
            className={cn('size-4 shrink-0', !handTool && 'text-[color:var(--nocturne-lilac)]')}
            aria-hidden="true"
          />
          <span aria-hidden="true" className="hidden sm:inline">
            {t('stage.toolSelect')}
          </span>
          {!handTool ? <span aria-hidden="true" className="hidden size-1.5 shrink-0 rounded-full bg-primary sm:block" /> : null}
        </button>
      </Tooltip>
      <Tooltip
        content={
          <span className="inline-flex items-center gap-1.5">
            <span>{t('stage.handTool')}</span>
            <ShortcutKeycaps keys={SHORTCUTS.handTool} />
            <span>{t('stage.handToolOrSpace')}</span>
          </span>
        }
        side="bottom"
      >
        <button
          type="button"
          aria-label={t('stage.handTool')}
          aria-pressed={handTool}
          onClick={onHandTool}
          className={cn(RAIL_BUTTON_CLASS, handTool ? RAIL_ACTIVE_CLASS : RAIL_IDLE_CLASS)}
        >
          <HandPointer
            className={cn('size-4 shrink-0', handTool && 'text-[color:var(--nocturne-lilac)]')}
            aria-hidden="true"
          />
          <span aria-hidden="true" className="hidden sm:inline">
            {t('stage.toolHand')}
          </span>
          {handTool ? <span aria-hidden="true" className="hidden size-1.5 shrink-0 rounded-full bg-primary sm:block" /> : null}
        </button>
      </Tooltip>
    </div>
  );
}

function HudButton({
  label,
  keys,
  testId,
  onClick,
  className,
  children,
}: {
  label: string;
  keys?: readonly string[];
  testId: string;
  onClick: () => void;
  className?: string;
  children: ReactNode;
}) {
  return (
    <Tooltip content={<TooltipHint label={label} keys={keys} />} side="top">
      <button
        type="button"
        aria-label={label}
        data-testid={testId}
        onClick={onClick}
        className={cn(HUD_BUTTON_CLASS, className)}
      >
        {children}
      </button>
    </Tooltip>
  );
}

export interface StageZoomHudProps {
  zoom: number;
  onZoomOut: () => void;
  onZoomIn: () => void;
  onResetZoom: () => void;
  onFit: () => void;
  onZoomToSelection: () => void;
}

/**
 * Bottom-left navigation cluster. Every control is a first-class button; the
 * percentage readout resets zoom to 100 percent. Tooltips open upward so they
 * never cover the timeline dock or the phone dock.
 */
export function StageZoomHud({ zoom, onZoomOut, onZoomIn, onResetZoom, onFit, onZoomToSelection }: StageZoomHudProps) {
  const { t } = useI18n();
  const percent = Math.round(zoom * 100);
  const resetLabel = t('stage.zoomReset');
  const fitLabel = t('shortcuts.zoomFit');
  return (
    <div
      data-testid="zoom-hud"
      data-overlay="true"
      data-stage-chrome="hud"
      role="toolbar"
      aria-label={t('stage.zoomControls')}
      aria-orientation="horizontal"
      className={cn('absolute bottom-3 left-3 z-20 flex items-center gap-1 rounded-2xl p-1', STAGE_SURFACE)}
      onPointerDown={(event) => event.stopPropagation()}
    >
      <div
        data-hud-group="stepper"
        className="flex items-center gap-0.5 rounded-xl bg-background/45 p-0.5 ring-1 ring-inset ring-border/60"
      >
        <HudButton label={t('stage.zoomOut')} keys={SHORTCUTS.zoomOut} testId="zoom-out" onClick={onZoomOut}>
          <Minus className="size-4" aria-hidden="true" />
        </HudButton>
        <Tooltip content={<TooltipHint label={resetLabel} keys={SHORTCUTS.zoomReset} />} side="top">
          <button
            type="button"
            data-testid="zoom-reset"
            aria-label={`${t('stage.zoomPercent', { value: percent })} ${resetLabel}`}
            onClick={onResetZoom}
            className="n-mono inline-flex h-8 min-w-[3.25rem] shrink-0 cursor-pointer items-center justify-center rounded-lg border border-border/70 bg-card/80 px-2 text-[11px] font-semibold text-foreground shadow-[inset_0_1px_0_rgba(221,221,245,0.10)] outline-none transition-colors hover:border-primary/45 hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring pointer-coarse:h-11 pointer-coarse:min-w-14"
          >
            {t('stage.zoomPercent', { value: percent })}
          </button>
        </Tooltip>
        <HudButton label={t('stage.zoomIn')} keys={SHORTCUTS.zoomIn} testId="zoom-in" onClick={onZoomIn}>
          <Plus className="size-4" aria-hidden="true" />
        </HudButton>
      </div>
      <span aria-hidden="true" className="h-5 w-px shrink-0 bg-border/80" />
      <div data-hud-group="view" className="flex items-center gap-0.5">
        <HudButton
          label={fitLabel}
          keys={SHORTCUTS.fit}
          testId="zoom-fit"
          onClick={onFit}
          className="w-auto gap-1.5 px-2 pointer-coarse:w-11 pointer-coarse:px-0"
        >
          <Maximize className="size-4" aria-hidden="true" />
          <span aria-hidden="true" className="hidden text-[11px] font-medium pointer-fine:inline">
            {t('stage.zoomFit')}
          </span>
        </HudButton>
        <HudButton label={t('stage.zoomSelection')} testId="zoom-selection" onClick={onZoomToSelection}>
          <Frame className="size-4" aria-hidden="true" />
        </HudButton>
      </div>
    </div>
  );
}

/**
 * One-time pan hint for fine pointers that names both two-finger drag and
 * Space. It never renders on coarse pointers, never takes pointer events,
 * and carries no zoom percentage. On narrower stages it lifts above the zoom
 * HUD row so the two never overlap.
 */
export function StagePanHint({ visible }: { visible: boolean }) {
  const { t } = useI18n();
  if (!visible) return null;
  return (
    <div
      data-testid="stage-pan-hint"
      data-overlay="true"
      data-stage-chrome="hint"
      aria-hidden="true"
      className="pointer-events-none absolute bottom-[3.75rem] left-1/2 z-10 inline-flex max-w-[calc(100%-1.5rem)] -translate-x-1/2 items-center gap-2 whitespace-nowrap rounded-full border border-border/80 bg-card/90 py-1.5 pl-2 pr-3 text-[11px] font-medium text-muted-foreground shadow-[0_14px_32px_-18px_rgba(0,0,0,0.9),inset_0_1px_0_rgba(221,221,245,0.06)] backdrop-blur-md min-[1360px]:bottom-3"
    >
      <span
        aria-hidden="true"
        className="grid size-5 shrink-0 place-items-center rounded-full border border-primary/30 bg-primary/15 text-[color:var(--nocturne-lilac)]"
      >
        <HandPointer className="size-3" />
      </span>
      {t('stage.handHint')}
    </div>
  );
}
