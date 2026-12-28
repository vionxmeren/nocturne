import { Bin as Trash, Plus } from '@keyline-icons/react';
import { useMemo } from 'react';
import type { Easing, Layer, MotionPathPoint } from '@nocturne/core';
import { useI18n } from '@/i18n/provider';
import { cn } from '@/lib/utils';
import { IconButton } from '@/components/ui/icon-button';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { EASING_OPTIONS } from '../motion';
import { activeCardOf, useEditorStore } from '../store';
import { CONTROL_CLASS, DANGER_BUTTON, NumberControl, SECONDARY_BUTTON } from './controls';

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

function PathPreview({ points }: { points: MotionPathPoint[] }) {
  const { t } = useI18n();
  const geometry = useMemo(() => {
    const width = 240;
    const height = 72;
    const pad = 14;
    const xs = points.map((point) => point.x);
    const ys = points.map((point) => point.y);
    const minX = Math.min(...xs);
    const maxX = Math.max(...xs);
    const minY = Math.min(...ys);
    const maxY = Math.max(...ys);
    const spanX = maxX - minX;
    const spanY = maxY - minY;
    const innerW = width - pad * 2;
    const innerH = height - pad * 2;
    const mapX = (x: number) => (spanX < 0.001 ? width / 2 : pad + ((x - minX) / spanX) * innerW);
    const mapY = (y: number) => (spanY < 0.001 ? height / 2 : pad + ((y - minY) / spanY) * innerH);
    const coords = points.map((point) => ({ x: mapX(point.x), y: mapY(point.y) }));
    return { width, height, coords, polyline: coords.map((point) => `${point.x.toFixed(1)},${point.y.toFixed(1)}`).join(' ') };
  }, [points]);
  return (
    <svg
      viewBox={`0 0 ${geometry.width} ${geometry.height}`}
      className="h-[72px] w-full rounded-lg border border-border/70 bg-card/40"
      role="img"
      aria-label={t('inspector.pathPreview')}
      data-testid="motion-path-preview"
    >
      <title>{t('inspector.pathPreview')}</title>
      <polyline
        points={geometry.polyline}
        fill="none"
        stroke="currentColor"
        className="text-primary/70"
        strokeWidth="1.5"
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeDasharray="3 3"
      />
      {geometry.coords.map((point, index) => (
        <circle
          key={index}
          cx={point.x}
          cy={point.y}
          r={index === 0 || index === geometry.coords.length - 1 ? 4 : 3}
          className={index === 0 || index === geometry.coords.length - 1 ? 'fill-primary stroke-background' : 'fill-background stroke-primary'}
          strokeWidth="1.5"
        />
      ))}
    </svg>
  );
}

function PointRow({
  index,
  point,
  duration,
  disabled,
  canRemove,
  onChange,
  onRemove,
}: {
  index: number;
  point: MotionPathPoint;
  duration: number;
  disabled?: boolean;
  canRemove: boolean;
  onChange: (patch: Partial<MotionPathPoint>, coalesceKey: string) => void;
  onRemove: () => void;
}) {
  const { t } = useI18n();
  const ease = point.ease ?? 'linear';
  const optionsMatch = EASING_OPTIONS.some((option) => option.value === ease);
  const easeOptions = optionsMatch ? EASING_OPTIONS : [...EASING_OPTIONS, { value: ease, labelKey: 'easing.custom' }];
  const easeLabel = t((easeOptions.find((option) => option.value === ease) ?? easeOptions[0]!).labelKey);
  return (
    <div className="flex flex-col gap-1.5 rounded-lg border border-border/70 bg-card/40 p-2" data-testid={`motion-path-point-${index}`}>
      <div className="flex min-h-6 items-center justify-between gap-1">
        <span className="min-w-0 truncate text-[11px] font-medium text-muted-foreground">
          {t('timeline.pathPoint', { index: index + 1 })}
        </span>
        <IconButton
          label={t('timeline.removePoint')}
          size="sm"
          tone="danger"
          disabled={!canRemove || disabled}
          onClick={onRemove}
          className="-my-1"
        >
          <Trash className="size-3.5" aria-hidden="true" />
        </IconButton>
      </div>
      <div className="grid grid-cols-3 gap-1">
        <NumberControl
          label={t('timeline.pathTime')}
          value={point.t}
          min={0}
          max={duration}
          step={0.05}
          unit="s"
          commitMode="blur"
          disabled={disabled}
          onChange={(value) => {
            if (value === undefined) return;
            onChange({ t: Math.round(clamp(value, 0, duration) * 1000) / 1000 }, `path:${index}:t`);
          }}
        />
        <NumberControl
          label="X"
          value={point.x}
          step={1}
          unit="px"
          commitMode="blur"
          disabled={disabled}
          onChange={(value) => {
            if (value === undefined) return;
            onChange({ x: Math.round(value * 100) / 100 }, `path:${index}:x`);
          }}
        />
        <NumberControl
          label="Y"
          value={point.y}
          step={1}
          unit="px"
          commitMode="blur"
          disabled={disabled}
          onChange={(value) => {
            if (value === undefined) return;
            onChange({ y: Math.round(value * 100) / 100 }, `path:${index}:y`);
          }}
        />
      </div>
      <Select
        value={ease}
        onValueChange={(value) =>
          onChange({ ease: value === 'linear' ? undefined : (value as Easing) }, `path:${index}:ease`)
        }
        disabled={disabled}
        className="w-full"
      >
        <SelectTrigger
          aria-label={`${t('inspector.easingForPoint', { index: index + 1 })}: ${easeLabel}`}
          radius={14}
          className={cn(CONTROL_CLASS, 'flex items-center justify-between gap-2 px-2.5 text-left')}
        >
          <SelectValue placeholder={t('easing.linear')} />
        </SelectTrigger>
        <SelectContent>
          {easeOptions.map((option) => (
            <SelectItem key={option.value} value={option.value}>
              {t(option.labelKey)}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  );
}



export function MotionPathEditor({ layer, disabled }: { layer: Layer; disabled?: boolean }) {
  const { t } = useI18n();
  const card = useEditorStore(activeCardOf);
  const setLayerPath = useEditorStore((state) => state.setLayerPath);
  const duration = card.timeline?.duration ?? 3;
  const points = layer.motion?.path?.points ?? [];
  const updatePoints = (next: MotionPathPoint[], coalesceKey?: string) => {
    if (next.length < 2) return;
    setLayerPath(layer.id, { points: next }, coalesceKey);
  };
  const patchPoint = (index: number, patch: Partial<MotionPathPoint>, key: string) => {
    const next = points.map((point, itemIndex) => (itemIndex === index ? { ...point, ...patch } : point));
    updatePoints(next, `path:${layer.id}:${key}`);
  };
  if (points.length < 2) {
    return (
      <button
        type="button"
        disabled={disabled}
        className={cn(SECONDARY_BUTTON, 'w-full')}
        onClick={() =>
          setLayerPath(layer.id, {
            points: [
              { t: 0, x: 0, y: 0, ease: 'ease-out' },
              { t: Math.min(duration, 1), x: 60, y: -24 },
            ],
          })
        }
      >
        <Plus className="size-3.5" aria-hidden="true" />
        {t('timeline.addPath')}
      </button>
    );
  }
  return (
    <div className="flex flex-col gap-2 rounded-lg border border-border bg-card/40 p-2" data-testid="motion-path-editor">
      <div className="flex items-center justify-between gap-2">
        <span className="min-w-0 truncate text-[11px] font-medium text-foreground">{t('timeline.motionPath')}</span>
        <button
          type="button"
          disabled={disabled}
          className={cn(DANGER_BUTTON, 'h-7 w-auto shrink-0 border-transparent bg-transparent px-2 text-muted-foreground hover:text-destructive pointer-coarse:h-11')}
          onClick={() => setLayerPath(layer.id, null)}
        >
          {t('timeline.removePath')}
        </button>
      </div>
      <PathPreview points={points} />
      {points.map((point, index) => (
        <PointRow
          key={`${index}:${point.t}:${point.x}:${point.y}`}
          index={index}
          point={point}
          duration={duration}
          disabled={disabled}
          canRemove={points.length > 2}
          onChange={(patch, key) => patchPoint(index, patch, key)}
          onRemove={() => updatePoints(points.filter((_, itemIndex) => itemIndex !== index), `path:${layer.id}:remove`)}
        />
      ))}
      <button
        type="button"
        disabled={disabled}
        className={cn(SECONDARY_BUTTON, 'w-full')}
        onClick={() => {
          const last = points[points.length - 1]!;
          updatePoints(
            [
              ...points,
              {
                t: Math.round(clamp(last.t + 0.5, 0, duration) * 1000) / 1000,
                x: Math.round((last.x + 30) * 100) / 100,
                y: Math.round((last.y - 12) * 100) / 100,
              },
            ],
            `path:${layer.id}:add`,
          );
        }}
      >
        <Plus className="size-3.5" aria-hidden="true" />
        {t('timeline.addPoint')}
      </button>
    </div>
  );
}

