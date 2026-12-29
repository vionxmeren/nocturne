import { forwardRef, type ButtonHTMLAttributes, type ReactNode, type Ref } from 'react';
import { cn } from '@/lib/utils';
import { Tooltip } from '@/components/ui/tooltip';
import type { SaveStatus } from '../../store';

/** Below the top bar edge, not just the button edge, so tooltips never touch the bar border. */
export const TOPBAR_TOOLTIP_OFFSET = 14;

/** Keyboard shortcut key lists shared by tooltips, menus and tests. */
export const SHORTCUTS = {
  palette: ['Ctrl/⌘', 'K'],
  undo: ['Ctrl/⌘', 'Z'],
  redo: ['Ctrl/⌘', 'Shift', 'Z'],
  replay: ['R'],
  loop: ['L'],
  theme: ['T'],
  focus: ['F'],
  leftPanel: ['Ctrl/⌘', 'B'],
  rightPanel: ['Ctrl/⌘', 'Alt', 'B'],
  export: ['Ctrl/⌘', 'Shift', 'E'],
  publish: ['Ctrl/⌘', 'Shift', 'P'],
  fit: ['Shift', '1'],
  shortcuts: ['?'],
  selectTool: ['V'],
  handTool: ['H'],
  zoomReset: ['Ctrl/⌘', '0'],
  zoomIn: ['Ctrl/⌘', '+'],
  zoomOut: ['Ctrl/⌘', '-'],
} as const;

export function Kbd({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <kbd
      className={cn(
        'n-mono inline-flex h-5 min-w-5 shrink-0 items-center justify-center rounded-[5px] border border-border bg-background px-1 text-[10px] font-medium leading-none text-muted-foreground',
        className,
      )}
    >
      {children}
    </kbd>
  );
}

export function ShortcutKeycaps({ keys, className }: { keys: readonly string[]; className?: string }) {
  if (keys.length === 0) return null;
  return (
    <span className={cn('inline-flex shrink-0 items-center gap-1', className)}>
      {keys.map((key) => (
        <Kbd key={key}>{key}</Kbd>
      ))}
    </span>
  );
}

/** One-line tooltip body: label plus optional shortcut keycaps. */
export function TooltipHint({ label, keys }: { label: ReactNode; keys?: readonly string[] }) {
  return (
    <span className="inline-flex items-center gap-2">
      <span>{label}</span>
      {keys && keys.length > 0 ? <ShortcutKeycaps keys={keys} /> : null}
    </span>
  );
}

/** Right-aligned shortcut keycaps for dropdown menu rows. Hidden from the row's accessible name. */
export function MenuShortcut({ keys }: { keys: readonly string[] }) {
  return (
    <span aria-hidden="true" className="ml-auto inline-flex shrink-0 pl-4">
      <ShortcutKeycaps keys={keys} />
    </span>
  );
}

/** Tailwind classes shared by toolbar buttons, menu triggers and popover controls. */
export function toolbarButtonClass({
  variant = 'ghost',
  compact,
  labeled,
  pressed = false,
  className,
}: {
  variant?: 'ghost' | 'secondary' | 'primary';
  compact: boolean;
  labeled: boolean;
  pressed?: boolean;
  className?: string;
}): string {
  return cn(
    'inline-flex shrink-0 cursor-pointer items-center justify-center rounded-lg font-medium outline-none transition-colors',
    'focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background',
    'aria-disabled:cursor-not-allowed aria-disabled:opacity-40',
    compact
      ? labeled
        ? 'h-8 gap-1.5 px-3 text-xs'
        : 'h-8 w-8'
      : labeled
        ? 'h-11 gap-2 px-3.5 text-[13px]'
        : 'h-11 w-11',
    variant === 'ghost' && [
      'text-muted-foreground hover:bg-muted hover:text-foreground',
      'aria-disabled:hover:bg-transparent aria-disabled:hover:text-muted-foreground',
      pressed && 'bg-primary/15 text-foreground ring-1 ring-inset ring-primary/45 hover:bg-primary/20 hover:text-foreground',
    ],
    variant === 'secondary' &&
      'border border-border bg-card text-foreground hover:border-primary/50 hover:bg-muted aria-disabled:hover:border-border aria-disabled:hover:bg-card',
    variant === 'primary' && 'bg-primary font-semibold text-primary-foreground hover:bg-primary/90',
    className,
  );
}

export interface ToolbarButtonProps extends Omit<ButtonHTMLAttributes<HTMLButtonElement>, 'children'> {
  /** Accessible name. Also the visible label when `showLabel` is set. */
  label: string;
  /** Tooltip body. Defaults to the label plus optional shortcut keycaps. */
  tooltip?: ReactNode;
  shortcut?: readonly string[];
  variant?: 'ghost' | 'secondary' | 'primary';
  compact: boolean;
  /** Render the label next to the icon. */
  showLabel?: boolean;
  /** Toggle state. When defined the button gets `aria-pressed`. */
  pressed?: boolean;
  /**
   * Soft disabled: keeps the button focusable and hoverable so its tooltip can
   * explain why it is disabled, while blocking activation.
   */
  softDisabled?: boolean;
  icon?: ReactNode;
  children?: ReactNode;
}

function assignRef<T>(ref: Ref<T> | undefined, node: T | null): void {
  if (typeof ref === 'function') ref(node);
  else if (ref) ref.current = node;
}

export const ToolbarButton = forwardRef<HTMLButtonElement, ToolbarButtonProps>(function ToolbarButton(
  {
    label,
    tooltip,
    shortcut,
    variant = 'ghost',
    compact,
    showLabel = false,
    pressed,
    softDisabled = false,
    icon,
    children,
    className,
    onClick,
    ...props
  },
  ref,
) {
  const content = tooltip ?? (shortcut && shortcut.length > 0 ? <TooltipHint label={label} keys={shortcut} /> : label);
  return (
    <Tooltip content={content} side="bottom" sideOffset={TOPBAR_TOOLTIP_OFFSET}>
      <button
        ref={(node) => assignRef(ref, node)}
        type="button"
        aria-label={label}
        aria-pressed={pressed}
        aria-disabled={softDisabled || undefined}
        data-disabled={softDisabled ? '' : undefined}
        onClick={(event) => {
          if (softDisabled) {
            event.preventDefault();
            return;
          }
          onClick?.(event);
        }}
        className={toolbarButtonClass({ variant, compact, labeled: showLabel, pressed, className })}
        {...props}
      >
        {icon}
        {showLabel ? <span className="truncate">{label}</span> : null}
        {children}
      </button>
    </Tooltip>
  );
});

export function ToolbarDivider({ compact }: { compact: boolean }) {
  return (
    <span
      aria-hidden="true"
      data-testid="toolbar-divider"
      className={cn('mx-0.5 h-4 w-px shrink-0 bg-border', compact ? 'h-4' : 'h-5')}
    />
  );
}

export function SaveStatusIndicator({
  mode,
  status,
  label,
  title,
}: {
  mode: 'full' | 'dot';
  status: SaveStatus;
  label: string;
  title: string;
}) {
  const dot = (
    <span
      aria-hidden="true"
      className={cn(
        'block size-2 shrink-0 rounded-full ring-2',
        status === 'saved' && 'bg-emerald-400 ring-emerald-400/20',
        status === 'saving' && 'bg-primary ring-primary/25 motion-safe:animate-pulse',
        status === 'error' && 'bg-destructive ring-destructive/25',
      )}
    />
  );

  if (mode === 'dot') {
    return (
      <span title={title} data-testid="save-status-title" className="inline-flex shrink-0 items-center justify-center">
        <span
          role="status"
          aria-live="polite"
          aria-atomic="true"
          data-testid="save-status"
          data-status={status}
          className={cn(
            'inline-flex h-11 w-6 shrink-0 items-center justify-center rounded-md',
            status === 'error' && 'text-destructive',
          )}
        >
          {dot}
          <span className="sr-only">{label}</span>
        </span>
      </span>
    );
  }

  return (
    <span title={title} data-testid="save-status-title" className="inline-flex shrink-0 items-center">
      <span
        role="status"
        aria-live="polite"
        aria-atomic="true"
        data-testid="save-status"
        data-status={status}
        className={cn(
          'inline-flex shrink-0 items-center gap-1.5 rounded-full px-1.5 text-xs font-medium text-muted-foreground',
          status === 'error' && 'text-destructive',
        )}
      >
        {dot}
        <span>{label}</span>
      </span>
    </span>
  );
}
