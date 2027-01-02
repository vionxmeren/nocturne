import {
  ChevronDown,
  ChevronUp,
  Minus,
  Pause,
  Play,
  Plus,
  Repeat,
  Replay,
  SlidersHorizontal,
  Square,
  WandSparkles,
} from '@keyline-icons/react';
import { useCallback, useRef, useState } from 'react';
import { MOTION_PRESET_NAMES, type MotionPresetName } from '@nocturne/core';
import { useI18n } from '@/i18n/provider';
import { playSound } from '@/lib/sound';
import { cn } from '@/lib/utils';
import { IconButton } from '@/components/ui/icon-button';
import { Tooltip } from '@/components/ui/tooltip';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { MENU_PANEL_CLASS, MENU_ROW_CLASS, MenuItemIcon, MenuItemText, MenuSectionLabel } from '../components/toolbar/MenuKit';
import { SHORTCUTS, TooltipHint } from '../components/toolbar/ToolbarKit';
import { TimelineNumberInput } from './TimelineNumberInput';
import { TimelineSettings } from './TimelineSettings';
import { timeDisplay, type TimelineHeaderTier } from './timelineLayout';

const SPEED_OPTIONS = [0.25, 0.5, 1, 1.5, 2] as const;

export interface TimelineHeaderProps {
  tier: TimelineHeaderTier;
  embedded: boolean;
  open: boolean;
  collapsed: boolean;
  duration: number;
  playhead: number;
  playing: boolean;
  loop: boolean;
  staticPreview: boolean;
  snapEnabled: boolean;
  playbackSpeed: number;
  timelineZoom: number;
  selectedLayerCount: number;
  onTogglePlay: () => void;
  onStop: () => void;
  onReplay: () => void;
  onLoopChange: (checked: boolean) => void;
  onToggleCollapse: () => void;
  onDurationCommit: (value: number) => void;
  onPlaybackSpeed: (speed: number) => void;
  onStaticPreview: (value: boolean) => void;
  onSnapEnabled: (value: boolean) => void;
  onTimelineZoom: (zoom: number) => void;
  onPreset: (name: MotionPresetName) => void;
}

/** Shared 32px / 44px geometry for every icon action in the timeline header. */
const HEADER_ICON_BUTTON = 'size-8 rounded-lg pointer-coarse:size-11';
/** Shared boxed control surface for readouts, fields, toggles and menu triggers. */
const HEADER_CONTROL =
  'inline-flex h-8 shrink-0 items-center rounded-lg border border-border/70 bg-card/60 text-[11px] text-foreground shadow-[inset_0_1px_0_rgba(221,221,245,0.05)] outline-none transition-colors hover:border-primary/45 hover:bg-muted/50 focus-visible:ring-2 focus-visible:ring-ring pointer-coarse:h-11';
const HEADER_FIELD_FOCUS = 'focus-within:border-primary/60 focus-within:bg-card/80 focus-within:ring-2 focus-within:ring-ring/40';
const HEADER_INLINE_LABEL =
  'select-none text-[9px] font-semibold uppercase leading-none tracking-[0.09em] text-muted-foreground';
const HEADER_DIVIDER = <span aria-hidden="true" className="mx-0.5 h-4 w-px shrink-0 bg-border/80" />;
const PRIMARY_PLAY =
  'inline-flex size-8 shrink-0 cursor-pointer items-center justify-center rounded-lg bg-primary text-primary-foreground shadow-[0_6px_16px_-8px_color-mix(in_srgb,var(--primary)_85%,transparent),inset_0_1px_0_rgba(255,255,255,0.18)] outline-none transition-[background-color,transform] hover:bg-primary/90 active:scale-95 focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background pointer-coarse:size-11';

/**
 * One-row timeline header. Every control shares the 32px fine-pointer / 44px
 * coarse height and 10px radius: media actions are quiet icon buttons with a
 * single filled Play button, while readouts, fields, toggles and menu triggers
 * share one boxed surface. On narrow and touch tiers the transport, time,
 * loop toggle and settings trigger stay in one row, and the collapse control
 * stays pinned to the right edge.
 */
export function TimelineHeader({
  tier,
  embedded,
  open,
  collapsed,
  duration,
  playhead,
  playing,
  loop,
  staticPreview,
  snapEnabled,
  playbackSpeed,
  timelineZoom,
  selectedLayerCount,
  onTogglePlay,
  onStop,
  onReplay,
  onLoopChange,
  onToggleCollapse,
  onDurationCommit,
  onPlaybackSpeed,
  onStaticPreview,
  onSnapEnabled,
  onTimelineZoom,
  onPreset,
}: TimelineHeaderProps) {
  const { t } = useI18n();
  const [settingsOpen, setSettingsOpen] = useState(false);
  const anchorRef = useRef<HTMLElement | null>(null);
  const full = tier === 'full';
  const phone = tier === 'phone';

  const closeSettings = useCallback(() => setSettingsOpen(false), []);
  const toggleSettings = (event: React.MouseEvent<HTMLElement>) => {
    anchorRef.current = event.currentTarget;
    setSettingsOpen((value) => !value);
  };

  const display = timeDisplay(playhead, duration);
  const percent = Math.round(timelineZoom * 100);
  const presetsDisabled = selectedLayerCount === 0;

  const loopToggle = (
    <Tooltip content={<TooltipHint label={t('timeline.loop')} keys={SHORTCUTS.loop} />} side="top">
      <button
        type="button"
        aria-label={t('timeline.loop')}
        aria-pressed={loop}
        data-testid="timeline-loop"
        onClick={() => {
          onLoopChange(!loop);
          playSound(loop ? 'toggleOff' : 'toggleOn');
        }}
        className={cn(
          HEADER_CONTROL,
          'gap-1.5 px-2.5 font-medium',
          !full && 'w-8 justify-center px-0 pointer-coarse:w-11',
          loop &&
            'border-primary/55 bg-primary/15 text-foreground ring-1 ring-inset ring-primary/40 hover:border-primary/60 hover:bg-primary/20',
        )}
      >
        <Repeat className="size-4 shrink-0" aria-hidden="true" />
        {full ? <span>{t('timeline.loop')}</span> : null}
      </button>
    </Tooltip>
  );

  const transport = (
    <div className="flex shrink-0 items-center gap-0.5" role="group" aria-label={t('timeline.transport')}>
      <button
        type="button"
        aria-label={playing ? t('timeline.pause') : t('timeline.play')}
        data-testid="timeline-play"
        onClick={() => {
          onTogglePlay();
          playSound(playing ? 'pause' : 'play');
        }}
        className={PRIMARY_PLAY}
      >
        {playing ? <Pause className="size-4" aria-hidden="true" /> : <Play className="size-4" aria-hidden="true" />}
      </button>
      <IconButton
        label={t('timeline.stop')}
        tooltipSide="top"
        size="sm"
        className={HEADER_ICON_BUTTON}
        onClick={() => {
          onStop();
          playSound('pause');
        }}
      >
        <Square className="size-3.5" aria-hidden="true" />
      </IconButton>
      <IconButton
        label={t('timeline.replay')}
        tooltipSide="top"
        size="sm"
        className={HEADER_ICON_BUTTON}
        onClick={() => {
          onReplay();
          playSound('play');
        }}
      >
        <Replay className="size-4" aria-hidden="true" />
      </IconButton>
    </div>
  );

  const timeButton = (
    <button
      type="button"
      data-testid="timeline-time"
      aria-label={`${display}, ${t('timeline.settings')}`}
      aria-haspopup="dialog"
      aria-expanded={settingsOpen}
      title={t('timeline.settings')}
      onClick={toggleSettings}
      className={cn(
        HEADER_CONTROL,
        'group gap-1 px-2.5 text-muted-foreground',
        settingsOpen && 'border-primary/55 bg-primary/10 text-foreground',
      )}
    >
      <span className="n-mono whitespace-nowrap leading-none tabular-nums">
        <span className="font-semibold text-foreground">{playhead.toFixed(2)}s</span>
        <span className="px-px text-muted-foreground/70"> / </span>
        <span>{duration.toFixed(1)}s</span>
      </span>
    </button>
  );

  const settingsButton = (
    <button
      type="button"
      data-testid="timeline-settings-button"
      aria-label={t('timeline.settings')}
      aria-haspopup="dialog"
      aria-expanded={settingsOpen}
      title={t('timeline.settings')}
      onClick={toggleSettings}
      className={cn(
        HEADER_CONTROL,
        'w-8 justify-center px-0 text-muted-foreground pointer-coarse:w-11',
        settingsOpen && 'border-primary/55 bg-primary/15 text-foreground ring-1 ring-inset ring-primary/45',
      )}
    >
      <SlidersHorizontal className="size-4" aria-hidden="true" />
    </button>
  );

  const zoomCluster = (
    <div className="flex shrink-0 items-center gap-0.5" role="group" aria-label={t('timeline.zoom')}>
      <IconButton
        label={t('timeline.zoomOut')}
        tooltipSide="top"
        size="sm"
        className={HEADER_ICON_BUTTON}
        onClick={() => onTimelineZoom(Math.max(0.5, Math.round((timelineZoom - 0.25) * 100) / 100))}
      >
        <Minus className="size-4" aria-hidden="true" />
      </IconButton>
      <button
        type="button"
        onClick={() => onTimelineZoom(1)}
        title={t('timeline.zoomFit')}
        aria-label={`${percent}% ${t('timeline.zoomFit')}`}
        className="n-mono inline-flex h-8 min-w-10 shrink-0 cursor-pointer items-center justify-center rounded-lg px-2 text-[11px] font-medium tabular-nums text-foreground/85 outline-none transition-colors hover:bg-muted/70 hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring pointer-coarse:h-11 pointer-coarse:min-w-12"
      >
        {percent}%
      </button>
      <IconButton
        label={t('timeline.zoomIn')}
        tooltipSide="top"
        size="sm"
        className={HEADER_ICON_BUTTON}
        onClick={() => onTimelineZoom(Math.min(4, Math.round((timelineZoom + 0.25) * 100) / 100))}
      >
        <Plus className="size-4" aria-hidden="true" />
      </IconButton>
    </div>
  );

  return (
    <div
      className={cn(
        'relative flex shrink-0 items-stretch border-b border-border bg-background',
        collapsed ? 'h-10 pointer-coarse:h-12' : 'min-h-11 pointer-coarse:min-h-12',
      )}
      data-testid="timeline-header"
      data-tier={tier}
    >
      <div
        className={cn(
          'flex min-w-0 flex-1 items-center gap-1',
          phone ? 'flex-wrap content-center gap-x-1 gap-y-1 px-2' : 'px-2 sm:px-3',
        )}
      >
        {transport}
        {timeButton}
        {!full ? (
          <>
            {loopToggle}
            {settingsButton}
          </>
        ) : (
          <>
            {loopToggle}
            {HEADER_DIVIDER}
            <div className="flex shrink-0 items-center gap-1" role="group" aria-label={t('timeline.playback')}>
              <div className={cn(HEADER_CONTROL, HEADER_FIELD_FOCUS, 'cursor-text gap-1.5 px-2.5')}>
                <span aria-hidden="true" className={HEADER_INLINE_LABEL}>
                  {t('timeline.duration')}
                </span>
                <TimelineNumberInput
                  label={t('timeline.duration')}
                  value={duration}
                  min={0.1}
                  max={120}
                  step={0.1}
                  unit="s"
                  precision={2}
                  testId="timeline-duration-input"
                  bare
                  className="w-8 text-[11px]"
                  onCommit={onDurationCommit}
                />
              </div>
              <div className={cn(HEADER_CONTROL, HEADER_FIELD_FOCUS, 'gap-1.5 px-2.5')}>
                <span aria-hidden="true" className={HEADER_INLINE_LABEL}>
                  {t('timeline.speed')}
                </span>
                <div className="flex shrink-0 items-center">
                  <Select
                    value={String(playbackSpeed)}
                    onValueChange={(value) => {
                      onPlaybackSpeed(Number(value));
                      playSound('select');
                    }}
                  >
                    <SelectTrigger
                      className="h-8 w-auto min-w-0 gap-1 rounded-md border-0 bg-transparent px-0 text-[11px] font-medium text-foreground shadow-none hover:border-0 focus-visible:ring-0 pointer-coarse:h-11"
                      aria-label={t('timeline.speed')}
                    >
                      <SelectValue placeholder={`${playbackSpeed}x`} />
                    </SelectTrigger>
                    <SelectContent>
                      {SPEED_OPTIONS.map((speed) => (
                        <SelectItem key={speed} value={String(speed)}>
                          {speed}x
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              </div>
            </div>
            <DropdownMenu>
              <DropdownMenuTrigger>
                <button
                  type="button"
                  disabled={presetsDisabled}
                  aria-label={t('timeline.preset')}
                  title={presetsDisabled ? t('timeline.presetHint') : t('timeline.preset')}
                  data-testid="timeline-preset-button"
                  className={cn(
                    HEADER_CONTROL,
                    'group gap-1.5 px-2.5 font-medium disabled:pointer-events-none disabled:opacity-40',
                  )}
                >
                  <span
                    aria-hidden="true"
                    className="grid size-5 shrink-0 place-items-center rounded-md border border-primary/30 bg-primary/15 text-[color:var(--nocturne-lilac)] transition-colors group-hover:border-primary/50 group-hover:bg-primary/25"
                  >
                    <WandSparkles className="size-3" />
                  </span>
                  <span>{t('timeline.preset')}</span>
                </button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className={cn(MENU_PANEL_CLASS, 'w-56')}>
                <MenuSectionLabel>{t('timeline.preset')}</MenuSectionLabel>
                {MOTION_PRESET_NAMES.map((name) => (
                  <DropdownMenuItem
                    key={name}
                    className={MENU_ROW_CLASS}
                    onSelect={() => {
                      onPreset(name);
                    }}
                  >
                    <MenuItemIcon icon={WandSparkles} />
                    <MenuItemText label={t(`motion.presets.${name}`)} />
                  </DropdownMenuItem>
                ))}
              </DropdownMenuContent>
            </DropdownMenu>
            <div className="ml-auto" />
            {zoomCluster}
          </>
        )}
      </div>

      {!embedded ? (
        <div className="flex shrink-0 items-center border-l border-border px-1 sm:px-1.5">
          <IconButton
            label={open ? t('timeline.collapse') : t('timeline.expand')}
            tooltipSide="top"
            size="sm"
            data-testid="timeline-collapse-button"
            className={HEADER_ICON_BUTTON}
            onClick={onToggleCollapse}
          >
            {open ? <ChevronDown className="size-4" aria-hidden="true" /> : <ChevronUp className="size-4" aria-hidden="true" />}
          </IconButton>
        </div>
      ) : null}

      <TimelineSettings
        open={settingsOpen}
        onClose={closeSettings}
        anchorRef={anchorRef}
        tier={tier}
        duration={duration}
        onDurationCommit={onDurationCommit}
        playbackSpeed={playbackSpeed}
        onPlaybackSpeed={onPlaybackSpeed}
        staticPreview={staticPreview}
        onStaticPreview={onStaticPreview}
        snapEnabled={snapEnabled}
        onSnapEnabled={onSnapEnabled}
        timelineZoom={timelineZoom}
        onTimelineZoom={onTimelineZoom}
        selectedLayerCount={selectedLayerCount}
        onPreset={onPreset}
      />
    </div>
  );
}
