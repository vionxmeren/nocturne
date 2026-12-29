import { Frame, HandPointer, Maximize, Minus, MousePointer, Plus } from '@keyline-icons/react';
import type { ReactNode } from 'react';
import { useI18n } from '@/i18n/provider';
import { cn } from '@/lib/utils';
import { Tooltip } from '@/components/ui/tooltip';
import { SHORTCUTS, ShortcutKeycaps, TooltipHint } from '../components/toolbar/ToolbarKit';

/** How long the one-time pan hint stays on fine-pointer stages. */
export const PAN_HINT_DURATION_MS = 4000;

const RAIL_BUTTON_CLASS =
  'inline-flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-full outline-none transition-colors focus-visible:ring-2 focus-visible:ring-ring pointer-coarse:h-11 pointer-coarse:w-11';

const HUD_BUTTON_CLASS =
  'inline-flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-full text-muted-foreground outline-none transition-colors hover:bg-muted hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring pointer-coarse:h-11 pointer-coarse:w-11';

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
      className="absolute left-3 top-3 z-20 flex items-center gap-1 rounded-full border border-border bg-card/90 p-1 shadow-xl backdrop-blur"
      onPointerDown={(event) => event.stopPropagation()}
    >
      <Tooltip content={<TooltipHint label={t('stage.selectTool')} keys={SHORTCUTS.selectTool} />} side="bottom">
        <button
          type="button"
          aria-label={t('stage.selectTool')}
          aria-pressed={!handTool}
          onClick={onSelectTool}
          className={cn(
            RAIL_BUTTON_CLASS,
            !handTool
              ? 'bg-primary/20 text-foreground ring-1 ring-inset ring-primary/50 hover:bg-primary/25'
              : 'text-muted-foreground hover:bg-muted hover:text-foreground',
          )}
        >
          <MousePointer className="size-4" aria-hidden="true" />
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
          className={cn(
            RAIL_BUTTON_CLASS,
            handTool
              ? 'bg-primary/20 text-foreground ring-1 ring-inset ring-primary/50 hover:bg-primary/25'
              : 'text-muted-foreground hover:bg-muted hover:text-foreground',
          )}
        >
          <HandPointer className="size-4" aria-hidden="true" />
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
  children,
}: {
  label: string;
  keys?: readonly string[];
  testId: string;
  onClick: () => void;
  children: ReactNode;
}) {
  return (
    <Tooltip content={<TooltipHint label={label} keys={keys} />} side="top">
      <button type="button" aria-label={label} data-testid={testId} onClick={onClick} className={HUD_BUTTON_CLASS}>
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
      className="absolute bottom-3 left-3 z-20 flex items-center gap-0.5 rounded-full border border-border bg-card/90 p-1 shadow-xl backdrop-blur"
      onPointerDown={(event) => event.stopPropagation()}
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
          className="n-mono inline-flex h-8 min-w-12 shrink-0 cursor-pointer items-center justify-center rounded-full px-2 text-[11px] font-medium text-foreground outline-none transition-colors hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring pointer-coarse:h-11 pointer-coarse:min-w-14"
        >
          {t('stage.zoomPercent', { value: percent })}
        </button>
      </Tooltip>
      <HudButton label={t('stage.zoomIn')} keys={SHORTCUTS.zoomIn} testId="zoom-in" onClick={onZoomIn}>
        <Plus className="size-4" aria-hidden="true" />
      </HudButton>
      <span aria-hidden="true" className="mx-0.5 h-5 w-px shrink-0 bg-border" />
      <HudButton label={fitLabel} keys={SHORTCUTS.fit} testId="zoom-fit" onClick={onFit}>
        <Maximize className="size-4" aria-hidden="true" />
      </HudButton>
      <HudButton label={t('stage.zoomSelection')} testId="zoom-selection" onClick={onZoomToSelection}>
        <Frame className="size-4" aria-hidden="true" />
      </HudButton>
    </div>
  );
}

/**
 * One-time pan hint for fine pointers that names both two-finger drag and
 * Space. It never renders on coarse pointers, never takes pointer events,
 * and carries no zoom percentage.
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
      className="pointer-events-none absolute bottom-3 left-1/2 z-10 -translate-x-1/2 rounded-full border border-border bg-card/85 px-3 py-1.5 text-[11px] text-muted-foreground shadow backdrop-blur"
    >
      {t('stage.handHint')}
    </div>
  );
}
