import { Moon, Sun } from '@keyline-icons/react';
import { useI18n } from '@/i18n/provider';
import { playSound } from '@/lib/sound';
import { cn } from '@/lib/utils';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { useEditorStore } from '../../store';

/** Compact Dusk/Paper preview switch. Labels show on wide desktop, icons only when tighter. */
export function ThemePill({ compact, labels }: { compact: boolean; labels: boolean }) {
  const { t } = useI18n();
  const previewTheme = useEditorStore((state) => state.previewTheme);
  const setPreviewTheme = useEditorStore((state) => state.setPreviewTheme);
  const triggerClass = compact
    ? 'h-8 gap-1.5 rounded-full px-2.5 text-xs'
    : 'h-11 min-w-11 gap-1.5 rounded-full px-3 text-[13px]';
  const iconClass = compact ? 'size-4' : 'size-[18px]';

  return (
    <div className="shrink-0" data-testid="theme-pill">
      <Tabs
        value={previewTheme}
        onValueChange={(value) => {
          if (value === 'dusk' || value === 'paper') {
            setPreviewTheme(value);
            playSound('toggleOn');
          }
        }}
        variant="segment"
        className="shrink-0"
      >
        <TabsList
          className={cn(
            'rounded-full bg-background/55 ring-1 ring-inset ring-border shadow-[inset_0_2px_5px_rgba(0,0,0,0.22),inset_0_1px_0_rgba(221,221,245,0.04)]',
            compact ? 'h-8 p-0' : 'h-12 p-0.5',
          )}
        >
          <TabsTrigger
            value="dusk"
            icon={<Moon className={iconClass} aria-hidden="true" />}
            aria-label={labels ? undefined : t('topbar.themeDusk')}
            className={triggerClass}
            indicatorClassName="bg-primary/25 ring-1 ring-inset ring-primary/50 shadow-[inset_0_1px_0_rgba(221,221,245,0.14),0_2px_8px_-4px_rgba(0,0,0,0.6)]"
            labelClassName="text-foreground"
          >
            {labels ? t('topbar.themeDusk') : null}
          </TabsTrigger>
          <TabsTrigger
            value="paper"
            icon={<Sun className={iconClass} aria-hidden="true" />}
            aria-label={labels ? undefined : t('topbar.themePaper')}
            className={triggerClass}
            indicatorClassName="bg-primary/25 ring-1 ring-inset ring-primary/50 shadow-[inset_0_1px_0_rgba(221,221,245,0.14),0_2px_8px_-4px_rgba(0,0,0,0.6)]"
            labelClassName="text-foreground"
          >
            {labels ? t('topbar.themePaper') : null}
          </TabsTrigger>
        </TabsList>
      </Tabs>
    </div>
  );
}
