import { ChevronDown, Minus, Plus, WandSparkles, X } from '@keyline-icons/react';
import { useCallback, useEffect, useId, useLayoutEffect, useRef, useState, type RefObject } from 'react';
import { createPortal } from 'react-dom';
import { MOTION_PRESET_NAMES, type MotionPresetName } from '@nocturne/core';
import { useI18n } from '@/i18n/provider';
import { playSound } from '@/lib/sound';
import { cn } from '@/lib/utils';
import { openLayer } from '@/components/ui/focus';
import { Switch } from '@/components/ui/switch';
import { TimelineNumberInput } from './TimelineNumberInput';
import type { TimelineHeaderTier } from './timelineLayout';

const PANEL_WIDTH = 304;
const SPEED_OPTIONS = [0.25, 0.5, 1, 1.5, 2] as const;

export interface TimelineSettingsProps {
  open: boolean;
  onClose: () => void;
  anchorRef: RefObject<HTMLElement | null>;
  tier: TimelineHeaderTier;
  duration: number;
  onDurationCommit: (value: number) => void;
  playbackSpeed: number;
  onPlaybackSpeed: (speed: number) => void;
  staticPreview: boolean;
  onStaticPreview: (value: boolean) => void;
  snapEnabled: boolean;
  onSnapEnabled: (value: boolean) => void;
  timelineZoom: number;
  onTimelineZoom: (zoom: number) => void;
  selectedLayerCount: number;
  onPreset: (name: MotionPresetName) => void;
}

/**
 * Timeline settings popover. In the compact header it owns Duration, Speed,
 * Presets and Zoom; in the full header those stay inline and it holds Static
 * preview, Snap and the onboarding hint.
 */
export function TimelineSettings({
  open,
  onClose,
  anchorRef,
  tier,
  duration,
  onDurationCommit,
  playbackSpeed,
  onPlaybackSpeed,
  staticPreview,
  onStaticPreview,
  snapEnabled,
  onSnapEnabled,
  timelineZoom,
  onTimelineZoom,
  selectedLayerCount,
  onPreset,
}: TimelineSettingsProps) {
  const { t } = useI18n();
  const panelId = useId();
  const panelRef = useRef<HTMLDivElement>(null);
  const [position, setPosition] = useState<{ left: number; top: number } | null>(null);
  const [presetsOpen, setPresetsOpen] = useState(false);
  const compact = tier !== 'full';

  const reposition = useCallback(() => {
    const anchor = anchorRef.current;
    if (!anchor) return;
    const rect = anchor.getBoundingClientRect();
    const panel = panelRef.current;
    const width = panel?.offsetWidth || PANEL_WIDTH;
    const height = panel?.offsetHeight || (compact ? 420 : 220);
    const margin = 8;
    const left = Math.max(margin, Math.min(rect.left, window.innerWidth - width - margin));
    const above = rect.top - height - 8;
    const below = rect.bottom + 8;
    const top = above >= margin ? above : Math.max(margin, Math.min(below, window.innerHeight - height - margin));
    setPosition((current) => (current && current.left === left && current.top === top ? current : { left, top }));
  }, [anchorRef, compact]);

  useLayoutEffect(() => {
    if (!open) {
      setPosition(null);
      setPresetsOpen(false);
      return;
    }
    reposition();
    window.addEventListener('resize', reposition);
    window.addEventListener('scroll', reposition, true);
    return () => {
      window.removeEventListener('resize', reposition);
      window.removeEventListener('scroll', reposition, true);
    };
  }, [open, reposition]);

  useEffect(() => {
    if (!open) return;
    panelRef.current?.focus({ preventScroll: true });
  }, [open]);

  useEffect(() => {
    if (!open) return;
    // Register as a layer above the phone bottom sheet so its focus trap lets
    // focus stay in this portal and Escape closes the popover first.
    const closeLayer = openLayer({
      contains: (target) => Boolean(panelRef.current?.contains(target)),
      traps: false,
    });
    const onPointerDown = (event: PointerEvent) => {
      const target = event.target as Node | null;
      if (!target) return;
      if (anchorRef.current?.contains(target) || panelRef.current?.contains(target)) return;
      onClose();
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return;
      event.preventDefault();
      event.stopPropagation();
      onClose();
      anchorRef.current?.focus({ preventScroll: true });
    };
    document.addEventListener('pointerdown', onPointerDown, true);
    document.addEventListener('keydown', onKeyDown, true);
    return () => {
      closeLayer();
      document.removeEventListener('pointerdown', onPointerDown, true);
      document.removeEventListener('keydown', onKeyDown, true);
    };
  }, [open, onClose, anchorRef]);

  if (!open) return null;

  const percent = Math.round(timelineZoom * 100);
  const presetsDisabled = selectedLayerCount === 0;

  return createPortal(
    <div
      ref={panelRef}
      id={panelId}
      role="dialog"
      aria-label={t('timeline.settings')}
      tabIndex={-1}
      data-testid="timeline-settings-popover"
      style={{ position: 'fixed', left: position?.left ?? 0, top: position?.top ?? 0, width: PANEL_WIDTH }}
      className={cn(
        'z-[80] flex max-h-[min(78dvh,560px)] flex-col gap-3 overflow-y-auto rounded-2xl border border-border bg-card p-3 text-foreground shadow-2xl outline-none',
        position ? 'opacity-100' : 'invisible',
      )}
    >
      <div className="flex items-center justify-between gap-2">
        <span className="text-xs font-semibold text-foreground">{t('timeline.settings')}</span>
        <button
          type="button"
          aria-label={t('common.close')}
          onClick={() => {
            onClose();
            anchorRef.current?.focus({ preventScroll: true });
          }}
          className="inline-flex size-8 shrink-0 cursor-pointer items-center justify-center rounded-lg text-muted-foreground outline-none transition-colors hover:bg-muted hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring pointer-coarse:size-11"
        >
          <X className="size-4" aria-hidden="true" />
        </button>
      </div>

      {compact ? (
        <div className="flex flex-col gap-2.5">
          <div className="flex items-center justify-between gap-3">
            <span className="text-xs text-muted-foreground">{t('timeline.duration')}</span>
            <TimelineNumberInput
              label={t('timeline.duration')}
              value={duration}
              min={0.1}
              max={120}
              step={0.1}
              unit="s"
              precision={2}
              testId="timeline-duration-input"
              className="w-[88px]"
              onCommit={onDurationCommit}
            />
          </div>
          <div className="flex flex-col gap-1.5">
            <span className="text-xs text-muted-foreground">{t('timeline.speed')}</span>
            <div role="group" aria-label={t('timeline.speed')} className="grid grid-cols-5 gap-1">
              {SPEED_OPTIONS.map((speed) => {
                const active = playbackSpeed === speed;
                return (
                  <button
                    key={speed}
                    type="button"
                    aria-pressed={active}
                    data-testid={`timeline-speed-${speed}`}
                    onClick={() => {
                      onPlaybackSpeed(speed);
                      playSound('select');
                    }}
                    className={cn(
                      'n-mono inline-flex h-8 cursor-pointer items-center justify-center rounded-lg border text-[11px] outline-none transition-colors focus-visible:ring-2 focus-visible:ring-ring pointer-coarse:h-11',
                      active
                        ? 'border-primary/60 bg-primary/20 text-foreground ring-1 ring-inset ring-primary/40'
                        : 'border-border bg-background text-muted-foreground hover:bg-muted hover:text-foreground',
                    )}
                  >
                    {speed}x
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      ) : null}

      <div className="flex flex-col gap-2.5">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <div className="text-xs font-medium text-foreground">{t('timeline.static')}</div>
            <p className="text-[11px] leading-snug text-muted-foreground">{t('timeline.staticHint')}</p>
          </div>
          <Switch
            checked={staticPreview}
            ariaLabel={t('timeline.static')}
            controlClassName="pointer-coarse:h-11 pointer-coarse:w-[52px]"
            onCheckedChange={(checked) => {
              onStaticPreview(checked);
              playSound(checked ? 'toggleOn' : 'toggleOff');
            }}
          />
        </div>
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <div className="text-xs font-medium text-foreground">{t('timeline.snap')}</div>
            <p className="text-[11px] leading-snug text-muted-foreground">{t('timeline.snapHint')}</p>
          </div>
          <Switch
            checked={snapEnabled}
            ariaLabel={t('timeline.snap')}
            controlClassName="pointer-coarse:h-11 pointer-coarse:w-[52px]"
            onCheckedChange={(checked) => {
              onSnapEnabled(checked);
              playSound(checked ? 'toggleOn' : 'toggleOff');
            }}
          />
        </div>
      </div>

      {compact ? (
        <>
          <div className="flex flex-col gap-2 border-t border-border pt-3">
            <button
              type="button"
              disabled={presetsDisabled}
              aria-label={t('timeline.preset')}
              aria-expanded={presetsOpen}
              title={presetsDisabled ? t('timeline.presetHint') : t('timeline.preset')}
              data-testid="timeline-preset-button"
              onClick={() => setPresetsOpen((value) => !value)}
              className="inline-flex h-9 w-full shrink-0 cursor-pointer items-center justify-between gap-2 rounded-lg border border-border bg-background px-2.5 text-xs font-medium text-foreground outline-none transition-colors hover:border-primary/50 focus-visible:ring-2 focus-visible:ring-ring disabled:pointer-events-none disabled:opacity-40 pointer-coarse:h-11"
            >
              <span className="inline-flex items-center gap-2">
                <WandSparkles className="size-4 text-primary" aria-hidden="true" />
                {t('timeline.preset')}
              </span>
              <ChevronDown className={cn('size-3.5 text-muted-foreground transition-transform', presetsOpen && 'rotate-180')} aria-hidden="true" />
            </button>
            {presetsOpen ? (
              <div role="menu" aria-label={t('timeline.preset')} className="grid grid-cols-2 gap-1 rounded-xl border border-border bg-background/60 p-1.5">
                {MOTION_PRESET_NAMES.map((name) => (
                  <button
                    key={name}
                    type="button"
                    role="menuitem"
                    aria-label={t(`motion.presets.${name}`)}
                    onClick={() => {
                      onPreset(name);
                      onClose();
                    }}
                    className="inline-flex h-8 cursor-pointer items-center rounded-lg px-2 text-left text-[11px] text-foreground outline-none transition-colors hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring pointer-coarse:h-11"
                  >
                    <span className="truncate">{t(`motion.presets.${name}`)}</span>
                  </button>
                ))}
              </div>
            ) : null}
          </div>
          <div className="flex flex-col gap-2 border-t border-border pt-3">
            <span className="text-xs text-muted-foreground">{t('timeline.zoom')}</span>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                aria-label={t('timeline.zoomOut')}
                onClick={() => onTimelineZoom(Math.max(0.5, Math.round((timelineZoom - 0.25) * 100) / 100))}
                className="inline-flex size-9 shrink-0 cursor-pointer items-center justify-center rounded-lg border border-border bg-background text-muted-foreground outline-none transition-colors hover:bg-muted hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring pointer-coarse:size-11"
              >
                <Minus className="size-4" aria-hidden="true" />
              </button>
              <button
                type="button"
                title={t('timeline.zoomFit')}
                aria-label={`${percent}% ${t('timeline.zoomFit')}`}
                onClick={() => onTimelineZoom(1)}
                className="n-mono h-9 min-w-0 flex-1 cursor-pointer rounded-lg border border-border bg-background px-2 text-xs text-foreground outline-none transition-colors hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring pointer-coarse:h-11"
              >
                {percent}%
              </button>
              <button
                type="button"
                aria-label={t('timeline.zoomIn')}
                onClick={() => onTimelineZoom(Math.min(4, Math.round((timelineZoom + 0.25) * 100) / 100))}
                className="inline-flex size-9 shrink-0 cursor-pointer items-center justify-center rounded-lg border border-border bg-background text-muted-foreground outline-none transition-colors hover:bg-muted hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring pointer-coarse:size-11"
              >
                <Plus className="size-4" aria-hidden="true" />
              </button>
            </div>
          </div>
        </>
      ) : null}

      {!compact ? (
        <p className="border-t border-border pt-2.5 text-[11px] leading-relaxed text-muted-foreground">{t('timeline.hint')}</p>
      ) : null}
    </div>,
    document.body,
  );
}
