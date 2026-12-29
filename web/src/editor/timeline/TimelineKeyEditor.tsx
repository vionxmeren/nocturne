import { Bin as TrashIcon, Copy, X } from '@keyline-icons/react';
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
  'inline-flex size-8 shrink-0 cursor-pointer items-center justify-center rounded-lg border border-border bg-card text-muted-foreground outline-none transition-colors hover:bg-muted hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring pointer-coarse:size-11';
const DANGER_BUTTON =
  'inline-flex size-8 shrink-0 cursor-pointer items-center justify-center rounded-lg border border-transparent text-muted-foreground outline-none transition-colors hover:bg-destructive/20 hover:text-destructive focus-visible:ring-2 focus-visible:ring-ring pointer-coarse:size-11';

function CurveGlyph() {
  return (
    <svg width="14" height="14" viewBox="0 0 16 16" aria-hidden="true" className="shrink-0">
      <path d="M 1.5 14.5 C 5 14.5, 6 1.5, 14.5 1.5" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
    </svg>
  );
}

function CurvePopover({
  anchor,
  ease,
  label,
  onChange,
  onReset,
  onClose,
}: {
  anchor: HTMLElement | null;
  ease: Easing | undefined;
  label: string;
  onChange: (index: number, value: number) => void;
  onReset: () => void;
  onClose: () => void;
}) {
  const { t } = useI18n();
  const panelId = useId();
  const panelRef = useRef<HTMLDivElement>(null);
  const [position, setPosition] = useState<{ left: number; top: number } | null>(null);
  const curve = bezierOf(ease);
  const width = 264;
  const height = 236;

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
    const top = above >= margin ? above : Math.max(margin, Math.min(below, window.innerHeight - h - margin));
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

  const px = (value: number) => Math.round(value * 88 * 100) / 100;
  const py = (value: number) => Math.round((72 - value * 64) * 100) / 100;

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
        'z-[90] flex flex-col gap-2.5 rounded-2xl border border-border bg-card p-3 text-foreground shadow-2xl outline-none',
        position ? 'opacity-100' : 'invisible',
      )}
    >
      <div className="flex items-center justify-between gap-2">
        <span className="text-xs font-semibold">{t('timeline.curveTitle')}</span>
        <button
          type="button"
          aria-label={t('common.close')}
          onClick={onClose}
          className="inline-flex size-7 cursor-pointer items-center justify-center rounded-lg text-muted-foreground outline-none transition-colors hover:bg-muted hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring pointer-coarse:size-11"
        >
          <X className="size-4" aria-hidden="true" />
        </button>
      </div>
      <div className="flex items-center justify-center rounded-xl border border-border bg-background p-2">
        <svg width="176" height="112" viewBox="0 0 88 72" aria-hidden="true" className="overflow-visible">
          <rect x="0" y="0" width="88" height="72" rx="6" fill="transparent" stroke="var(--border)" strokeWidth="0.8" />
          <line x1="0" y1="36" x2="88" y2="36" stroke="var(--border)" strokeWidth="0.6" strokeDasharray="2 3" />
          <line x1="44" y1="0" x2="44" y2="72" stroke="var(--border)" strokeWidth="0.6" strokeDasharray="2 3" />
          <path
            d={`M 0 72 C ${px(curve[0])} ${py(curve[1])}, ${px(curve[2])} ${py(curve[3])}, 88 8`}
            fill="none"
            stroke="var(--primary)"
            strokeWidth="2"
            strokeLinecap="round"
          />
          <line x1="0" y1="72" x2={px(curve[0])} y2={py(curve[1])} stroke="var(--primary)" strokeWidth="1" strokeDasharray="2 2" opacity="0.7" />
          <line x1="88" y1="8" x2={px(curve[2])} y2={py(curve[3])} stroke="var(--primary)" strokeWidth="1" strokeDasharray="2 2" opacity="0.7" />
          <circle cx={px(curve[0])} cy={py(curve[1])} r="2.4" fill="var(--primary)" />
          <circle cx={px(curve[2])} cy={py(curve[3])} r="2.4" fill="var(--primary)" />
          <circle cx="0" cy="72" r="2" fill="var(--foreground)" />
          <circle cx="88" cy="8" r="2" fill="var(--foreground)" />
        </svg>
      </div>
      <div className="grid grid-cols-2 gap-1.5">
        <TimelineNumberInput label={t('timeline.curveX1')} value={curve[0]} min={0} max={1} step={0.01} testId="curve-x1" className="w-full" onCommit={(value) => onChange(0, value)} />
        <TimelineNumberInput label={t('timeline.curveY1')} value={curve[1]} min={-5} max={5} step={0.01} testId="curve-y1" className="w-full" onCommit={(value) => onChange(1, value)} />
        <TimelineNumberInput label={t('timeline.curveX2')} value={curve[2]} min={0} max={1} step={0.01} testId="curve-x2" className="w-full" onCommit={(value) => onChange(2, value)} />
        <TimelineNumberInput label={t('timeline.curveY2')} value={curve[3]} min={-5} max={5} step={0.01} testId="curve-y2" className="w-full" onCommit={(value) => onChange(3, value)} />
      </div>
      <div className="flex items-center justify-between gap-2">
        <button
          type="button"
          onClick={onReset}
          className="inline-flex h-8 cursor-pointer items-center rounded-lg border border-border bg-background px-2.5 text-[11px] font-medium text-foreground outline-none transition-colors hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring pointer-coarse:h-11"
        >
          {t('timeline.curveReset')}
        </button>
        <span className="n-mono truncate text-[10px] text-muted-foreground">{label}</span>
      </div>
    </div>,
    document.body,
  );
}

/**
 * Stable contextual strip for the current keyframe selection. One row on
 * wide timelines, two neat rows on compact widths, never horizontally
 * scrolling. Curve fields live in a popover behind the Curve button.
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
        role="region"
        aria-label={t('timeline.keyEditor')}
        className={cn(
          'flex shrink-0 flex-wrap items-center gap-x-2 gap-y-1.5 border-b border-border bg-card/40 px-2 py-1.5',
          !compact && 'min-h-10 px-3',
        )}
      >
        <span className="min-w-0 flex-1 truncate text-[11px] font-medium text-foreground">
          {t('timeline.keysSelected', { count: keySelection.length })}
        </span>
        <div className="flex items-center gap-1.5">
          <Select
            value={commonEase}
            onValueChange={(value) => {
              if (value === 'mixed') return;
              setKeyframeEase(keySelection, value === 'linear' ? null : (value as Easing));
              playSound('select');
            }}
          >
            <SelectTrigger
              className="h-8 w-[104px] rounded-lg px-2 text-[11px] pointer-coarse:h-11 pointer-coarse:w-[116px]"
              aria-label={t('timeline.easing')}
            >
              <SelectValue placeholder={t('timeline.easing')} />
            </SelectTrigger>
            <SelectContent>
              {multiOptions.map((option) => (
                <SelectItem key={option.value} value={option.value}>
                  {t(option.labelKey)}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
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
  const labelClass = compact ? 'sr-only' : 'text-[11px] text-muted-foreground';

  const controls = (
    <>
      <div className="flex min-w-0 items-center gap-1.5">
        <span className={labelClass}>{t('timeline.keyTime')}</span>
        <TimelineNumberInput
          label={t('timeline.keyTime')}
          value={key.t}
          min={0}
          max={duration}
          step={0.05}
          testId="keyframe-time-input"
          className={compact ? 'w-[64px]' : 'w-[76px]'}
          onCommit={(value) => {
            const nextRef = updateKeyframe(ref, { time: value });
            if (nextRef) {
              setPlayhead(value);
              setKeySelection([nextRef]);
            }
          }}
        />
      </div>
      <div className="flex min-w-0 items-center gap-1.5">
        <span className={labelClass}>{t('timeline.value')}</span>
        {property === 'fill' ? (
          <div className={compact ? 'w-[72px]' : 'w-[116px]'}>
            <Select value={String(key.v)} onValueChange={(next) => updateKeyframe(ref, { value: next })}>
              <SelectTrigger className="h-8 w-full rounded-lg px-2 text-[11px] pointer-coarse:h-11" aria-label={t('timeline.value')}>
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
            className={compact ? 'w-[64px]' : 'w-[84px]'}
            onCommit={(value) =>
              updateKeyframe(ref, { value }, `keyvalue:${ref.layerId}:${ref.property}:${ref.index}`)
            }
          />
        )}
      </div>
      <div className="flex min-w-0 items-center gap-1.5">
        <span className={labelClass}>{t('timeline.easing')}</span>
        <Select
          value={easingValue}
          onValueChange={(value) => {
            const nextRef = updateKeyframe(ref, { ease: value === 'linear' ? null : (value as Easing) });
            if (nextRef) setKeySelection([nextRef]);
            playSound('select');
          }}
        >
          <SelectTrigger
            className={cn('h-8 rounded-lg px-2 text-[11px] pointer-coarse:h-11', compact ? 'w-[92px]' : 'w-[112px]')}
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
      </div>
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
          'inline-flex h-8 shrink-0 cursor-pointer items-center justify-center gap-1.5 rounded-lg border border-border bg-card px-2 text-[11px] font-medium text-foreground outline-none transition-colors hover:border-primary/50 focus-visible:ring-2 focus-visible:ring-ring pointer-coarse:h-11',
          compact && 'w-11 px-0',
          curveOpen && 'border-primary/55 bg-primary/15',
        )}
      >
        <CurveGlyph />
        {!compact ? <span>{t('timeline.curve')}</span> : null}
      </button>
    </>
  );

  return (
    <div
      data-testid="keyframe-bar"
      role="region"
      aria-label={t('timeline.keyEditor')}
      className={cn(
        'flex shrink-0 flex-col border-b border-border bg-card/40',
        compact ? 'gap-1.5 px-2 py-1.5' : 'min-h-10 flex-row items-center gap-x-3 gap-y-1 px-3 py-1',
      )}
    >
      <div className="flex min-w-0 items-center gap-1.5">
        <span
          aria-hidden="true"
          className={cn(
            'block size-2 shrink-0 rotate-45 border border-primary',
            key.ease && key.ease !== 'linear' ? 'bg-primary/40' : 'bg-card',
          )}
        />
        <span className="min-w-0 flex-1 truncate text-[11px] font-medium text-foreground" title={`${layer.id} · ${propertyLabel}`}>
          {layer.id} <span className="text-muted-foreground">· {propertyLabel}</span>
        </span>
        {compact ? (
          <div className="flex shrink-0 items-center gap-1">
            {duplicateButton}
            {deleteButton}
          </div>
        ) : null}
      </div>

      {compact ? (
        <div className="flex flex-wrap items-center gap-1.5">{controls}</div>
      ) : (
        <>
          {controls}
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
          onClose={() => {
            setCurveOpen(false);
            curveAnchor.current?.focus({ preventScroll: true });
          }}
        />
      ) : null}
    </div>
  );
}
