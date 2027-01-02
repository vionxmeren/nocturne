import { useEffect, useRef, useState } from 'react';
import { cn } from '@/lib/utils';

export interface TimelineNumberInputProps {
  value: number;
  label: string;
  onCommit: (value: number) => void;
  min?: number;
  max?: number;
  step?: number;
  unit?: string;
  testId?: string;
  className?: string;
  /** Digits shown while not focused. Defaults to 3 trimmed decimals. */
  precision?: number;
  disabled?: boolean;
  /** Render without the field ring for use inside a shared header control surface. */
  bare?: boolean;
}

function formatNumber(value: number, precision = 3): string {
  if (!Number.isFinite(value)) return '0';
  const rounded = Number(value.toFixed(precision));
  return String(rounded);
}

/**
 * Numeric field without native spinners. Commits on blur or Enter, steps with
 * ArrowUp and ArrowDown, and reverts on Escape. Stops key propagation so editor
 * shortcuts never fire while typing. The unit sits in an inset suffix chip that
 * mirrors the Inspector number field.
 */
export function TimelineNumberInput({
  value,
  label,
  onCommit,
  min,
  max,
  step = 0.05,
  unit,
  testId,
  className,
  precision = 3,
  disabled = false,
  bare = false,
}: TimelineNumberInputProps) {
  const [text, setText] = useState(() => formatNumber(value, precision));
  const focusedRef = useRef(false);

  useEffect(() => {
    if (!focusedRef.current) setText(formatNumber(value, precision));
  }, [value, precision]);

  const clampValue = (next: number): number => {
    let result = next;
    if (min !== undefined) result = Math.max(min, result);
    if (max !== undefined) result = Math.min(max, result);
    return result;
  };

  const commit = (raw: string) => {
    const trimmed = raw.trim();
    const parsed = Number(trimmed);
    if (trimmed === '' || !Number.isFinite(parsed)) {
      setText(formatNumber(value, precision));
      return;
    }
    const next = clampValue(parsed);
    setText(formatNumber(next, precision));
    if (Math.abs(next - value) > 1e-9) onCommit(next);
    else setText(formatNumber(value, precision));
  };

  const stepBy = (direction: 1 | -1) => {
    const base = Number(text);
    const current = Number.isFinite(base) && text.trim() !== '' ? base : value;
    const next = clampValue(Math.round((current + step * direction) * 1000) / 1000);
    setText(formatNumber(next, precision));
    if (Math.abs(next - value) > 1e-9) onCommit(next);
  };

  return (
    <span
      className={cn(
        bare
          ? 'relative inline-flex h-full min-w-0 items-center text-xs text-foreground'
          : 'relative inline-flex h-8 shrink-0 items-center rounded-lg bg-background/60 text-xs text-foreground ring-1 ring-inset ring-border/80 transition-[box-shadow,background-color] hover:ring-border focus-within:bg-background focus-within:ring-2 focus-within:ring-ring/60 pointer-coarse:h-11',
        disabled && 'opacity-50',
        className,
      )}
    >
      <input
        type="text"
        inputMode="decimal"
        autoComplete="off"
        spellCheck={false}
        aria-label={label}
        title={label}
        data-testid={testId}
        disabled={disabled}
        value={text}
        onFocus={(event) => {
          focusedRef.current = true;
          event.currentTarget.select();
        }}
        onBlur={(event) => {
          focusedRef.current = false;
          commit(event.currentTarget.value);
        }}
        onChange={(event) => setText(event.currentTarget.value)}
        onKeyDown={(event) => {
          event.stopPropagation();
          if (event.key === 'Enter') {
            event.preventDefault();
            commit(event.currentTarget.value);
            event.currentTarget.blur();
          } else if (event.key === 'Escape') {
            event.preventDefault();
            setText(formatNumber(value, precision));
            event.currentTarget.blur();
          } else if (event.key === 'ArrowUp') {
            event.preventDefault();
            stepBy(1);
          } else if (event.key === 'ArrowDown') {
            event.preventDefault();
            stepBy(-1);
          }
        }}
        className={cn(
          'n-mono h-full w-full min-w-0 bg-transparent text-left font-medium tabular-nums outline-none',
          bare ? (unit ? 'rounded-none pl-0 pr-1.5' : 'rounded-none px-0') : `rounded-lg pl-2 ${unit ? 'pr-7' : 'pr-2'}`,
        )}
      />
      {unit ? (
        <span
          aria-hidden="true"
          className={
            bare
              ? 'pointer-events-none shrink-0 text-[10px] font-medium leading-none text-muted-foreground'
              : 'pointer-events-none absolute right-1 top-1/2 flex h-5 min-w-5 -translate-y-1/2 items-center justify-center rounded-md border border-border/60 bg-muted/60 px-1 text-[10px] font-medium leading-none text-muted-foreground'
          }
        >
          {unit}
        </span>
      ) : null}
    </span>
  );
}
