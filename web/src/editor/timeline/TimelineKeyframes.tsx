import type { KeyboardEvent as ReactKeyboardEvent, PointerEvent as ReactPointerEvent } from 'react';
import type { Keyframe, MotionProperty } from '@nocturne/core';
import { useI18n } from '@/i18n/provider';
import { cn } from '@/lib/utils';
import { EASING_OPTIONS, formatMotionValue, formatTime } from '../motion';

export interface TimelineKeyframeButtonProps {
  layerId: string;
  property: MotionProperty;
  index: number;
  time: number;
  value: Keyframe['v'];
  ease: Keyframe['ease'];
  duration: number;
  selected: boolean;
  onPointerDown: (event: ReactPointerEvent<HTMLButtonElement>) => void;
  onClick: (event: React.MouseEvent<HTMLButtonElement>) => void;
  onContextMenu: (event: React.MouseEvent<HTMLButtonElement>) => void;
  onKeyDown: (event: ReactKeyboardEvent<HTMLButtonElement>) => void;
}

/**
 * Single keyframe button inside a property lane. Keeps a generous hit area
 * (24 px fine, 44 px coarse) while drawing a crisp 10 px diamond. Linear keys
 * are hollow, eased keys carry a fill, and the selected key gets an iris halo.
 */
export function TimelineKeyframeButton({
  layerId,
  property,
  index,
  time,
  value,
  ease,
  duration,
  selected,
  onPointerDown,
  onClick,
  onContextMenu,
  onKeyDown,
}: TimelineKeyframeButtonProps) {
  const { t } = useI18n();
  const label = t(`motion.props.${property}`);
  const shownValue = formatMotionValue(value);
  const easingLabel = t(
    EASING_OPTIONS.find((option) => option.value === (ease ?? 'linear'))?.labelKey ?? 'easing.linear',
  );
  const eased = Boolean(ease && ease !== 'linear');
  const percent = duration > 0 ? (time / duration) * 100 : 0;

  return (
    <button
      type="button"
      aria-label={`${label} ${formatTime(time)} ${shownValue}`}
      aria-pressed={selected}
      title={`${formatTime(time)} · ${shownValue} · ${easingLabel}`}
      data-testid={`timeline-key-${layerId}-${property}-${index}`}
      data-key-layer={layerId}
      data-key-property={property}
      data-key-index={index}
      onPointerDown={onPointerDown}
      onClick={onClick}
      onContextMenu={onContextMenu}
      onKeyDown={onKeyDown}
      className="absolute top-1/2 grid size-6 -translate-x-1/2 -translate-y-1/2 cursor-pointer place-items-center rounded-full outline-none focus-visible:ring-2 focus-visible:ring-ring pointer-coarse:size-11"
      style={{ left: `${percent}%` }}
    >
      <span
        aria-hidden="true"
        className={cn(
          'block size-2.5 rotate-45 border transition-[background-color,box-shadow,border-color]',
          selected
            ? 'border-primary bg-primary shadow-[0_0_0_3px_color-mix(in_srgb,var(--primary)_32%,transparent)]'
            : eased
              ? 'border-primary bg-primary/45 hover:bg-primary/65'
              : 'border-primary bg-card hover:bg-primary/35',
        )}
      />
    </button>
  );
}
