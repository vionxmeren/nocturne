import {
  ChevronDown,
  ChevronUp,
  Minus,
  Pause,
  Play,
  Plus,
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
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Switch } from '@/components/ui/switch';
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

const HEADER_ICON_BUTTON = 'size-8 pointer-coarse:size-11';
const PRIMARY_PLAY =
  'inline-flex size-8 shrink-0 cursor-pointer items-center justify-center rounded-lg bg-primary text-primary-foreground outline-none transition-colors hover:bg-primary/90 focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background pointer-coarse:size-11';

/**
 * Quiet two-zone timeline header. Inline controls on wide desktop, a compact
 * transport plus settings trigger on narrow and touch tiers, and a pinned
 * collapse or expand control on the far right that never scrolls away.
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

  const loopSwitch = (
    <Switch
      checked={loop}
      ariaLabel={t('timeline.loop')}
      label={phone ? undefined : t('timeline.loop')}
      className={cn('gap-1.5 [&>label]:text-xs [&>label]:font-medium', phone && 'gap-0')}
      controlClassName="h-8 w-12 pointer-coarse:h-11 pointer-coarse:w-[52px]"
      onCheckedChange={(checked) => {
        onLoopChange(checked);
        playSound(checked ? 'toggleOn' : 'toggleOff');
      }}
    />
  );

  const transport = (
    <div className="flex shrink-0 items-center gap-1" role="group" aria-label={t('timeline.transport')}>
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
        'n-mono inline-flex h-8 shrink-0 cursor-pointer items-center gap-1 rounded-full border border-border bg-card/70 px-2.5 text-[11px] tabular-nums text-muted-foreground outline-none transition-colors hover:border-primary/45 hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring pointer-coarse:h-11 pointer-coarse:px-3',
        settingsOpen && 'border-primary/50 bg-primary/10 text-foreground',
      )}
    >
      {display}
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
        'relative inline-flex size-8 shrink-0 cursor-pointer items-center justify-center rounded-lg border border-border bg-card text-muted-foreground outline-none transition-colors hover:border-primary/50 hover:bg-muted hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring pointer-coarse:size-11',
        settingsOpen && 'border-primary/50 bg-primary/15 text-foreground ring-1 ring-inset ring-primary/45',
      )}
    >
      <SlidersHorizontal className="size-4" aria-hidden="true" />
      {staticPreview ? (
        <span aria-hidden="true" className="absolute right-1 top-1 block size-1.5 rounded-full bg-primary ring-2 ring-card" />
      ) : null}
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
        <Minus className="size-3.5" aria-hidden="true" />
      </IconButton>
      <button
        type="button"
        onClick={() => onTimelineZoom(1)}
        title={t('timeline.zoomFit')}
        aria-label={`${percent}% ${t('timeline.zoomFit')}`}
        className="n-mono inline-flex h-8 w-11 shrink-0 cursor-pointer items-center justify-center rounded-lg text-[11px] tabular-nums text-muted-foreground outline-none transition-colors hover:bg-muted hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring pointer-coarse:h-11 pointer-coarse:w-12"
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
        <Plus className="size-3.5" aria-hidden="true" />
      </IconButton>
    </div>
  );

  return (
    <div
      className={cn(
        'relative flex shrink-0 items-stretch border-b border-border bg-background',
        collapsed ? 'h-10 pointer-coarse:h-12' : 'min-h-11 pointer-coarse:min-h-12',
        !embedded && !collapsed && 'pointer-coarse:pt-1.5',
      )}
      data-testid="timeline-header"
      data-tier={tier}
    >
      <div
        className={cn(
          'flex min-w-0 flex-1 items-center gap-1.5',
          phone ? 'flex-wrap content-center px-2' : collapsed ? 'px-2 sm:px-3' : 'px-2 sm:px-3',
        )}
      >
        {transport}
        {timeButton}
        {!full ? (
          <>
            {loopSwitch}
            {settingsButton}
          </>
        ) : (
          <>
            {loopSwitch}
            <span aria-hidden="true" className="mx-0.5 h-5 w-px shrink-0 bg-border" />
            <TimelineNumberInput
              label={t('timeline.duration')}
              value={duration}
              min={0.1}
              max={120}
              step={0.1}
              unit="s"
              precision={2}
              testId="timeline-duration-input"
              className="w-[72px]"
              onCommit={onDurationCommit}
            />
            <div className="w-[58px] shrink-0">
              <Select
                value={String(playbackSpeed)}
                onValueChange={(value) => {
                  onPlaybackSpeed(Number(value));
                  playSound('select');
                }}
              >
                <SelectTrigger
                  className="h-8 w-full rounded-lg px-2 text-[11px] pointer-coarse:h-11"
                  aria-label={t('timeline.speed')}
                >
                  <SelectValue placeholder={String(playbackSpeed)} />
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
            <DropdownMenu>
              <DropdownMenuTrigger>
                <button
                  type="button"
                  disabled={presetsDisabled}
                  aria-label={t('timeline.preset')}
                  title={presetsDisabled ? t('timeline.presetHint') : t('timeline.preset')}
                  data-testid="timeline-preset-button"
                  className="inline-flex h-8 shrink-0 cursor-pointer items-center gap-1.5 rounded-lg border border-border bg-card px-2.5 text-[11px] font-medium text-foreground outline-none transition-colors hover:border-primary/50 focus-visible:ring-2 focus-visible:ring-ring disabled:pointer-events-none disabled:opacity-40 pointer-coarse:h-11"
                >
                  <WandSparkles className="size-3.5 text-primary" aria-hidden="true" />
                  <span>{t('timeline.preset')}</span>
                </button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-52">
                <DropdownMenuLabel>{t('timeline.preset')}</DropdownMenuLabel>
                {MOTION_PRESET_NAMES.map((name) => (
                  <DropdownMenuItem
                    key={name}
                    onSelect={() => {
                      onPreset(name);
                    }}
                  >
                    <span className="flex w-full items-center justify-between gap-2">
                      <span>{t(`motion.presets.${name}`)}</span>
                      <ChevronDown className="size-3.5 -rotate-90 text-muted-foreground" aria-hidden="true" />
                    </span>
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
