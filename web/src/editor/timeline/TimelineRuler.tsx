import { forwardRef, type KeyboardEvent as ReactKeyboardEvent, type PointerEvent as ReactPointerEvent } from 'react';
import { useI18n } from '@/i18n/provider';
import { cn } from '@/lib/utils';
import { formatTime } from '../motion';
import { computeRulerTicks } from './timelineLayout';

export interface TimelineRulerProps {
  duration: number;
  laneWidth: number;
  playhead: number;
  scrubTime: number | null;
  onPointerDown: (event: ReactPointerEvent<HTMLDivElement>) => void;
  onKeyDown: (event: ReactKeyboardEvent<HTMLDivElement>) => void;
}

/**
 * Sticky time ruler with density-aware ticks, an elapsed progress rail, a
 * ringed playhead knob and a scrub bubble. Exposes a real slider role with
 * value text for assistive tech.
 */
export const TimelineRuler = forwardRef<HTMLDivElement, TimelineRulerProps>(function TimelineRuler(
  { duration, laneWidth, playhead, scrubTime, onPointerDown, onKeyDown },
  ref,
) {
  const { t } = useI18n();
  const ticks = computeRulerTicks(duration, laneWidth);
  const shownTime = scrubTime ?? playhead;
  const percent = duration > 0 ? Math.min(100, Math.max(0, (shownTime / duration) * 100)) : 0;
  const bubbleAlign = percent < 14 ? 'start' : percent > 86 ? 'end' : 'center';
  const knobAlign = percent <= 1 ? 'start' : percent >= 99 ? 'end' : 'center';

  return (
    <div
      ref={ref}
      role="slider"
      tabIndex={0}
      aria-label={t('timeline.scrub')}
      aria-orientation="horizontal"
      aria-valuemin={0}
      aria-valuemax={duration}
      aria-valuenow={Math.round(playhead * 1000) / 1000}
      aria-valuetext={`${formatTime(shownTime)} / ${duration.toFixed(1)}s`}
      data-testid="timeline-ruler"
      onPointerDown={onPointerDown}
      onKeyDown={onKeyDown}
      className="group/ruler relative h-full cursor-ew-resize touch-none select-none outline-none transition-colors hover:bg-card/25 focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring"
    >
      <span
        aria-hidden="true"
        data-testid="timeline-ruler-progress"
        className="pointer-events-none absolute bottom-0 left-0 z-[5] block h-[2px] rounded-r-full bg-primary/65"
        style={{ width: `${percent}%` }}
      />

      {ticks.map((tick) => (
        <span
          key={`${tick.time}-${tick.major ? 'major' : 'minor'}`}
          aria-hidden="true"
          data-ruler-tick={tick.major ? 'major' : 'minor'}
          data-tick-time={tick.time}
          className="pointer-events-none absolute inset-y-0"
          style={{ left: `${tick.left}%` }}
        >
          <span
            className={cn(
              'absolute bottom-0 block w-px',
              tick.major ? 'h-2.5 bg-muted-foreground/55' : 'h-1.5 bg-border',
            )}
            style={tick.left >= 100 ? { transform: 'translateX(-100%)' } : undefined}
          />
          {tick.major && tick.label ? (
            <span
              className="n-mono absolute top-1.5 block whitespace-nowrap text-[10px] font-medium leading-none tabular-nums text-muted-foreground transition-colors group-hover/ruler:text-foreground/80"
              style={{
                transform: tick.align === 'start' ? 'none' : tick.align === 'end' ? 'translateX(-100%)' : 'translateX(-50%)',
              }}
            >
              {tick.label}
            </span>
          ) : null}
        </span>
      ))}

      <span
        aria-hidden="true"
        data-testid="timeline-playhead-knob"
        className="pointer-events-none absolute bottom-[-7px] z-20 grid size-3.5 place-items-center rounded-full border-2 border-primary bg-background shadow-[0_0_0_3px_color-mix(in_srgb,var(--primary)_22%,transparent),0_4px_10px_-2px_rgba(0,0,0,0.55)]"
        style={{
          left: `${percent}%`,
          transform:
            knobAlign === 'start'
              ? 'translateX(0)'
              : knobAlign === 'end'
                ? 'translateX(-100%)'
                : 'translateX(-50%)',
        }}
      >
        <span className="block size-1 rounded-full bg-primary" />
      </span>

      {scrubTime !== null ? (
        <span
          aria-hidden="true"
          data-testid="timeline-time-bubble"
          className="n-mono pointer-events-none absolute top-[calc(100%+6px)] z-40 block whitespace-nowrap rounded-lg border border-primary/50 bg-card px-2 py-1 text-[10px] font-semibold leading-none text-foreground shadow-[0_12px_28px_-10px_rgba(0,0,0,0.85),inset_0_1px_0_rgba(221,221,245,0.08)]"
          style={{
            left: `${percent}%`,
            transform: bubbleAlign === 'start' ? 'translateX(-8px)' : bubbleAlign === 'end' ? 'translateX(calc(-100% + 8px))' : 'translateX(-50%)',
          }}
        >
          {formatTime(scrubTime)}
        </span>
      ) : null}
    </div>
  );
});
