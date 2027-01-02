import type { ReactNode } from 'react';
import { cn } from '@/lib/utils';
import type { IconComponent } from '@/lib/icons';

/**
 * Framed, elevated surface shared by the project, view and more dropdown panels.
 * The 8px padding matches the base dropdown separator -mx-2 bleed, and
 * overflow-x-hidden plus n-scroll keep tall menus on a quiet vertical scroll.
 */
export const MENU_PANEL_CLASS =
  'n-scroll overflow-x-hidden rounded-2xl border border-border bg-card/95 p-2 text-foreground shadow-[0_22px_54px_-22px_rgba(0,0,0,0.85),inset_0_1px_0_rgba(221,221,245,0.06)] backdrop-blur-md';

/** Row rhythm shared by every upgraded menu row. */
export const MENU_ROW_CLASS =
  'group gap-2.5 rounded-lg px-2.5 py-1.5 transition-colors data-[highlighted]:bg-foreground/[0.06]';

/** Small uppercase section header with an optional right-hand hint. */
export function MenuSectionLabel({ children, hint }: { children: ReactNode; hint?: ReactNode }) {
  return (
    <div
      data-menu-section=""
      className="flex items-center justify-between gap-2 px-2.5 pb-1 pt-2 text-[10px] font-semibold uppercase tracking-[0.09em] text-muted-foreground"
    >
      <span className="flex min-w-0 items-center gap-1.5">
        <span className="truncate">{children}</span>
      </span>
      {hint ? (
        <span className="n-mono shrink-0 text-[10px] font-medium normal-case tracking-normal text-muted-foreground">
          {hint}
        </span>
      ) : null}
    </div>
  );
}

/** Framed 24 px icon chip that lights up with the highlighted menu row. */
export function MenuIconChip({
  children,
  tone = 'default',
}: {
  children: ReactNode;
  tone?: 'default' | 'primary' | 'destructive';
}) {
  return (
    <span
      aria-hidden="true"
      data-menu-icon={tone}
      className={cn(
        'grid size-6 shrink-0 place-items-center rounded-md border shadow-[inset_0_1px_0_rgba(221,221,245,0.06)] transition-colors',
        tone === 'default' && 'border-border/70 bg-background/50',
        tone === 'primary' && 'border-primary/35 bg-primary/15',
        tone === 'destructive' && 'border-destructive/35 bg-destructive/10',
        'group-data-[highlighted]:border-primary/40 group-data-[highlighted]:bg-primary/15',
      )}
    >
      {children}
    </span>
  );
}

/** Convenience wrapper for a Keyline icon inside a menu chip. */
export function MenuItemIcon({
  icon: Icon,
  tone = 'default',
}: {
  icon: IconComponent;
  tone?: 'default' | 'primary' | 'destructive';
}) {
  return (
    <MenuIconChip tone={tone}>
      <Icon
        className={cn(
          'size-3.5 shrink-0',
          tone === 'primary'
            ? 'text-[color:var(--nocturne-lilac)]'
            : tone === 'destructive'
              ? 'text-destructive'
              : 'text-muted-foreground transition-colors group-data-[highlighted]:text-foreground',
        )}
        aria-hidden="true"
      />
    </MenuIconChip>
  );
}

/**
 * Two-line menu row label. The description is supplementary and hidden from
 * the accessible name and from compact phone menus so rows stay short.
 */
export function MenuItemText({
  label,
  description,
  badge,
  tone = 'default',
}: {
  label: ReactNode;
  description?: ReactNode;
  badge?: ReactNode;
  tone?: 'default' | 'destructive';
}) {
  return (
    <span className="flex min-w-0 flex-1 flex-col items-start gap-0.5 text-left">
      <span className="flex min-w-0 items-center gap-1.5">
        <span
          data-menu-label=""
          className={cn(
            'whitespace-nowrap text-[13px] font-medium leading-4',
            tone === 'destructive' ? 'text-destructive' : 'text-foreground',
          )}
        >
          {label}
        </span>
        {badge ? (
          <span
            aria-hidden="true"
            className="inline-flex h-4 shrink-0 items-center rounded-sm border border-primary/30 bg-primary/15 px-1.5 text-[9px] font-semibold uppercase tracking-[0.08em] text-[color:var(--nocturne-lilac)]"
          >
            {badge}
          </span>
        ) : null}
      </span>
      {description ? (
        <span
          aria-hidden="true"
          data-menu-description=""
          className="hidden text-[11px] font-normal leading-4 text-muted-foreground sm:block"
        >
          {description}
        </span>
      ) : null}
    </span>
  );
}

/** Small decorative value chip for submenu triggers such as the current language. */
export function MenuValueChip({ children }: { children: ReactNode }) {
  return (
    <span
      aria-hidden="true"
      className="n-mono shrink-0 rounded-sm border border-border/70 bg-background/50 px-1.5 text-[10px] font-medium leading-4 text-muted-foreground"
    >
      {children}
    </span>
  );
}
