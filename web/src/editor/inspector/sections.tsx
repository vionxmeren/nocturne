import { ChevronDown } from '@keyline-icons/react';
import { useCallback, useState, type ReactNode } from 'react';
import { Collapsible, CollapsibleContent, CollapsibleIndicator, CollapsibleTrigger } from '@/components/ui/collapsible';
import { cn } from '@/lib/utils';

export const INSPECTOR_SECTIONS_STORAGE_KEY = 'nocturne.inspector.sections.v1';

type SectionMap = Record<string, boolean>;

function readSectionMap(): SectionMap {
  try {
    if (typeof localStorage === 'undefined') return {};
    const raw = localStorage.getItem(INSPECTOR_SECTIONS_STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as unknown;
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return {};
    const next: SectionMap = {};
    for (const [key, value] of Object.entries(parsed as Record<string, unknown>)) {
      if (typeof value === 'boolean') next[key] = value;
    }
    return next;
  } catch {
    return {};
  }
}

function writeSectionState(scope: string, id: string, open: boolean): void {
  try {
    if (typeof localStorage === 'undefined') return;
    const current = readSectionMap();
    current[`${scope}:${id}`] = open;
    localStorage.setItem(INSPECTOR_SECTIONS_STORAGE_KEY, JSON.stringify(current));
  } catch {
    // Storage may be blocked; the open state still applies for this mount.
  }
}

export function usePersistedOpen(scope: string, id: string, defaultOpen: boolean): [boolean, (open: boolean) => void] {
  const [open, setOpenState] = useState<boolean>(() => {
    const stored = readSectionMap()[`${scope}:${id}`];
    return typeof stored === 'boolean' ? stored : defaultOpen;
  });
  const setOpen = useCallback(
    (next: boolean) => {
      setOpenState(next);
      writeSectionState(scope, id, next);
    },
    [scope, id],
  );
  return [open, setOpen];
}

export function InspectorSection({
  scope,
  id,
  title,
  defaultOpen = true,
  badge,
  children,
  testId,
}: {
  scope: 'card' | 'layer';
  id: string;
  title: string;
  defaultOpen?: boolean;
  badge?: ReactNode;
  children: ReactNode;
  testId?: string;
}) {
  const [open, setOpen] = usePersistedOpen(scope, id, defaultOpen);
  return (
    <Collapsible
      open={open}
      onOpenChange={setOpen}
      className="border-b border-border/70"
      data-testid={testId ? `${testId}-${id}` : undefined}
    >
      <CollapsibleTrigger
        className={cn(
          'group/section flex min-h-10 w-full items-center justify-between gap-2 border-l-2 border-transparent py-2 pl-3.5 pr-4 text-left text-[13px] font-semibold text-foreground outline-none transition-colors',
          'hover:bg-muted/40 data-[state=open]:border-primary/60 focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring pointer-coarse:min-h-11',
        )}
      >
        <span className="min-w-0 truncate text-[13px] font-semibold leading-5">{title}</span>
        <span className="flex shrink-0 items-center gap-1.5">
          {badge ? (
            <span className="inline-flex h-5 items-center rounded-full border border-border/70 bg-card/60 px-2 text-[10px] font-medium leading-none text-muted-foreground">
              {badge}
            </span>
          ) : null}
          <CollapsibleIndicator className="grid size-5 place-items-center rounded-md border border-border/60 bg-card/40 text-muted-foreground transition-colors group-hover/section:border-primary/40 group-hover/section:text-foreground">
            <ChevronDown className="size-3" aria-hidden="true" />
          </CollapsibleIndicator>
        </span>
      </CollapsibleTrigger>
      <CollapsibleContent>
        <div className="flex flex-col gap-2.5 px-4 pb-4 pt-1.5">{children}</div>
      </CollapsibleContent>
    </Collapsible>
  );
}
