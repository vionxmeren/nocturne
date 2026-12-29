import { forwardRef, type ButtonHTMLAttributes, type ReactNode } from 'react';
import { cn } from '@/lib/utils';
import { Tooltip } from '@/components/ui/tooltip';

export interface IconButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  /** Accessible name. Always required: icon-only buttons carry a name. */
  label: string;
  /** Tooltip text. Falls back to the accessible name. */
  tooltip?: ReactNode;
  active?: boolean;
  tone?: 'default' | 'danger';
  size?: 'sm' | 'md';
  /** Preferred tooltip side. Defaults to bottom; bottom-anchored controls pass top. */
  tooltipSide?: 'top' | 'bottom';
  children: ReactNode;
}

/**
 * Icon-only button with a Keyline icon, tooltip and 44 px coarse-pointer hit area.
 * Uses `aria-pressed` only for toggle buttons (pass `active`).
 */
export const IconButton = forwardRef<HTMLButtonElement, IconButtonProps>(function IconButton(
  { label, tooltip, active, tone = 'default', size = 'md', tooltipSide = 'bottom', className, children, type = 'button', ...props },
  ref,
) {
  const button = (
    <button
      ref={ref}
      type={type}
      aria-label={props['aria-label'] ?? label}
      aria-pressed={active}
      className={cn(
        'inline-flex shrink-0 cursor-pointer items-center justify-center rounded-lg text-muted-foreground transition-colors outline-none',
        'hover:bg-muted hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-40',
        size === 'sm' ? 'h-8 w-8 pointer-coarse:h-11 pointer-coarse:w-11' : 'h-9 w-9 pointer-coarse:h-11 pointer-coarse:w-11',
        active && 'bg-muted text-foreground',
        tone === 'danger' && 'hover:bg-destructive/20 hover:text-destructive',
        className,
      )}
      {...props}
    >
      {children}
    </button>
  );
  return (
    <Tooltip content={tooltip ?? label} side={tooltipSide}>
      {button}
    </Tooltip>
  );
});
