import { Bin as TrashIcon, Copy, Keyframes, X } from '@keyline-icons/react';
import {
  useCallback,
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
} from 'react';
import { createPortal } from 'react-dom';
import type { Easing, Keyframe, Layer, MotionProperty } from '@nocturne/core';
import { useI18n } from '@/i18n/provider';
import { playSound } from '@/lib/sound';
import { cn } from '@/lib/utils';
import { openLayer } from '@/components/ui/focus';
import { IconButton } from '@/components/ui/icon-button';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { useEditorStore, type KeyframeRef } from '../store';
import {
  EASING_OPTIONS,
  FILL_COLOR_TOKENS,
  bezierOf,
  bezierString,
  formatMotionValue,
} from '../motion';
import { TimelineNumberInput } from './TimelineNumberInput';

export interface SelectedKeyInfo {
  ref: KeyframeRef;
  layer: Layer;
  property: MotionProperty;
  key: Keyframe;
}

export interface TimelineKeyEditorProps {
  keySelection: KeyframeRef[];
  selectedInfo: SelectedKeyInfo | null;
  commonEase: string;
  duration: number;
  compact: boolean;
  onDelete: () => void;
  onDuplicate: () => void;
}

const ACTION_BUTTON =
  'inline-flex size-8 shrink-0 cursor-pointer items-center justify-center rounded-lg border border-border/80 bg-card text-muted-foreground shadow-[inset_0_1px_0_rgba(221,221,245,0.05)] outline-none transition-colors hover:border-primary/45 hover:bg-muted hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring pointer-coarse:size-11';
const DANGER_BUTTON =
  'inline-flex size-8 shrink-0 cursor-pointer items-center justify-center rounded-lg border border-transparent text-muted-foreground outline-none transition-colors hover:bg-destructive/20 hover:text-destructive focus-visible:ring-2 focus-visible:ring-ring pointer-coarse:size-11';
const FIELD_CAPTION =
  'hidden select-none text-[9px] font-semibold uppercase leading-none tracking-[0.09em] text-muted-foreground sm:block';
const BAR_SURFACE =
  'shrink-0 border-b border-border bg-card/40 shadow-[inset_0_1px_0_rgba(221,221,245,0.04)]';
const CURVE_PANEL_WIDTH = 280;

/* Curve preview plot box inside the 132 x 96 viewBox. */
const PLOT = { left: 10, right: 122, top: 10, bottom: 86 } as const;

function plotX(value: number): number {
  return Math.round((PLOT.left + value * (PLOT.right - PLOT.left)) * 100) / 100;
}

function plotY(value: number): number {
  return Math.round((PLOT.bottom - value * (PLOT.bottom - PLOT.top)) * 100) / 100;
}

function CurveGlyph({ size = 14, curve = [0.42, 0, 0.58, 1] }: { size?: number; curve?: readonly [number, number, number, number] }) {
  const x = (value: number) => Math.round((1.5 + value * 13) * 100) / 100;
  const y = (value: number) => Math.round((14.5 - value * 13) * 100) / 100;
  return (
    <svg width={size} height={size} viewBox="0 0 16 16" aria-hidden="true" className="shrink-0">
      <path
        d={`M 1.5 14.5 C ${x(curve[0])} ${y(curve[1])}, ${x(curve[2])} ${y(curve[3])}, 14.5 1.5`}
        fill="none"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinecap="round"
      />
    </svg>
  );
}

function sameCurve(a: readonly number[], b: readonly number[]): boolean {
  return a.length === b.length && a.every((value, index) => Math.abs(value - b[index]!) < 1e-6);
}

function CurvePreview({ curve, panelId }: { curve: [number, number, number, number]; panelId: string }) {
  const c1x = plotX(curve[0]);
  const c1y = plotY(curve[1]);
  const c2x = plotX(curve[2]);
  const c2y = plotY(curve[3]);
  // Cubic Bezier midpoint at t = 0.5, drawn as a small readout dot.
  const midX = Math.round(((PLOT.left + 3 * c1x + 3 * c2x + PLOT.right) / 8) * 100) / 100;
  const midY = Math.round(((PLOT.bottom + 3 * c1y + 3 * c2y + PLOT.top) / 8) * 100) / 100;
  const curvePath = `M ${PLOT.left} ${PLOT.bottom} C ${c1x} ${c1y}, ${c2x} ${c2y}, ${PLOT.right} ${PLOT.top}`;
  return (
    <svg viewBox="0 0 132 96" className="block h-auto w-full" aria-hidden="true" data-testid="curve-preview">
      <defs>
        <linearGradient id={`${panelId}-fill`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="var(--primary)" stopOpacity="0.16" />
          <stop offset="100%" stopColor="var(--primary)" stopOpacity="0" />
        </linearGradient>
      </defs>
      <rect
        x={PLOT.left}
        y={PLOT.top}
        width={PLOT.right - PLOT.left}
        height={PLOT.bottom - PLOT.top}
        rx="6"
        fill="color-mix(in srgb, var(--card) 55%, transparent)"
        stroke="var(--border)"
        strokeWidth="0.8"
      />
      {[1 / 3, 2 / 3].map((fraction) => (
        <g key={fraction} stroke="var(--border)" strokeWidth="0.5" opacity="0.65">
          <line
            x1={PLOT.left + (PLOT.right - PLOT.left) * fraction}
            y1={PLOT.top}
            x2={PLOT.left + (PLOT.right - PLOT.left) * fraction}
            y2={PLOT.bottom}
          />
          <line
            x1={PLOT.left}
            y1={PLOT.bottom - (PLOT.bottom - PLOT.top) * fraction}
            x2={PLOT.right}
            y2={PLOT.bottom - (PLOT.bottom - PLOT.top) * fraction}
          />
        </g>
      ))}
      <line
        x1={PLOT.left}
        y1={PLOT.bottom}
        x2={PLOT.right}
        y2={PLOT.top}
        stroke="var(--muted-foreground)"
        strokeWidth="0.7"
        strokeDasharray="2 3"
        opacity="0.55"
      />
      <path d={`${curvePath} L ${PLOT.right} ${PLOT.bottom} Z`} fill={`url(#${panelId}-fill)`} stroke="none" />
      <line x1={PLOT.left} y1={PLOT.bottom} x2={c1x} y2={c1y} stroke="var(--primary)" strokeWidth="1" strokeDasharray="2.5 2.5" opacity="0.75" />
      <line x1={PLOT.right} y1={PLOT.top} x2={c2x} y2={c2y} stroke="var(--primary)" strokeWidth="1" strokeDasharray="2.5 2.5" opacity="0.75" />
      <path d={curvePath} fill="none" stroke="var(--primary)" strokeWidth="2.4" strokeLinecap="round" />
      <circle cx={midX} cy={midY} r="2.6" fill="var(--background)" stroke="var(--primary)" strokeWidth="1.5" />
      <circle cx={c1x} cy={c1y} r="3" fill="var(--card)" stroke="var(--primary)" strokeWidth="1.6" />
      <circle cx={c2x} cy={c2y} r="3" fill="var(--card)" stroke="var(--primary)" strokeWidth="1.6" />
      <circle cx={PLOT.left} cy={PLOT.bottom} r="2.2" fill="var(--foreground)" />
      <circle cx={PLOT.right} cy={PLOT.top} r="2.2" fill="var(--foreground)" />
    </svg>
  );
}

function CurvePopover({
  anchor,
  ease,
  label,
  onChange,
  onReset,
  onPreset,
  onClose,
}: {
  anchor: HTMLElement | null;
  ease: Easing | undefined;
  label: string;
  onChange: (index: number, value: number) => void;
  onReset: () => void;
  onPreset: (value: Easing | null) => void;
  onClose: () => void;
}) {
  const { t } = useI18n();
  const panelId = useId();
  const panelRef = useRef<HTMLDivElement>(null);
  const [position, setPosition] = useState<{ left: number; top: number } | null>(null);
  const curve = bezierOf(ease);
  const width = CURVE_PANEL_WIDTH;
  const height = 440;

  const reposition = useCallback(() => {
    if (!anchor) return;
    const rect = anchor.getBoundingClientRect();
    const panel = panelRef.current;
    const w = panel?.offsetWidth || width;
    const h = panel?.offsetHeight || height;
    const margin = 8;
    const left = Math.max(margin, Math.min(rect.left + rect.width / 2 - w / 2, window.innerWidth - w - margin));
    const above = rect.top - h - 8;
    const below = rect.bottom + 8;
    // Prefer sitting above the trigger even when that leaves only a thin top
    // margin, so the popover never covers the Inspector column needlessly.
    const top = above >= 4 ? above : Math.max(margin, Math.min(below, window.innerHeight - h - margin));
    setPosition((current) => (current && current.left === left && current.top === top ? current : { left, top }));
  }, [anchor]);

  useLayoutEffect(() => {
    reposition();
    window.addEventListener('resize', reposition);
    window.addEventListener('scroll', reposition, true);
    return () => {
      window.removeEventListener('resize', reposition);
      window.removeEventListener('scroll', reposition, true);
    };
  }, [reposition]);

  useEffect(() => {
    panelRef.current?.focus({ preventScroll: true });
    // Register above the phone bottom sheet so its focus trap leaves focus
    // inside this portal and Escape closes the curve editor first.
    const closeLayer = openLayer({
      contains: (target) => Boolean(panelRef.current?.contains(target)),
      traps: false,
    });
    const onPointerDown = (event: PointerEvent) => {
      const target = event.target as Node | null;
      if (!target) return;
      if (anchor?.contains(target) || panelRef.current?.contains(target)) return;
      onClose();
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return;
      event.preventDefault();
      event.stopPropagation();
      onClose();
      anchor?.focus({ preventScroll: true });
    };
    document.addEventListener('pointerdown', onPointerDown, true);
    document.addEventListener('keydown', onKeyDown, true);
    return () => {
      closeLayer();
      document.removeEventListener('pointerdown', onPointerDown, true);
      document.removeEventListener('keydown', onKeyDown, true);
    };
  }, [anchor, onClose]);

  return createPortal(
    <div
      ref={panelRef}
      id={panelId}
      role="dialog"
      aria-label={t('timeline.curveTitle')}
      tabIndex={-1}
      data-testid="curve-editor"
      style={{ position: 'fixed', left: position?.left ?? 0, top: position?.top ?? 0, width }}
      className={cn(
        'z-[90] flex flex-col gap-2.5 rounded-2xl border border-border bg-card/95 p-3 text-foreground shadow-[0_26px_60px_-24px_rgba(0,0,0,0.9),inset_0_1px_0_rgba(221,221,245,0.06)] outline-none backdrop-blur-md',
        position ? 'opacity-100' : 'invisible',
      )}
    >
      <div className="flex items-center justify-between gap-2">
        <div className="flex min-w-0 items-center gap-2">
          <span
            aria-hidden="true"
            className="grid size-7 shrink-0 place-items-center rounded-lg border border-primary/35 bg-primary/15 text-[color:var(--nocturne-lilac)] shadow-[inset_0_1px_0_rgba(221,221,245,0.08)]"
          >
            <CurveGlyph />
          </span>
          <div className="min-w-0">
            <div className="truncate text-xs font-semibold leading-4">{t('timeline.curveTitle')}</div>
            <div className="n-mono truncate text-[10px] leading-4 text-muted-foreground" title={label}>
              {label}
            </div>
          </div>
        </div>
        <button
          type="button"
          aria-label={t('common.close')}
          onClick={onClose}
          className="inline-flex size-7 shrink-0 cursor-pointer items-center justify-center rounded-lg text-muted-foreground outline-none transition-colors hover:bg-muted hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring pointer-coarse:size-11"
        >
          <X className="size-4" aria-hidden="true" />
        </button>
      </div>

      <div className="rounded-xl border border-border/70 bg-background/60 p-2 shadow-[inset_0_1px_2px_rgba(0,0,0,0.22)]">
        <CurvePreview curve={curve} panelId={panelId} />
      </div>

      <div className="flex flex-col gap-1.5">
        <span className="flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-[0.09em] text-muted-foreground">
          <span aria-hidden="true" className="size-1 shrink-0 rounded-full bg-primary/80" />
          {t('timeline.curvePresets')}
        </span>
        <div role="group" aria-label={t('timeline.curvePresets')} className="grid grid-cols-4 gap-1">
          {EASING_OPTIONS.map((option, index) => {
            const presetCurve = bezierOf(option.value);
            const active = sameCurve(curve, presetCurve);
            return (
              <button
                key={option.value}
                type="button"
                aria-label={t(option.labelKey)}
                aria-pressed={active}
                title={t(option.labelKey)}
                data-testid={`curve-preset-${index}`}
                data-preset={option.value}
                onClick={() => onPreset(option.value === 'linear' ? null : option.value)}
                className={cn(
                  'inline-flex h-8 cursor-pointer items-center justify-center rounded-lg border outline-none transition-colors focus-visible:ring-2 focus-visible:ring-ring pointer-coarse:h-11',
                  active
                    ? 'border-primary/55 bg-primary/20 text-[color:var(--nocturne-lilac)] shadow-[inset_0_1px_0_rgba(221,221,245,0.12)] ring-1 ring-inset ring-primary/40'
                    : 'border-border/70 bg-background/50 text-muted-foreground hover:border-primary/40 hover:bg-muted hover:text-foreground',
                )}
              >
                <CurveGlyph curve={presetCurve} />
              </button>
            );
          })}
        </div>
      </div>

      <div className="grid grid-cols-2 gap-2">
        <div className="flex min-w-0 flex-col gap-1">
          <span className="text-[10px] font-semibold uppercase tracking-[0.09em] text-muted-foreground">
            {t('timeline.curveStart')}
          </span>
          <div className="grid grid-cols-2 gap-1.5">
            <TimelineNumberInput label={t('timeline.curveX1')} value={curve[0]} min={0} max={1} step={0.01} testId="curve-x1" className="w-full" onCommit={(value) => onChange(0, value)} />
            <TimelineNumberInput label={t('timeline.curveY1')} value={curve[1]} min={-5} max={5} step={0.01} testId="curve-y1" className="w-full" onCommit={(value) => onChange(1, value)} />
          </div>
        </div>
        <div className="flex min-w-0 flex-col gap-1">
          <span className="text-[10px] font-semibold uppercase tracking-[0.09em] text-muted-foreground">
            {t('timeline.curveEnd')}
          </span>
          <div className="grid grid-cols-2 gap-1.5">
            <TimelineNumberInput label={t('timeline.curveX2')} value={curve[2]} min={0} max={1} step={0.01} testId="curve-x2" className="w-full" onCommit={(value) => onChange(2, value)} />
            <TimelineNumberInput label={t('timeline.curveY2')} value={curve[3]} min={-5} max={5} step={0.01} testId="curve-y2" className="w-full" onCommit={(value) => onChange(3, value)} />
          </div>
        </div>
      </div>

      <div className="flex items-center justify-between gap-2 border-t border-border/70 pt-2">
        <button
          type="button"
          onClick={onReset}
          className="inline-flex h-8 shrink-0 cursor-pointer items-center rounded-lg border border-border/80 bg-background/60 px-2.5 text-[11px] font-medium text-foreground outline-none transition-colors hover:border-primary/45 hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring pointer-coarse:h-11"
        >
          {t('timeline.curveReset')}
        </button>
        <span
          data-testid="curve-value"
          className="n-mono min-w-0 truncate text-right text-[10px] text-muted-foreground"
          title={bezierString([curve[0], curve[1], curve[2], curve[3]])}
        >
          {bezierString([curve[0], curve[1], curve[2], curve[3]])}
        </span>
      </div>
    </div>,
    document.body,
  );
}

/**
 * Stable contextual strip for the current keyframe selection. One row of
 * labelled field stacks on wide timelines, a header line plus wrapping
 * fields on compact widths, never horizontally scrolling. Multi-selection
 * gets a bulk easing control and count badge. Curve presets and the bezier
 * fields live in a popover behind the Curve button.
 */
export function TimelineKeyEditor({
  keySelection,
  selectedInfo,
  commonEase,
  duration,
  compact,
  onDelete,
  onDuplicate,
}: TimelineKeyEditorProps) {
  const { t } = useI18n();
  const updateKeyframe = useEditorStore((state) => state.updateKeyframe);
  const setKeyframeEase = useEditorStore((state) => state.setKeyframeEase);
  const setKeySelection = useEditorStore((state) => state.setKeySelection);
  const setPlayhead = useEditorStore((state) => state.setPlayhead);
  const [curveOpen, setCurveOpen] = useState(false);
  const curveAnchor = useRef<HTMLButtonElement>(null);

  // Close the curve popover when the selection changes to another key.
  const selectionSignature = keySelection.map((ref) => `${ref.layerId}:${ref.property}:${ref.index}`).join('|');
  useEffect(() => {
    setCurveOpen(false);
  }, [selectionSignature]);

  const multi = keySelection.length > 1 || !selectedInfo;
  const easingValue = selectedInfo ? selectedInfo.key.ease ?? 'linear' : commonEase;
  const easingOptions = [...EASING_OPTIONS];
  if (!easingOptions.some((option) => option.value === easingValue) && easingValue !== 'mixed') {
    easingOptions.unshift({ value: easingValue as Easing, labelKey: 'easing.custom' });
  }
  const multiOptions = [...EASING_OPTIONS];
  if (commonEase !== 'mixed' && !multiOptions.some((option) => option.value === commonEase)) {
    multiOptions.unshift({ value: commonEase as Easing, labelKey: 'easing.custom' });
  }

  const deleteButton = (
    <IconButton
      label={t('timeline.deleteKey')}
      tooltipSide="top"
      size="sm"
      tone="danger"
      className={DANGER_BUTTON}
      onClick={() => {
        onDelete();
        playSound('delete');
      }}
    >
      <TrashIcon className="size-4" aria-hidden="true" />
    </IconButton>
  );

  const duplicateButton = (
    <IconButton
      label={t('timeline.duplicateKeys')}
      tooltipSide="top"
      size="sm"
      className={ACTION_BUTTON}
      onClick={() => {
        onDuplicate();
        playSound('copy');
      }}
    >
      <Copy className="size-4" aria-hidden="true" />
    </IconButton>
  );

  if (multi) {
    return (
      <div
        data-testid="keyframe-bar"
        data-selection="multi"
        role="region"
        aria-label={t('timeline.keyEditor')}
        className={cn(
          BAR_SURFACE,
          'flex flex-wrap items-center gap-x-2.5 gap-y-1.5 px-2 py-1.5',
          !compact && 'min-h-11 px-3',
        )}
      >
        <div className="flex min-w-[7.5rem] flex-1 items-center gap-1.5">
          <span
            aria-hidden="true"
            className="grid size-5 shrink-0 place-items-center rounded-md border border-primary/35 bg-primary/15 text-[color:var(--nocturne-lilac)] shadow-[inset_0_1px_0_rgba(221,221,245,0.08)]"
          >
            <Keyframes className="size-3" />
          </span>
          <span className="min-w-0 flex-1 truncate text-[11px] font-semibold text-foreground" data-testid="key-editor-title">
            {t('timeline.keysSelected', { count: keySelection.length })}
          </span>
          {!compact ? (
            <span className="shrink-0 rounded-full border border-border/70 bg-background/50 px-1.5 text-[10px] font-medium uppercase leading-4 tracking-[0.08em] text-muted-foreground">
              {t('timeline.multi')}
            </span>
          ) : null}
        </div>
        <div className="flex shrink-0 items-center gap-1.5">
          {!compact ? <span className="text-[11px] font-medium text-muted-foreground">{t('timeline.easing')}</span> : null}
          <Select
            value={commonEase}
            onValueChange={(value) => {
              if (value === 'mixed') return;
              setKeyframeEase(keySelection, value === 'linear' ? null : (value as Easing));
              playSound('select');
            }}
          >
            <SelectTrigger
              className="h-8 w-[108px] rounded-lg px-2 text-[11px] pointer-coarse:h-11 pointer-coarse:w-[116px]"
              aria-label={t('timeline.easing')}
            >
              <SelectValue placeholder={commonEase === 'mixed' ? t('timeline.mixed') : t('timeline.easing')} />
            </SelectTrigger>
            <SelectContent>
              {multiOptions.map((option) => (
                <SelectItem key={option.value} value={option.value}>
                  {t(option.labelKey)}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          {!compact ? <span aria-hidden="true" className="mx-0.5 h-5 w-px bg-border" /> : null}
          {duplicateButton}
          {deleteButton}
        </div>
      </div>
    );
  }

  const { ref, layer, property, key } = selectedInfo!;
  const propertyLabel = t(`motion.props.${property}`);
  const fillOptions = FILL_COLOR_TOKENS.includes(String(key.v))
    ? FILL_COLOR_TOKENS
    : [String(key.v), ...FILL_COLOR_TOKENS];
  const numericStep = property === 'opacity' || property === 'scale' ? 0.05 : 1;
  const eased = Boolean(key.ease && key.ease !== 'linear');
  const trackKeyTotal = layer.motion?.tracks.find((track) => track.property === property)?.keys.length ?? 1;

  const timeField = (
    <TimelineNumberInput
      label={t('timeline.keyTime')}
      value={key.t}
      min={0}
      max={duration}
      step={0.05}
      testId="keyframe-time-input"
      className={compact ? 'w-[64px]' : 'h-7 w-[76px] text-[11px] pointer-coarse:h-11'}
      onCommit={(value) => {
        const nextRef = updateKeyframe(ref, { time: value });
        if (nextRef) {
          setPlayhead(value);
          setKeySelection([nextRef]);
        }
      }}
    />
  );

  const valueField =
    property === 'fill' ? (
      <div className={compact ? 'w-[72px]' : 'w-[116px]'}>
        <Select value={String(key.v)} onValueChange={(next) => updateKeyframe(ref, { value: next })}>
          <SelectTrigger
            className={cn(
              'w-full rounded-lg px-2 text-[11px] pointer-coarse:h-11',
              compact ? 'h-8' : 'h-7',
            )}
            aria-label={t('timeline.value')}
          >
            <SelectValue placeholder={String(key.v)} />
          </SelectTrigger>
          <SelectContent>
            {fillOptions.map((option) => (
              <SelectItem key={option} value={option}>
                {option}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>
    ) : (
      <TimelineNumberInput
        label={t('timeline.value')}
        value={typeof key.v === 'number' ? key.v : Number(key.v) || 0}
        step={numericStep}
        testId="keyframe-value-input"
        className={compact ? 'w-[64px]' : 'h-7 w-[84px] text-[11px] pointer-coarse:h-11'}
        onCommit={(value) =>
          updateKeyframe(ref, { value }, `keyvalue:${ref.layerId}:${ref.property}:${ref.index}`)
        }
      />
    );

  const easingField = (
    <Select
      value={easingValue}
      onValueChange={(value) => {
        const nextRef = updateKeyframe(ref, { ease: value === 'linear' ? null : (value as Easing) });
        if (nextRef) setKeySelection([nextRef]);
        playSound('select');
      }}
    >
      <SelectTrigger
        className={cn(
          'rounded-lg px-2 text-[11px] pointer-coarse:h-11',
          compact ? 'h-8 w-[92px]' : 'h-7 w-[118px]',
        )}
        aria-label={t('timeline.easing')}
      >
        <SelectValue placeholder={t('easing.linear')} />
      </SelectTrigger>
      <SelectContent>
        {easingOptions.map((option) => (
          <SelectItem key={option.value} value={option.value}>
            {t(option.labelKey)}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );

  const curveButton = (
    <button
      ref={curveAnchor}
      type="button"
      aria-label={t('timeline.curve')}
      title={t('timeline.curveTitle')}
      aria-haspopup="dialog"
      aria-expanded={curveOpen}
      data-testid="timeline-curve-button"
      onClick={() => setCurveOpen((value) => !value)}
      className={cn(
        'group inline-flex shrink-0 cursor-pointer items-center justify-center gap-1.5 rounded-lg border border-border/80 bg-card text-[11px] font-medium text-foreground shadow-[inset_0_1px_0_rgba(221,221,245,0.05)] outline-none transition-colors hover:border-primary/45 hover:bg-muted/50 focus-visible:ring-2 focus-visible:ring-ring pointer-coarse:h-11',
        compact ? 'h-8 w-11 px-0' : 'h-7 px-2',
        curveOpen && 'border-primary/55 bg-primary/15 ring-1 ring-inset ring-primary/35',
      )}
    >
      {!compact ? (
        <span
          aria-hidden="true"
          className={cn(
            'grid size-5 shrink-0 place-items-center rounded-md border transition-colors',
            curveOpen || eased
              ? 'border-primary/40 bg-primary/20 text-[color:var(--nocturne-lilac)]'
              : 'border-border/70 bg-background/50 text-muted-foreground group-hover:text-foreground',
          )}
        >
          <CurveGlyph curve={bezierOf(key.ease)} />
        </span>
      ) : (
        <CurveGlyph curve={bezierOf(key.ease)} />
      )}
      {!compact ? <span>{t('timeline.curve')}</span> : null}
    </button>
  );

  return (
    <div
      data-testid="keyframe-bar"
      data-selection="single"
      role="region"
      aria-label={t('timeline.keyEditor')}
      className={cn(
        BAR_SURFACE,
        'flex flex-col',
        compact ? 'gap-1.5 px-2 py-1.5' : 'min-h-11 flex-row items-center gap-x-3 gap-y-1 px-3 py-1.5',
      )}
    >
      <div className={cn('flex min-w-0 items-center gap-1.5', !compact && 'min-w-[8.5rem] flex-1')}>
        <span
          aria-hidden="true"
          className={cn(
            'grid size-5 shrink-0 place-items-center rounded-md border shadow-[inset_0_1px_0_rgba(221,221,245,0.06)] transition-colors',
            eased
              ? 'border-primary/45 bg-primary/15 text-[color:var(--nocturne-lilac)]'
              : 'border-border/70 bg-background/50 text-muted-foreground',
          )}
        >
          <span
            className={cn(
              'block size-2 rotate-45 border transition-colors',
              eased ? 'border-primary bg-primary' : 'border-primary bg-card',
            )}
          />
        </span>
        <span
          className="min-w-0 flex-1 truncate text-[11px] font-semibold text-foreground"
          title={`${layer.id} · ${propertyLabel}`}
          data-testid="key-editor-title"
        >
          {layer.id} <span className="font-medium text-muted-foreground">· {propertyLabel}</span>
        </span>
        {!compact ? (
          <span
            data-testid="key-editor-position-tag"
            className="n-mono hidden shrink-0 rounded-full border border-border/70 bg-background/50 px-1.5 text-[10px] font-medium leading-4 text-muted-foreground sm:inline-flex"
          >
            {t('timeline.keyIndex', { index: ref.index + 1, total: Math.max(1, trackKeyTotal) })}
          </span>
        ) : null}
        {compact ? (
          <div className="flex shrink-0 items-center gap-1">
            {duplicateButton}
            {deleteButton}
          </div>
        ) : null}
      </div>

      {compact ? (
        <div className="flex flex-wrap items-center gap-1.5">
          {timeField}
          {valueField}
          {easingField}
          {curveButton}
        </div>
      ) : (
        <>
          <div className="flex shrink-0 items-center gap-2">
            <div className="flex flex-col gap-0.5">
              <span aria-hidden="true" className={FIELD_CAPTION}>{t('timeline.keyTime')}</span>
              {timeField}
            </div>
            <div className="flex flex-col gap-0.5">
              <span aria-hidden="true" className={FIELD_CAPTION}>{t('timeline.value')}</span>
              {valueField}
            </div>
            <div className="flex flex-col gap-0.5">
              <span aria-hidden="true" className={FIELD_CAPTION}>{t('timeline.easing')}</span>
              {easingField}
            </div>
            <div className="flex flex-col gap-0.5">
              <span aria-hidden="true" className={cn(FIELD_CAPTION, 'invisible')}>{t('timeline.curve')}</span>
              {curveButton}
            </div>
          </div>
          <div className="ml-auto flex shrink-0 items-center gap-1">
            {duplicateButton}
            {deleteButton}
          </div>
        </>
      )}

      {curveOpen ? (
        <CurvePopover
          anchor={curveAnchor.current}
          ease={key.ease}
          label={`${layer.id} · ${propertyLabel} · ${formatMotionValue(key.v)}`}
          onChange={(index, value) => {
            const current = bezierOf(key.ease);
            const next: [number, number, number, number] = [...current] as [number, number, number, number];
            next[index] = value;
            const nextRef = updateKeyframe(ref, { ease: bezierString(next) });
            if (nextRef) setKeySelection([nextRef]);
          }}
          onReset={() => {
            const nextRef = updateKeyframe(ref, { ease: null });
            if (nextRef) setKeySelection([nextRef]);
          }}
          onPreset={(value) => {
            const nextRef = updateKeyframe(ref, { ease: value });
            if (nextRef) setKeySelection([nextRef]);
            playSound('select');
          }}
          onClose={() => {
            setCurveOpen(false);
            curveAnchor.current?.focus({ preventScroll: true });
          }}
        />
      ) : null}
    </div>
  );
}
