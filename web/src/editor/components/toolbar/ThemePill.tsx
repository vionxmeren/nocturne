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
            'rounded-full bg-background/60 ring-1 ring-inset ring-border',
            compact ? 'h-8 p-0' : 'h-12 p-0.5',
          )}
        >
          <TabsTrigger
            value="dusk"
            icon={<Moon className="size-[18px]" aria-hidden="true" />}
            aria-label={labels ? undefined : t('topbar.themeDusk')}
            className={triggerClass}
            indicatorClassName="bg-primary/20 ring-1 ring-inset ring-primary/45"
            labelClassName="text-foreground"
          >
            {labels ? t('topbar.themeDusk') : null}
          </TabsTrigger>
          <TabsTrigger
            value="paper"
            icon={<Sun className="size-[18px]" aria-hidden="true" />}
            aria-label={labels ? undefined : t('topbar.themePaper')}
            className={triggerClass}
            indicatorClassName="bg-primary/20 ring-1 ring-inset ring-primary/45"
            labelClassName="text-foreground"
          >
            {labels ? t('topbar.themePaper') : null}
          </TabsTrigger>
        </TabsList>
      </Tabs>
    </div>
  );
}
