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
 * are hollow, eased keys carry a fill, and every key gets a hover halo while
 * the selected key adds a filled iris halo, slightly larger diamond and ring.
 * Edge keys clamp 12 px inside the lane so keys at 0 and the duration stay
 * fully visible beside the sticky track column.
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
      data-key-eased={eased ? 'true' : 'false'}
      data-key-selected={selected ? 'true' : 'false'}
      onPointerDown={onPointerDown}
      onClick={onClick}
      onContextMenu={onContextMenu}
      onKeyDown={onKeyDown}
      className="group/key absolute top-1/2 z-[1] grid size-6 -translate-x-1/2 -translate-y-1/2 cursor-pointer place-items-center rounded-full outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background pointer-coarse:size-11"
      style={{ left: `clamp(12px, ${percent}%, calc(100% - 12px))` }}
    >
      <span
        aria-hidden="true"
        className={cn(
          'pointer-events-none absolute block rounded-full transition-[opacity,background-color,box-shadow] duration-150',
          selected
            ? 'size-6 bg-primary/15 opacity-100 shadow-[0_0_0_1px_color-mix(in_srgb,var(--primary)_55%,transparent)]'
            : 'size-5 bg-primary/10 opacity-0 group-hover/key:opacity-100 group-focus-visible/key:opacity-100',
        )}
      />
      <span
        aria-hidden="true"
        className={cn(
          'relative block rotate-45 border transition-[background-color,box-shadow,border-color,width,height] duration-150',
          selected
            ? 'size-3 border-primary bg-primary shadow-[0_0_0_3px_color-mix(in_srgb,var(--primary)_32%,transparent),inset_0_1px_0_rgba(255,255,255,0.28)]'
            : eased
              ? 'size-2.5 border-primary bg-primary/55 shadow-[inset_0_1px_0_rgba(255,255,255,0.2)] group-hover/key:bg-primary/80'
              : 'size-2.5 border-primary/90 bg-card group-hover/key:bg-primary/35',
        )}
      />
    </button>
  );
}
