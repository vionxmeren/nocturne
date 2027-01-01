import {
  AlignCenterHorizontal,
  AlignCenterVertical,
  AlignEndHorizontal,
  AlignEndVertical,
  AlignHorizontalDistributeCenter,
  AlignStartHorizontal,
  AlignStartVertical,
  AlignVerticalDistributeCenter,
  Bin as Trash,
  Check,
  CircleAlert,
  FileImage,
  Link2,
  RefreshCw,
  RotateCcw,
  TextAlignCenter,
  TextAlignEnd,
  TextAlignStart,
  Upload,
} from '@keyline-icons/react';
import {
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  type DragEvent,
  type KeyboardEvent,
  type PointerEvent,
  type ReactNode,
} from 'react';
import { ICON_PATHS, resolveAsset, resolveTheme, type IconName } from '@nocturne/core';
import { useI18n } from '@/i18n/provider';
import { cn } from '@/lib/utils';
import {
  ColorPicker,
  ColorPickerArea,
  ColorPickerContent,
  ColorPickerHexInput,
  ColorPickerHue,
  ColorPickerTrigger,
} from '@/components/ui/color-picker';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { BubbleSlider } from '@/components/ui/slider';
import { Switch } from '@/components/ui/switch';
import { projectThemeConfig } from '../project';
import { activeCardOf, activeProjectOf, useEditorStore } from '../store';
import type { FieldOption } from './registry';

export const CONTROL_CLASS =
  'h-8 w-full min-w-0 rounded-lg border border-border bg-card/50 px-2.5 text-xs text-foreground shadow-[inset_0_1px_0_rgba(221,221,245,0.04)] outline-none transition-colors placeholder:text-muted-foreground/70 hover:border-primary/45 hover:bg-card/70 focus-visible:border-primary/70 focus-visible:bg-card/80 focus-visible:ring-2 focus-visible:ring-ring/60 disabled:cursor-not-allowed disabled:border-border/60 disabled:bg-card/25 disabled:text-muted-foreground/70 disabled:opacity-70 disabled:shadow-none pointer-coarse:h-11';

const RESET_BUTTON =
  'group/reset grid size-6 shrink-0 cursor-pointer place-items-center rounded-md border border-transparent text-muted-foreground/85 outline-none transition-colors hover:border-border hover:bg-muted hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring pointer-coarse:size-11 pointer-coarse:-my-2.5';
const RESET_ICON =
  'size-3 transition-transform duration-200 group-hover/reset:-rotate-45 motion-reduce:transform-none';
const TRACK_CLASS =
  'flex min-w-0 gap-0.5 rounded-[10px] border border-border/80 bg-card/40 p-0.5 shadow-[inset_0_1px_0_rgba(221,221,245,0.04)]';
const SEGMENT_CLASS =
  'inline-flex h-7 min-w-0 flex-1 cursor-pointer items-center justify-center rounded-[7px] border border-transparent px-1 text-[11px] font-medium outline-none transition-colors focus-visible:border-primary/60 focus-visible:ring-2 focus-visible:ring-ring/70 disabled:cursor-not-allowed disabled:opacity-50 pointer-coarse:h-11';
const SEGMENT_ON =
  'border-primary/55 bg-primary/25 text-foreground shadow-[inset_0_1px_0_rgba(221,221,245,0.10)]';
const SEGMENT_OFF = 'text-muted-foreground hover:bg-muted/70 hover:text-foreground';
export const SECONDARY_BUTTON =
  'inline-flex h-8 cursor-pointer items-center justify-center gap-1.5 rounded-lg border border-border bg-card/50 px-2 text-[11px] font-medium text-foreground shadow-[inset_0_1px_0_rgba(221,221,245,0.04)] outline-none transition-colors hover:border-primary/45 hover:bg-muted/60 focus-visible:ring-2 focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-50 pointer-coarse:h-11';
export const DANGER_BUTTON =
  'inline-flex h-8 cursor-pointer items-center justify-center gap-1.5 rounded-lg border border-border bg-card/30 px-2 text-[11px] font-medium text-destructive outline-none transition-colors hover:border-destructive/40 hover:bg-destructive/15 focus-visible:ring-2 focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-50 pointer-coarse:h-11';

export const COLOR_TOKENS = [
  'card',
  'surface',
  'surfaceRaised',
  'text',
  'muted',
  'accent',
  'accentBright',
  'onAccent',
  'border',
  'rule',
  'dot',
  'void',
  'ink',
  'dusk',
  'plum',
  'orchid',
  'iris',
  'lilac',
  'mist',
  'fog',
  'paper',
  'cloud',
  'line',
  'graphite',
  'haze',
  'violet',
  'iris-lt',
];

export const CANVAS_COLOR_TOKENS = ['bg', ...COLOR_TOKENS];

function stepPrecision(step: number): number {
  if (!Number.isFinite(step) || step <= 0) return 0;
  const text = String(step);
  if (text.includes('e-')) return Math.min(6, Number(text.split('e-')[1]));
  const dot = text.indexOf('.');
  return dot === -1 ? 0 : Math.min(6, text.length - dot - 1);
}

export function formatNumberValue(value: number, step = 1): string {
  if (!Number.isFinite(value)) return '';
  const precision = Math.max(stepPrecision(step), Number.isInteger(value) ? 0 : Math.min(2, stepPrecision(step)));
  return String(Number(value.toFixed(precision)));
}

function clampNumber(value: number, min?: number, max?: number): number {
  let next = value;
  if (min !== undefined) next = Math.max(min, next);
  if (max !== undefined) next = Math.min(max, next);
  return next;
}

export function FieldFrame({
  htmlFor,
  labelId,
  label,
  aside,
  onReset,
  resetLabel,
  hint,
  error,
  labelActive = false,
  children,
  className,
  onLabelPointerDown,
  onLabelPointerMove,
  onLabelPointerUp,
  onLabelPointerCancel,
}: {
  htmlFor?: string;
  labelId?: string;
  label: string;
  aside?: ReactNode;
  onReset?: () => void;
  resetLabel?: string;
  hint?: ReactNode;
  error?: ReactNode;
  labelActive?: boolean;
  children: ReactNode;
  className?: string;
  onLabelPointerDown?: (event: PointerEvent<HTMLLabelElement>) => void;
  onLabelPointerMove?: (event: PointerEvent<HTMLLabelElement>) => void;
  onLabelPointerUp?: (event: PointerEvent<HTMLLabelElement>) => void;
  onLabelPointerCancel?: (event: PointerEvent<HTMLLabelElement>) => void;
}) {
  return (
    <div className={cn('flex min-w-0 flex-col gap-1', className)} data-modified={onReset ? 'true' : undefined}>
      <div className="flex min-h-6 min-w-0 items-center justify-between gap-1">
        <label
          id={labelId}
          htmlFor={htmlFor}
          onPointerDown={onLabelPointerDown}
          onPointerMove={onLabelPointerMove}
          onPointerUp={onLabelPointerUp}
          onPointerCancel={onLabelPointerCancel}
          className={cn(
            'min-w-0 truncate text-[11px] font-medium leading-4 text-muted-foreground transition-colors',
            onLabelPointerDown && 'cursor-ew-resize select-none touch-none hover:text-foreground',
            labelActive && 'text-foreground',
          )}
        >
          {onReset ? (
            <span className="mr-1.5 inline-block size-1.5 -translate-y-px rounded-full bg-primary align-middle" aria-hidden="true" />
          ) : null}
          {label}
        </label>
        <div className="flex shrink-0 items-center gap-1">
          {aside}
          {onReset ? (
            <button
              type="button"
              aria-label={resetLabel}
              title={resetLabel}
              onClick={onReset}
              className={RESET_BUTTON}
            >
              <RotateCcw className={RESET_ICON} aria-hidden="true" />
            </button>
          ) : null}
        </div>
      </div>
      {children}
      {error ? (
        <p
          id={htmlFor ? `${htmlFor}-error` : undefined}
          role="alert"
          className="flex min-w-0 items-start gap-1.5 rounded-lg border border-destructive/35 bg-destructive/10 px-2 py-1.5 text-[11px] leading-4 text-destructive"
        >
          <CircleAlert className="mt-0.5 size-3.5 shrink-0" aria-hidden="true" />
          <span className="min-w-0 break-words [overflow-wrap:anywhere]">{error}</span>
        </p>
      ) : hint ? (
        <p id={htmlFor ? `${htmlFor}-hint` : undefined} className="text-[11px] leading-4 text-muted-foreground">
          {hint}
        </p>
      ) : null}
    </div>
  );
}

export function NumberControl({
  id,
  label,
  value,
  defaultValue,
  min,
  max,
  step = 1,
  unit,
  placeholder,
  allowAuto,
  mixed = false,
  disabled,
  onChange,
  onReset,
  resetLabel,
  commitMode = 'change',
  testId,
  hint,
}: {
  id?: string;
  label: string;
  value: number | undefined;
  defaultValue?: number;
  min?: number;
  max?: number;
  step?: number;
  unit?: string;
  placeholder?: string;
  allowAuto?: boolean;
  mixed?: boolean;
  disabled?: boolean;
  onChange: (value: number | undefined) => void;
  onReset?: () => void;
  resetLabel?: string;
  commitMode?: 'change' | 'blur';
  testId?: string;
  hint?: ReactNode;
}) {
  const reactId = useId();
  const inputId = id ?? reactId;
  const labelId = `${inputId}-label`;
  const current = mixed ? undefined : value ?? (allowAuto ? undefined : defaultValue);
  const format = (next: number | undefined) => (next === undefined ? '' : formatNumberValue(next, step));
  const [draft, setDraft] = useState(() => (mixed ? '' : format(current)));
  const focusedRef = useRef(false);
  const dragRef = useRef<{ pointerId: number; startX: number; startValue: number; moved: boolean } | null>(null);
  const [dragging, setDragging] = useState(false);

  useEffect(() => {
    if (!focusedRef.current && !dragRef.current) setDraft(mixed ? '' : format(current));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [current, mixed]);

  const commitNumber = (raw: number) => {
    const next = clampNumber(raw, min, max);
    onChange(next);
    return next;
  };

  const handleChange = (raw: string) => {
    setDraft(raw);
    if (raw.trim() === '') return;
    const parsed = Number(raw);
    if (!Number.isFinite(parsed)) return;
    if (commitMode === 'change') commitNumber(parsed);
  };

  const handleBlur = () => {
    focusedRef.current = false;
    const raw = draft.trim();
    if (raw === '') {
      if (mixed) {
        setDraft('');
        return;
      }
      if (allowAuto) {
        onChange(undefined);
        setDraft('');
        return;
      }
      const fallback = clampNumber(current ?? defaultValue ?? min ?? 0, min, max);
      onChange(fallback);
      setDraft(format(fallback));
      return;
    }
    const parsed = Number(raw);
    if (!Number.isFinite(parsed)) {
      setDraft(format(current));
      return;
    }
    const committed = commitNumber(parsed);
    setDraft(format(committed));
  };

  const nudge = (direction: 1 | -1, multiplier = 1) => {
    if (disabled) return;
    const base = current ?? defaultValue ?? min ?? 0;
    const committed = commitNumber(base + direction * step * multiplier);
    setDraft(format(committed));
  };

  const onKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key === 'ArrowUp' || event.key === 'ArrowDown') {
      event.preventDefault();
      nudge(event.key === 'ArrowUp' ? 1 : -1, event.shiftKey ? 10 : 1);
      return;
    }
    if (event.key === 'Enter') {
      event.preventDefault();
      event.currentTarget.blur();
      return;
    }
    if (event.key === 'Escape') {
      setDraft(mixed ? '' : format(current));
      focusedRef.current = false;
      event.currentTarget.blur();
    }
  };

  const onLabelPointerDown = (event: PointerEvent<HTMLLabelElement>) => {
    if (disabled || event.button !== 0) return;
    event.preventDefault();
    const base = current ?? defaultValue ?? min ?? 0;
    dragRef.current = { pointerId: event.pointerId, startX: event.clientX, startValue: base, moved: false };
    event.currentTarget.setPointerCapture?.(event.pointerId);
    focusedRef.current = true;
    setDragging(true);
  };

  const onLabelPointerMove = (event: PointerEvent<HTMLLabelElement>) => {
    const drag = dragRef.current;
    if (!drag || drag.pointerId !== event.pointerId) return;
    const delta = event.clientX - drag.startX;
    if (Math.abs(delta) < 1) return;
    const scale = event.shiftKey ? 10 : 1;
    const steps = Math.round(delta / 2) * scale;
    const committed = clampNumber(drag.startValue + steps * step, min, max);
    drag.moved = true;
    onChange(committed);
    setDraft(format(committed));
  };

  const endDrag = (event: PointerEvent<HTMLLabelElement>) => {
    const drag = dragRef.current;
    if (!drag || drag.pointerId !== event.pointerId) return;
    dragRef.current = null;
    focusedRef.current = false;
    setDragging(false);
    event.currentTarget.releasePointerCapture?.(event.pointerId);
  };

  return (
    <FieldFrame
      htmlFor={inputId}
      labelId={labelId}
      label={label}
      labelActive={dragging}
      onReset={onReset}
      resetLabel={resetLabel}
      hint={hint}
      onLabelPointerDown={disabled ? undefined : onLabelPointerDown}
      onLabelPointerMove={onLabelPointerMove}
      onLabelPointerUp={endDrag}
      onLabelPointerCancel={endDrag}
    >
      <div className="relative">
        <input
          id={inputId}
          type="text"
          inputMode="decimal"
          autoComplete="off"
          spellCheck={false}
          value={draft}
          disabled={disabled}
          placeholder={placeholder}
          data-testid={testId}
          aria-describedby={hint ? `${inputId}-hint` : undefined}
          onChange={(event) => handleChange(event.target.value)}
          onFocus={(event) => {
            focusedRef.current = true;
            event.currentTarget.select();
          }}
          onBlur={handleBlur}
          onKeyDown={onKeyDown}
          className={cn(
            CONTROL_CLASS,
            unit ? 'pr-9 tabular-nums' : 'pr-2.5 tabular-nums',
            '[appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none',
            dragging && 'border-primary/70 bg-primary/10 ring-2 ring-ring/60',
          )}
        />
        {unit ? (
          <span
            aria-hidden="true"
            data-testid="control-unit"
            className={cn(
              'pointer-events-none absolute right-1 top-1/2 flex h-6 -translate-y-1/2 items-center rounded-md border border-border/60 bg-muted/60 px-1.5 text-[11px] font-medium leading-none text-muted-foreground transition-colors',
              dragging && 'border-primary/45 bg-primary/20 text-foreground',
            )}
          >
            {unit}
          </span>
        ) : null}
      </div>
    </FieldFrame>
  );
}

export function TextControl({
  id,
  label,
  value,
  onChange,
  placeholder,
  disabled,
  onReset,
  resetLabel,
  error,
  hint,
  monospace,
  inputMode,
  maxLength,
}: {
  id?: string;
  label: string;
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  disabled?: boolean;
  onReset?: () => void;
  resetLabel?: string;
  error?: ReactNode;
  hint?: ReactNode;
  monospace?: boolean;
  inputMode?: 'text' | 'decimal' | 'numeric' | 'url';
  maxLength?: number;
}) {
  const reactId = useId();
  const inputId = id ?? reactId;
  return (
    <FieldFrame htmlFor={inputId} label={label} onReset={onReset} resetLabel={resetLabel} error={error} hint={hint}>
      <input
        id={inputId}
        type="text"
        inputMode={inputMode}
        autoComplete="off"
        spellCheck={false}
        value={value}
        disabled={disabled}
        placeholder={placeholder}
        maxLength={maxLength}
        onChange={(event) => onChange(event.target.value)}
        onKeyDown={(event) => {
          if (event.key === 'Enter' && !event.nativeEvent.isComposing) {
            event.preventDefault();
            event.currentTarget.blur();
          }
          event.stopPropagation();
        }}
        className={cn(CONTROL_CLASS, monospace && 'n-mono text-[11px]')}
      />
    </FieldFrame>
  );
}

export function TextareaControl({
  id,
  label,
  value,
  onChange,
  placeholder,
  disabled,
  onReset,
  resetLabel,
  rows = 3,
  monospace,
  error,
  hint,
  maxLength,
}: {
  id?: string;
  label: string;
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  disabled?: boolean;
  onReset?: () => void;
  resetLabel?: string;
  rows?: number;
  monospace?: boolean;
  error?: ReactNode;
  hint?: ReactNode;
  maxLength?: number;
}) {
  const reactId = useId();
  const inputId = id ?? reactId;
  return (
    <FieldFrame htmlFor={inputId} label={label} onReset={onReset} resetLabel={resetLabel} error={error} hint={hint}>
      <textarea
        id={inputId}
        value={value}
        disabled={disabled}
        placeholder={placeholder}
        rows={rows}
        maxLength={maxLength}
        onChange={(event) => onChange(event.target.value)}
        onKeyDown={(event) => event.stopPropagation()}
        className={cn(
          CONTROL_CLASS,
          'h-auto min-h-16 resize-none py-2 leading-relaxed pointer-coarse:min-h-24',
          monospace ? 'n-mono text-[10px] leading-tight' : 'text-xs',
        )}
      />
    </FieldFrame>
  );
}

export function SegmentedControl({
  label,
  value,
  options,
  onChange,
  onReset,
  resetLabel,
  disabled,
}: {
  label: string;
  value: string;
  options: FieldOption[];
  onChange: (value: string) => void;
  onReset?: () => void;
  resetLabel?: string;
  disabled?: boolean;
}) {
  const { t } = useI18n();
  const labelId = useId();
  return (
    <FieldFrame labelId={labelId} label={label} onReset={onReset} resetLabel={resetLabel}>
      <div role="group" aria-labelledby={labelId} className={TRACK_CLASS}>
        {options.map((option) => {
          const active = option.value === value;
          return (
            <button
              key={option.value}
              type="button"
              aria-pressed={active}
              disabled={disabled}
              onClick={() => onChange(option.value)}
              className={cn(SEGMENT_CLASS, 'truncate', active ? SEGMENT_ON : SEGMENT_OFF)}
            >
              <span className="truncate">{t(option.labelKey)}</span>
            </button>
          );
        })}
      </div>
    </FieldFrame>
  );
}

const ALIGN_ICONS: Record<string, typeof TextAlignStart> = {
  start: TextAlignStart,
  center: TextAlignCenter,
  end: TextAlignEnd,
};

export function AlignControl({
  label,
  value,
  options,
  onChange,
  onReset,
  resetLabel,
  disabled,
}: {
  label: string;
  value: string;
  options: FieldOption[];
  onChange: (value: string) => void;
  onReset?: () => void;
  resetLabel?: string;
  disabled?: boolean;
}) {
  const { t } = useI18n();
  const labelId = useId();
  return (
    <FieldFrame labelId={labelId} label={label} onReset={onReset} resetLabel={resetLabel}>
      <div role="group" aria-labelledby={labelId} className={TRACK_CLASS}>
        {options.map((option) => {
          const active = option.value === value;
          const Icon = ALIGN_ICONS[option.value] ?? TextAlignStart;
          const text = t(option.labelKey);
          return (
            <button
              key={option.value}
              type="button"
              aria-pressed={active}
              aria-label={text}
              title={text}
              disabled={disabled}
              onClick={() => onChange(option.value)}
              className={cn(SEGMENT_CLASS, active ? SEGMENT_ON : SEGMENT_OFF)}
            >
              <Icon className="size-4" aria-hidden="true" />
            </button>
          );
        })}
      </div>
    </FieldFrame>
  );
}

export function SwitchRow({
  label,
  checked,
  indeterminate = false,
  onChange,
  onReset,
  resetLabel,
  disabled,
}: {
  label: string;
  checked: boolean;
  indeterminate?: boolean;
  onChange: (checked: boolean) => void;
  onReset?: () => void;
  resetLabel?: string;
  disabled?: boolean;
}) {
  return (
    <div className="group/switch flex min-h-8 min-w-0 items-center gap-1 rounded-lg pointer-coarse:min-h-11">
      <Switch
        checked={checked}
        indeterminate={indeterminate}
        onCheckedChange={onChange}
        label={label}
        disabled={disabled}
        className="flex w-full min-w-0 flex-row-reverse items-center justify-between gap-2 [&>label]:min-w-0 [&>label]:truncate [&>label]:text-[11px] [&>label]:font-medium [&>label]:text-muted-foreground [&>label]:transition-colors hover:[&>label]:text-foreground"
        controlClassName="pointer-coarse:h-11 pointer-coarse:w-14"
      />
      {onReset ? (
        <button
          type="button"
          aria-label={resetLabel}
          title={resetLabel}
          onClick={onReset}
          className={RESET_BUTTON}
        >
          <RotateCcw className={RESET_ICON} aria-hidden="true" />
        </button>
      ) : null}
    </div>
  );
}

export function OpacityControl({
  label,
  value,
  onChange,
  mixed,
  disabled,
  onReset,
  resetLabel,
  min = 0,
  max = 1,
}: {
  label: string;
  value: number;
  onChange: (opacity: number) => void;
  mixed?: boolean;
  disabled?: boolean;
  onReset?: () => void;
  resetLabel?: string;
  min?: number;
  max?: number;
}) {
  const { t } = useI18n();
  const labelId = useId();
  const minPercent = Math.round(Math.min(min, max) * 100);
  const maxPercent = Math.round(Math.max(min, max) * 100);
  const percent = Math.round(Math.max(min, Math.min(max, value)) * 100);
  return (
    <FieldFrame
      labelId={labelId}
      label={label}
      onReset={onReset}
      resetLabel={resetLabel}
      aside={
        <span className="n-mono inline-flex h-5 items-center rounded-md border border-border/70 bg-card/60 px-1.5 text-[10px] font-medium leading-none text-foreground">
          {mixed ? t('inspector.mixed') : `${percent}%`}
        </span>
      }
    >
      <div
        data-testid="opacity-slider"
        className="min-w-0 rounded-xl border border-border/80 bg-card/40 shadow-[inset_0_1px_0_rgba(221,221,245,0.04)] transition-colors focus-within:border-primary/70 focus-within:ring-2 focus-within:ring-ring/60"
      >
        <BubbleSlider
          min={minPercent}
          max={maxPercent}
          step={1}
          value={percent}
          disabled={disabled}
          aria-label={label}
          formatValueText={(next) => `${next}%`}
          format={(next) => `${next}%`}
          onValueChange={(next) => onChange(next / 100)}
          className="h-10 items-center px-3 pb-0 pointer-coarse:h-12"
        />
      </div>
    </FieldFrame>
  );
}

export function BoundField({ label, path }: { label: string; path: string }) {
  const { t } = useI18n();
  const id = useId();
  return (
    <FieldFrame
      htmlFor={id}
      label={label}
      aside={
        <span className="inline-flex h-5 items-center rounded-full border border-primary/45 bg-primary/15 px-1.5 text-[10px] font-medium leading-none text-foreground">
          {t('inspector.boundTag')}
        </span>
      }
    >
      <div className="relative flex min-w-0 items-center">
        <Link2 className="pointer-events-none absolute left-2.5 size-3.5 text-primary/80" aria-hidden="true" />
        <input id={id} type="text" value={path} readOnly disabled className={cn(CONTROL_CLASS, 'n-mono pl-8 text-[11px]')} />
      </div>
    </FieldFrame>
  );
}

export function ColorControl({
  label,
  value,
  defaultToken,
  allowAuto,
  previewToken,
  tokens = COLOR_TOKENS,
  onChange,
  onReset,
  resetLabel,
  disabled,
}: {
  label: string;
  value: string | undefined;
  defaultToken?: string;
  allowAuto?: boolean;
  previewToken?: string;
  tokens?: string[];
  onChange: (value: string | undefined) => void;
  onReset?: () => void;
  resetLabel?: string;
  disabled?: boolean;
}) {
  const { t, catalog } = useI18n();
  const project = useEditorStore(activeProjectOf);
  const previewTheme = useEditorStore((state) => state.previewTheme);
  const labelId = useId();
  const [openUp, setOpenUp] = useState(false);
  const resolved = useMemo(() => resolveTheme(projectThemeConfig(project, previewTheme)), [project, previewTheme]);
  const raw = typeof value === 'string' && value.trim() !== '' ? value.trim() : undefined;
  const current = raw ?? (allowAuto ? undefined : defaultToken);
  const swatchToken = current ?? previewToken ?? defaultToken ?? 'accent';
  const swatchColor = resolved.color(swatchToken);
  const isHex = /^#(?:[0-9a-fA-F]{3}|[0-9a-fA-F]{4}|[0-9a-fA-F]{6}|[0-9a-fA-F]{8})$/.test(swatchColor);
  const pickerHex = isHex ? swatchColor.slice(0, 7).toLowerCase() : '#8085c9';
  const isToken = current !== undefined && tokens.includes(current);
  const selectValue = current === undefined ? '__auto__' : isToken ? current : '__custom__';
  const visibleValueText = selectValue === '__auto__' ? t('inspector.colorAuto') : selectValue === '__custom__' ? t('inspector.colorCustom') : selectValue;
  const handleSelect = (next: string) => {
    if (next === '__auto__') onChange(undefined);
    else if (next === '__custom__') return;
    else onChange(next);
  };
  const tokenLabel = (token: string) => token;
  return (
    <FieldFrame labelId={labelId} label={label} onReset={onReset} resetLabel={resetLabel}>
      <div className="flex min-w-0 items-center gap-1.5">
        <ColorPicker
          value={pickerHex}
          alpha={false}
          disabled={disabled}
          labels={catalog.beui.colorPicker}
          className="shrink-0"
          onValueChange={(next) => {
            if (!disabled) onChange(next);
          }}
        >
          <ColorPickerTrigger
            aria-label={t('inspector.pickColor', { field: label })}
            title={t('inspector.pickColor', { field: label })}
            className="size-8 shrink-0 justify-center gap-0 rounded-lg border-border bg-card/50 p-0 shadow-[inset_0_1px_0_rgba(221,221,245,0.04)] outline-none transition-colors hover:border-primary/50 hover:bg-card/70 focus-visible:ring-2 focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-50 pointer-coarse:size-11"
            onClick={(event) => {
              if (event.currentTarget.getAttribute('aria-expanded') === 'true') return;
              const scroller = event.currentTarget.closest('.n-scroll');
              const bottom = scroller ? scroller.getBoundingClientRect().bottom : window.innerHeight;
              setOpenUp(event.currentTarget.getBoundingClientRect().bottom + 320 > bottom);
            }}
          >
            <span className="sr-only">{label}</span>
          </ColorPickerTrigger>
          <ColorPickerContent align="start" className={cn('z-[80] w-64', openUp && 'bottom-full top-auto mb-2 mt-0')}>
            <ColorPickerArea label={t('theme.colorArea')} />
            <ColorPickerHue label={t('theme.hue')} />
            <ColorPickerHexInput />
          </ColorPickerContent>
        </ColorPicker>
        <Select value={selectValue} onValueChange={handleSelect} disabled={disabled} className="min-w-0 flex-1">
          <SelectTrigger
            aria-label={`${label}: ${visibleValueText}`}
            radius={14}
            className={cn(CONTROL_CLASS, 'flex items-center justify-between gap-2 px-2.5 text-left')}
          >
            <SelectValue placeholder={selectValue} />
          </SelectTrigger>
          <SelectContent>
            {allowAuto ? (
              <SelectItem value="__auto__">{t('inspector.colorAuto')}</SelectItem>
            ) : null}
            {!isToken && current !== undefined ? (
              <SelectItem value="__custom__">{t('inspector.colorCustom')}</SelectItem>
            ) : null}
            {tokens.map((token) => (
              <SelectItem key={token} value={token}>
                <span
                  className="size-3 shrink-0 rounded-full border border-border"
                  style={{ background: resolved.color(token) }}
                  aria-hidden="true"
                />
                <span className="n-mono truncate text-[11px]">{tokenLabel(token)}</span>
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>
    </FieldFrame>
  );
}

function parseNumberList(raw: string): number[] | null {
  const tokens = raw.split(/[\s,]+/).filter(Boolean);
  const numbers = tokens.map((token) => Number(token));
  return numbers.every((number) => Number.isFinite(number)) ? numbers : null;
}

export function ValuesControl({
  label,
  value,
  onChange,
  disabled,
  onReset,
  resetLabel,
}: {
  label: string;
  value: number[];
  onChange: (values: number[]) => void;
  disabled?: boolean;
  onReset?: () => void;
  resetLabel?: string;
}) {
  const { t } = useI18n();
  const id = useId();
  const [draft, setDraft] = useState(() => value.join(', '));
  const [invalid, setInvalid] = useState(false);
  const focusedRef = useRef(false);
  useEffect(() => {
    if (!focusedRef.current) {
      setDraft(value.join(', '));
      setInvalid(false);
    }
  }, [value]);
  const commit = (raw: string) => {
    focusedRef.current = false;
    const parsed = raw.trim() === '' ? [] : parseNumberList(raw);
    if (parsed === null) {
      setInvalid(true);
      return;
    }
    setInvalid(false);
    onChange(parsed);
    setDraft(parsed.join(', '));
  };
  return (
    <FieldFrame
      htmlFor={id}
      label={label}
      onReset={onReset}
      resetLabel={resetLabel}
      error={invalid ? t('inspector.valuesInvalid') : undefined}
    >
      <input
        id={id}
        type="text"
        inputMode="decimal"
        autoComplete="off"
        spellCheck={false}
        value={draft}
        disabled={disabled}
        placeholder="3, 5, 8, 13"
        aria-invalid={invalid || undefined}
        aria-describedby={invalid ? `${id}-error` : undefined}
        onFocus={() => {
          focusedRef.current = true;
        }}
        onChange={(event) => {
          setDraft(event.target.value);
          if (invalid) setInvalid(false);
        }}
        onBlur={(event) => commit(event.target.value)}
        onKeyDown={(event) => {
          if (event.key === 'Enter' && !event.nativeEvent.isComposing) {
            event.preventDefault();
            commit(event.currentTarget.value);
            event.currentTarget.blur();
          }
          event.stopPropagation();
        }}
        className={cn(CONTROL_CLASS, invalid && 'border-destructive/60 ring-2 ring-destructive/25')}
      />
    </FieldFrame>
  );
}

const IMAGE_DATA_RE = /^data:image\/(?:png|jpe?g|webp|gif);base64,/;

export function AssetControl({
  label,
  value,
  onChange,
  disabled,
  onReset,
  resetLabel,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  disabled?: boolean;
  onReset?: () => void;
  resetLabel?: string;
}) {
  const { t } = useI18n();
  const card = useEditorStore(activeCardOf);
  const id = useId();
  const hintId = `${id}-hint`;
  const errorId = `${id}-error`;
  const fileRef = useRef<HTMLInputElement>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [dragActive, setDragActive] = useState(false);
  const resolved = resolveAsset(value || undefined, card.assets);
  const blocked = disabled === true || busy;
  const dropTargetLabel = resolved ? t('inspector.imageReplace') : t('inspector.imageChoose');
  const onFile = async (file: File | undefined) => {
    if (!file) return;
    setError(null);
    if (!file.type.startsWith('image/')) {
      setError(t('inspector.imageInvalid'));
      return;
    }
    setBusy(true);
    try {
      const dataUrl = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result ?? ''));
        reader.onerror = () => reject(new Error('read failed'));
        reader.readAsDataURL(file);
      });
      if (!IMAGE_DATA_RE.test(dataUrl) || dataUrl.length > 200000) {
        setError(t('inspector.imageInvalid'));
        return;
      }
      onChange(dataUrl);
    } catch {
      setError(t('inspector.imageInvalid'));
    } finally {
      setBusy(false);
      if (fileRef.current) fileRef.current.value = '';
    }
  };
  const hasFileDrag = (event: DragEvent<HTMLDivElement>) =>
    Array.from(event.dataTransfer?.types ?? []).includes('Files');
  const onDragOver = (event: DragEvent<HTMLDivElement>) => {
    if (blocked || !hasFileDrag(event)) return;
    event.preventDefault();
    event.dataTransfer.dropEffect = 'copy';
    if (!dragActive) setDragActive(true);
  };
  const onDragLeave = (event: DragEvent<HTMLDivElement>) => {
    const next = event.relatedTarget as Node | null;
    if (next && event.currentTarget.contains(next)) return;
    setDragActive(false);
  };
  const onDrop = (event: DragEvent<HTMLDivElement>) => {
    if (blocked || !hasFileDrag(event)) return;
    event.preventDefault();
    setDragActive(false);
    void onFile(event.dataTransfer.files?.[0]);
  };
  const statusText = resolved
    ? t('inspector.imageReady')
    : value !== ''
      ? t('inspector.imageUnresolved')
      : t('inspector.assetEmpty');
  return (
    <FieldFrame htmlFor={id} label={label} onReset={onReset} resetLabel={resetLabel}>
      <div className="flex min-w-0 flex-col gap-1.5">
        <div
          data-testid="asset-dropzone"
          data-dragging={dragActive ? 'true' : undefined}
          data-invalid={error ? 'true' : undefined}
          onDragEnter={onDragOver}
          onDragOver={onDragOver}
          onDragLeave={onDragLeave}
          onDrop={onDrop}
          className={cn(
            'flex min-w-0 flex-col gap-2 rounded-xl border bg-card/40 p-2 shadow-[inset_0_1px_0_rgba(221,221,245,0.04)] transition-colors',
            error
              ? 'border-destructive/45'
              : dragActive
                ? 'border-primary/70 bg-primary/10 ring-2 ring-ring/50'
                : resolved
                  ? 'border-border hover:border-primary/35'
                  : 'border-dashed border-border hover:border-primary/40',
          )}
        >
          <input
            ref={fileRef}
            type="file"
            accept="image/png,image/jpeg,image/webp,image/gif"
            className="sr-only"
            tabIndex={-1}
            aria-hidden="true"
            onChange={(event) => void onFile(event.target.files?.[0])}
          />
          <button
            type="button"
            disabled={blocked}
            aria-label={dropTargetLabel}
            aria-describedby={hintId}
            aria-busy={busy || undefined}
            title={dropTargetLabel}
            onClick={() => fileRef.current?.click()}
            className="group flex min-h-14 w-full min-w-0 cursor-pointer items-center gap-2.5 rounded-lg p-0.5 text-left outline-none transition-colors focus-visible:ring-2 focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-60 pointer-coarse:min-h-16"
          >
            <span
              className={cn(
                'relative grid h-14 w-16 shrink-0 place-items-center overflow-hidden rounded-lg border bg-background/80 shadow-[inset_0_1px_0_rgba(221,221,245,0.06)] transition-colors',
                resolved ? 'border-primary/40' : 'border-border group-hover:border-primary/40',
              )}
            >
              {resolved ? (
                <img src={resolved} alt="" draggable={false} className="size-full object-cover" />
              ) : (
                <FileImage className="size-5 text-muted-foreground/70 transition-colors group-hover:text-primary" aria-hidden="true" />
              )}
              {busy ? (
                <span className="absolute inset-0 grid place-items-center bg-background/75">
                  <RefreshCw className="size-4 animate-spin text-primary motion-reduce:animate-none" aria-hidden="true" />
                </span>
              ) : null}
            </span>
            <span className="flex min-w-0 flex-1 flex-col gap-0.5">
              <span className="min-w-0 text-xs font-medium leading-4 text-foreground">
                {dragActive ? t('inspector.imageDropActive') : dropTargetLabel}
              </span>
              <span id={hintId} className="min-w-0 text-[11px] leading-4 text-muted-foreground">
                {t('inspector.imageFormats')}
              </span>
            </span>
            <span
              aria-hidden="true"
              className={cn(
                'grid size-8 shrink-0 place-items-center rounded-lg border border-border bg-card/60 text-muted-foreground transition-colors',
                'group-hover:border-primary/50 group-hover:bg-primary/20 group-hover:text-foreground',
                'group-focus-visible:border-primary/50 group-focus-visible:bg-primary/20 group-focus-visible:text-foreground',
              )}
            >
              {resolved ? <RefreshCw className="size-3.5" /> : <Upload className="size-3.5" />}
            </span>
          </button>
          {error ? (
            <p
              role="alert"
              id={errorId}
              className="flex min-w-0 items-start gap-2 rounded-lg border border-destructive/35 bg-destructive/10 px-2.5 py-2 text-destructive"
            >
              <CircleAlert className="mt-0.5 size-3.5 shrink-0" aria-hidden="true" />
              <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                <span className="text-[11px] font-semibold leading-4">{t('inspector.imageErrorTitle')}</span>
                <span className="break-words text-[11px] leading-4 [overflow-wrap:anywhere]">{error}</span>
              </span>
            </p>
          ) : null}
          <div className="flex min-w-0 items-center justify-between gap-2 px-0.5">
            <span className="flex min-w-0 flex-1 items-start gap-1.5 text-[11px] leading-4 text-muted-foreground">
              {resolved ? (
                <Check className="mt-0.5 size-3.5 shrink-0 text-primary" aria-hidden="true" />
              ) : value !== '' ? (
                <CircleAlert className="mt-0.5 size-3.5 shrink-0" aria-hidden="true" />
              ) : (
                <span className="mt-1.5 size-1.5 shrink-0 rounded-full border border-border" aria-hidden="true" />
              )}
              <span className="min-w-0 break-words">{statusText}</span>
            </span>
            {value !== '' && !disabled ? (
              <button
                type="button"
                onClick={() => {
                  setError(null);
                  onChange('');
                }}
                className="inline-flex h-6 shrink-0 cursor-pointer items-center gap-1 rounded-md px-1.5 text-[11px] font-medium text-muted-foreground outline-none transition-colors hover:bg-destructive/15 hover:text-destructive focus-visible:ring-2 focus-visible:ring-ring pointer-coarse:h-11 pointer-coarse:px-2"
              >
                <Trash className="size-3.5" aria-hidden="true" />
                {t('inspector.imageRemove')}
              </button>
            ) : null}
          </div>
        </div>
        <div className="relative flex min-w-0 items-center">
          <Link2 className="pointer-events-none absolute left-2.5 size-3.5 text-muted-foreground/80" aria-hidden="true" />
          <input
            id={id}
            type="text"
            autoComplete="off"
            spellCheck={false}
            value={value}
            disabled={disabled}
            placeholder={t('inspector.assetPlaceholder')}
            aria-invalid={error ? true : undefined}
            aria-describedby={error ? errorId : hintId}
            onChange={(event) => {
              setError(null);
              onChange(event.target.value);
            }}
            onKeyDown={(event) => {
              if (event.key === 'Enter' && !event.nativeEvent.isComposing) {
                event.preventDefault();
                event.currentTarget.blur();
              }
              event.stopPropagation();
            }}
            className={cn(
              CONTROL_CLASS,
              'n-mono min-w-0 flex-1 pl-8 text-[10px]',
              error && 'border-destructive/60',
            )}
          />
        </div>
      </div>
    </FieldFrame>
  );
}

export function IconPicker({
  label,
  value,
  options,
  onChange,
  disabled,
  onReset,
  resetLabel,
}: {
  label: string;
  value: IconName;
  options: FieldOption[];
  onChange: (value: string) => void;
  disabled?: boolean;
  onReset?: () => void;
  resetLabel?: string;
}) {
  const { t } = useI18n();
  const labelId = useId();
  return (
    <FieldFrame labelId={labelId} label={label} onReset={onReset} resetLabel={resetLabel}>
      <div
        role="group"
        aria-labelledby={labelId}
        className="grid grid-cols-5 gap-1 rounded-xl border border-border/80 bg-card/40 p-1 shadow-[inset_0_1px_0_rgba(221,221,245,0.04)]"
      >
        {options.map((option) => {
          const active = option.value === value;
          const name = option.value as IconName;
          const text = t(option.labelKey);
          return (
            <button
              key={option.value}
              type="button"
              aria-pressed={active}
              aria-label={text}
              title={text}
              disabled={disabled}
              onClick={() => onChange(option.value)}
              className={cn(
                'inline-flex h-8 min-w-0 cursor-pointer items-center justify-center rounded-lg border outline-none transition-colors focus-visible:ring-2 focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-50 pointer-coarse:h-11',
                active ? SEGMENT_ON : 'border-transparent text-muted-foreground hover:bg-muted/70 hover:text-foreground',
              )}
            >
              <svg viewBox="0 0 24 24" className="size-4" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d={ICON_PATHS[name]} />
              </svg>
            </button>
          );
        })}
      </div>
    </FieldFrame>
  );
}

export function AlignIcon({ edge }: { edge: 'left' | 'centerX' | 'right' | 'top' | 'centerY' | 'bottom' | 'distributeX' | 'distributeY' }) {
  if (edge === 'left') return <AlignStartVertical className="size-4" aria-hidden="true" />;
  if (edge === 'centerX') return <AlignCenterVertical className="size-4" aria-hidden="true" />;
  if (edge === 'right') return <AlignEndVertical className="size-4" aria-hidden="true" />;
  if (edge === 'top') return <AlignStartHorizontal className="size-4" aria-hidden="true" />;
  if (edge === 'centerY') return <AlignCenterHorizontal className="size-4" aria-hidden="true" />;
  if (edge === 'bottom') return <AlignEndHorizontal className="size-4" aria-hidden="true" />;
  if (edge === 'distributeX') return <AlignHorizontalDistributeCenter className="size-4" aria-hidden="true" />;
  return <AlignVerticalDistributeCenter className="size-4" aria-hidden="true" />;
}
