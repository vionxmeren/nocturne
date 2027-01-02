import { ChevronDown, Frame, Info, Magnet, Minus, Plus, SlidersHorizontal, WandSparkles, X } from '@keyline-icons/react';
import { useCallback, useEffect, useId, useLayoutEffect, useRef, useState, type ReactNode, type RefObject } from 'react';
import { createPortal } from 'react-dom';
import { MOTION_PRESET_NAMES, type MotionPresetName } from '@nocturne/core';
import { useI18n } from '@/i18n/provider';
import { playSound } from '@/lib/sound';
import { cn } from '@/lib/utils';
import { openLayer } from '@/components/ui/focus';
import { Switch } from '@/components/ui/switch';
import type { IconComponent } from '@/lib/icons';
import { TimelineNumberInput } from './TimelineNumberInput';
import type { TimelineHeaderTier } from './timelineLayout';

const PANEL_WIDTH = 304;
const SPEED_OPTIONS = [0.25, 0.5, 1, 1.5, 2] as const;
const PANEL_SURFACE =
  'rounded-2xl border border-border bg-card/95 text-foreground shadow-[0_22px_54px_-22px_rgba(0,0,0,0.85),inset_0_1px_0_rgba(221,221,245,0.06)] backdrop-blur-md';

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

function SettingsSectionLabel({ children, hint }: { children: ReactNode; hint?: ReactNode }) {
  return (
    <div className="flex items-center justify-between gap-2 text-[10px] font-semibold uppercase tracking-[0.09em] text-muted-foreground">
      <span className="flex min-w-0 items-center gap-1.5">
        <span className="size-1 shrink-0 rounded-full bg-primary/80" aria-hidden="true" />
        <span className="truncate">{children}</span>
      </span>
      {hint ? (
        <span className="n-mono shrink-0 text-[10px] font-medium normal-case tracking-normal text-muted-foreground">
          {hint}
        </span>
      ) : null}
    </div>
  );
}

function SettingsToggleRow({
  icon: Icon,
  label,
  hint,
  checked,
  onCheckedChange,
}: {
  icon: IconComponent;
  label: string;
  hint: string;
  checked: boolean;
  onCheckedChange: (checked: boolean) => void;
}) {
  return (
    <div className="flex items-start justify-between gap-3 px-2.5 py-2 pointer-coarse:py-0.5">
      <span
        aria-hidden="true"
        className="mt-0.5 grid size-7 shrink-0 place-items-center rounded-lg border border-border/70 bg-card/70 text-muted-foreground shadow-[inset_0_1px_0_rgba(221,221,245,0.05)]"
      >
        <Icon className="size-3.5" />
      </span>
      <div className="min-w-0 flex-1">
        <div className="text-xs font-medium leading-4 text-foreground">{label}</div>
        <p className="mt-0.5 text-[11px] leading-snug text-muted-foreground">{hint}</p>
      </div>
      <Switch
        checked={checked}
        ariaLabel={label}
        controlClassName="pointer-coarse:h-11 pointer-coarse:w-[52px]"
        onCheckedChange={onCheckedChange}
      />
    </div>
  );
}

function SummaryCell({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex min-w-0 flex-col gap-0.5 rounded-xl border border-border/70 bg-background/40 px-2 py-1.5">
      <span className="truncate text-[9px] font-semibold uppercase leading-none tracking-[0.08em] text-muted-foreground">
        {label}
      </span>
      <span className="n-mono truncate text-xs font-semibold leading-4 tabular-nums text-foreground">{value}</span>
    </div>
  );
}

/**
 * Timeline settings popover. In the compact header it owns Duration, Speed,
 * Presets and Zoom; in the full header those stay inline and it holds a
 * playback summary, Static preview, Snap and the onboarding hint.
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
    const height = panel?.offsetHeight || (compact ? 440 : 260);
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
      data-tier={tier}
      style={{ position: 'fixed', left: position?.left ?? 0, top: position?.top ?? 0, width: PANEL_WIDTH }}
      className={cn(
        'z-[80] flex max-h-[min(92dvh,600px)] flex-col gap-2 overflow-y-auto p-3 outline-none',
        PANEL_SURFACE,
        position ? 'opacity-100' : 'invisible',
      )}
    >
      <div className="flex items-center justify-between gap-2">
        <div className="flex min-w-0 items-center gap-2">
          <span
            aria-hidden="true"
            className="grid size-7 shrink-0 place-items-center rounded-lg border border-primary/35 bg-primary/15 text-[color:var(--nocturne-lilac)] shadow-[inset_0_1px_0_rgba(221,221,245,0.08)]"
          >
            <SlidersHorizontal className="size-3.5" />
          </span>
          <div className="min-w-0">
            <div className="truncate text-xs font-semibold leading-4 text-foreground">{t('timeline.settings')}</div>
            <div className="n-mono truncate text-[10px] leading-4 text-muted-foreground">
              {duration.toFixed(1)}s · {playbackSpeed}x · {percent}%
            </div>
          </div>
        </div>
        <button
          type="button"
          aria-label={t('common.close')}
          onClick={() => {
            onClose();
            anchorRef.current?.focus({ preventScroll: true });
          }}
          className="inline-flex size-7 shrink-0 cursor-pointer items-center justify-center rounded-lg text-muted-foreground outline-none transition-colors hover:bg-muted hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring pointer-coarse:size-11"
        >
          <X className="size-4" aria-hidden="true" />
        </button>
      </div>

      {compact ? (
        <div className="flex flex-col gap-1.5">
          <SettingsSectionLabel>{t('timeline.playback')}</SettingsSectionLabel>
          <div className="flex items-center justify-between gap-3 rounded-xl border border-border/70 bg-background/40 py-1 pl-2.5 pr-1 pointer-coarse:py-0">
            <span className="text-xs font-medium text-foreground">{t('timeline.duration')}</span>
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
          <div className="flex flex-col gap-1">
            <span className="text-[11px] font-medium text-muted-foreground">{t('timeline.speed')}</span>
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
                      'n-mono inline-flex h-8 cursor-pointer items-center justify-center rounded-lg border text-[11px] font-medium outline-none transition-colors focus-visible:ring-2 focus-visible:ring-ring pointer-coarse:h-11',
                      active
                        ? 'border-primary/60 bg-primary/20 text-foreground shadow-[inset_0_1px_0_rgba(221,221,245,0.12)] ring-1 ring-inset ring-primary/40'
                        : 'border-border/80 bg-background/60 text-muted-foreground hover:border-border hover:bg-muted hover:text-foreground',
                    )}
                  >
                    {speed}x
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      ) : (
        <div className="flex flex-col gap-1.5">
          <SettingsSectionLabel>{t('timeline.playback')}</SettingsSectionLabel>
          <div className="grid grid-cols-3 gap-1.5">
            <SummaryCell label={t('timeline.duration')} value={`${duration.toFixed(1)}s`} />
            <SummaryCell label={t('timeline.speed')} value={`${playbackSpeed}x`} />
            <SummaryCell label={t('timeline.zoomShort')} value={`${percent}%`} />
          </div>
        </div>
      )}

      <div className="flex flex-col gap-1.5">
        <SettingsSectionLabel>{t('timeline.behavior')}</SettingsSectionLabel>
        <div className="flex flex-col overflow-hidden rounded-xl border border-border/70 bg-background/40">
          <SettingsToggleRow
            icon={Frame}
            label={t('timeline.static')}
            hint={t('timeline.staticHint')}
            checked={staticPreview}
            onCheckedChange={(checked) => {
              onStaticPreview(checked);
              playSound(checked ? 'toggleOn' : 'toggleOff');
            }}
          />
          <span aria-hidden="true" className="mx-2.5 h-px bg-border/60" />
          <SettingsToggleRow
            icon={Magnet}
            label={t('timeline.snap')}
            hint={t('timeline.snapHint')}
            checked={snapEnabled}
            onCheckedChange={(checked) => {
              onSnapEnabled(checked);
              playSound(checked ? 'toggleOn' : 'toggleOff');
            }}
          />
        </div>
      </div>

      {compact ? (
        <>
          <div className="flex flex-col gap-1.5 border-t border-border/70 pt-2">
            <button
              type="button"
              disabled={presetsDisabled}
              aria-label={t('timeline.preset')}
              aria-expanded={presetsOpen}
              title={presetsDisabled ? t('timeline.presetHint') : t('timeline.preset')}
              data-testid="timeline-preset-button"
              onClick={() => setPresetsOpen((value) => !value)}
              className="group inline-flex h-9 w-full shrink-0 cursor-pointer items-center justify-between gap-2 rounded-xl border border-border/80 bg-background/60 px-2 text-xs font-medium text-foreground shadow-[inset_0_1px_0_rgba(221,221,245,0.05)] outline-none transition-colors hover:border-primary/50 hover:bg-muted/50 focus-visible:ring-2 focus-visible:ring-ring disabled:pointer-events-none disabled:opacity-40 pointer-coarse:h-11"
            >
              <span className="inline-flex min-w-0 items-center gap-2">
                <span
                  aria-hidden="true"
                  className="grid size-6 shrink-0 place-items-center rounded-md border border-primary/30 bg-primary/15 text-[color:var(--nocturne-lilac)] transition-colors group-hover:border-primary/50 group-hover:bg-primary/25"
                >
                  <WandSparkles className="size-3.5" />
                </span>
                <span className="truncate">{t('timeline.preset')}</span>
              </span>
              <ChevronDown
                className={cn('size-3.5 shrink-0 text-muted-foreground transition-transform', presetsOpen && 'rotate-180')}
                aria-hidden="true"
              />
            </button>
            {presetsOpen ? (
              <div
                role="menu"
                aria-label={t('timeline.preset')}
                className="grid grid-cols-2 gap-1 rounded-xl border border-border/70 bg-background/60 p-1.5 shadow-[inset_0_1px_2px_rgba(0,0,0,0.2)]"
              >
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
          <div className="flex flex-col gap-1.5 border-t border-border/70 pt-2">
            <SettingsSectionLabel hint={`${percent}%`}>{t('timeline.zoom')}</SettingsSectionLabel>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                aria-label={t('timeline.zoomOut')}
                onClick={() => onTimelineZoom(Math.max(0.5, Math.round((timelineZoom - 0.25) * 100) / 100))}
                className="inline-flex size-9 shrink-0 cursor-pointer items-center justify-center rounded-xl border border-border/80 bg-background/60 text-muted-foreground outline-none transition-colors hover:border-border hover:bg-muted hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring pointer-coarse:size-11"
              >
                <Minus className="size-4" aria-hidden="true" />
              </button>
              <button
                type="button"
                title={t('timeline.zoomFit')}
                aria-label={`${percent}% ${t('timeline.zoomFit')}`}
                onClick={() => onTimelineZoom(1)}
                className="n-mono h-9 min-w-0 flex-1 cursor-pointer rounded-xl border border-border/80 bg-background/60 px-2 text-xs font-medium tabular-nums text-foreground outline-none transition-colors hover:border-primary/45 hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring pointer-coarse:h-11"
              >
                {percent}%
              </button>
              <button
                type="button"
                aria-label={t('timeline.zoomIn')}
                onClick={() => onTimelineZoom(Math.min(4, Math.round((timelineZoom + 0.25) * 100) / 100))}
                className="inline-flex size-9 shrink-0 cursor-pointer items-center justify-center rounded-xl border border-border/80 bg-background/60 text-muted-foreground outline-none transition-colors hover:border-border hover:bg-muted hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring pointer-coarse:size-11"
              >
                <Plus className="size-4" aria-hidden="true" />
              </button>
            </div>
          </div>
        </>
      ) : (
        <div className="flex items-start gap-2 rounded-xl border border-border/70 bg-background/40 px-2.5 py-2">
          <span
            aria-hidden="true"
            className="mt-0.5 grid size-5 shrink-0 place-items-center rounded-md border border-border/70 bg-card/70 text-muted-foreground"
          >
            <Info className="size-3" />
          </span>
          <p className="text-[11px] leading-relaxed text-muted-foreground">{t('timeline.hint')}</p>
        </div>
      )}
    </div>,
    document.body,
  );
}
