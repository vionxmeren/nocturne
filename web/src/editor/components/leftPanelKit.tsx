import { Search, X } from '@keyline-icons/react';
import { cn } from '@/lib/utils';

export interface PanelSearchProps {
  value: string;
  onChange: (value: string) => void;
  placeholder: string;
  label: string;
  clearLabel: string;
  testId?: string;
}

/** Compact search field shared by the Blocks and Templates tabs. */
export function PanelSearch({ value, onChange, placeholder, label, clearLabel, testId }: PanelSearchProps) {
  return (
    <div className="relative flex items-center">
      <Search className="pointer-events-none absolute left-2.5 size-3.5 text-muted-foreground" aria-hidden="true" />
      <input
        type="search"
        value={value}
        onChange={(event) => onChange(event.target.value)}
        placeholder={placeholder}
        aria-label={label}
        data-testid={testId}
        autoComplete="off"
        spellCheck={false}
        className={cn(
          'h-8 w-full min-w-0 rounded-xl border border-border bg-card/40 pl-8 pr-8 text-xs text-foreground shadow-[inset_0_1px_0_rgba(221,221,245,0.04)] outline-none transition-colors',
          'placeholder:text-muted-foreground/70 hover:border-primary/40 hover:bg-card/60 focus-visible:border-primary/60 focus-visible:bg-card/70 focus-visible:ring-2 focus-visible:ring-ring/60',
          'pointer-coarse:h-11 pointer-coarse:pr-11',
          '[&::-webkit-search-cancel-button]:hidden [&::-ms-clear]:hidden',
        )}
      />
      {value ? (
        <button
          type="button"
          aria-label={clearLabel}
          title={clearLabel}
          onClick={() => onChange('')}
          className="absolute right-1 grid size-6 cursor-pointer place-items-center rounded-md text-muted-foreground outline-none transition-colors hover:bg-muted hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring pointer-coarse:right-0 pointer-coarse:size-11"
        >
          <X className="size-3.5" aria-hidden="true" />
        </button>
      ) : null}
    </div>
  );
}

export interface FilterChipOption {
  id: string;
  label: string;
  /** Optional decorative count shown in a small mono pill. */
  count?: number;
}

export interface FilterChipsProps {
  options: FilterChipOption[];
  value: string;
  onChange: (id: string) => void;
  label: string;
  testIdPrefix: string;
}

/** Wrapping set of toggle chips with aria-pressed state and optional count pills. */
export function FilterChips({ options, value, onChange, label, testIdPrefix }: FilterChipsProps) {
  return (
    <div role="group" aria-label={label} className="flex min-w-0 flex-wrap gap-1">
      {options.map((option) => {
        const active = option.id === value;
        return (
          <button
            key={option.id}
            type="button"
            aria-pressed={active}
            data-testid={`${testIdPrefix}-${option.id}`}
            onClick={() => onChange(option.id)}
            className={cn(
              'inline-flex h-7 max-w-full shrink-0 cursor-pointer items-center gap-1 truncate rounded-full border px-2 text-[11px] font-medium outline-none transition-colors focus-visible:ring-2 focus-visible:ring-ring pointer-coarse:h-11 pointer-coarse:px-2.5',
              active
                ? 'border-primary/60 bg-primary/20 text-foreground ring-1 ring-inset ring-primary/30 shadow-[inset_0_1px_0_rgba(221,221,245,0.08)]'
                : 'border-border bg-card/40 text-muted-foreground hover:border-primary/40 hover:bg-muted hover:text-foreground',
            )}
          >
            <span className="truncate">{option.label}</span>
            {option.count !== undefined ? (
              <span
                aria-hidden="true"
                className="n-mono rounded-full bg-foreground/10 px-1 text-[10px] font-medium leading-4 opacity-80"
              >
                {option.count}
              </span>
            ) : null}
          </button>
        );
      })}
    </div>
  );
}
