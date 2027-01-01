import { X } from '@keyline-icons/react/shadcn';
import type { ReactNode } from 'react';
import { cn } from '@/lib/utils';
import { MorphingModal } from '@/components/beui/morphing-modal';
import { IconButton } from '@/components/ui/icon-button';
import { useI18n } from '@/i18n/provider';

export interface AppModalProps {
  viewId: string | null;
  onClose: () => void;
  title: ReactNode;
  subtitle?: ReactNode;
  children: ReactNode;
  className?: string;
  placement?: 'bottom' | 'center';
  /** Let the modal body own its vertical scrolling. Set false when children provide their own scroll region. */
  bodyScroll?: boolean;
}

/** Dusk-themed wrapper around the vendored beUI MorphingModal with a close button. */
export function AppModal({ viewId, onClose, title, subtitle, children, className, placement = 'center', bodyScroll = true }: AppModalProps) {
  const { t } = useI18n();
  return (
    <MorphingModal
      viewId={viewId}
      onClose={onClose}
      placement={placement}
      padded={false}
      className={cn(
        'flex max-h-[88dvh] max-w-[min(94vw,44rem)] flex-col overflow-hidden border-border bg-card text-card-foreground shadow-2xl',
        className,
      )}
    >
      <div className="flex shrink-0 items-start justify-between gap-4 border-b border-border px-5 py-4">
        <div className="min-w-0">
          <h2 className="n-display text-xl font-semibold leading-tight text-foreground">{title}</h2>
          {subtitle ? <p className="mt-1 text-sm text-muted-foreground">{subtitle}</p> : null}
        </div>
        <IconButton label={t('common.close')} onClick={onClose} size="sm">
          <X className="size-4" aria-hidden="true" />
        </IconButton>
      </div>
      <div
        data-testid={bodyScroll ? 'modal-scroll' : 'modal-body'}
        className={cn(
          'min-h-0 flex-1',
          bodyScroll ? 'n-scroll overflow-y-auto px-5 py-4' : 'flex flex-col overflow-hidden',
        )}
      >
        {children}
      </div>
    </MorphingModal>
  );
}
