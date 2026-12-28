import { useMemo } from 'react';
import { useI18n } from '@/i18n/provider';
import { selectionBounds } from '../geometry';
import { activeCardOf, useEditorStore } from '../store';
import { CardSettingsPanel } from '../inspector/card';
import { LayerContextHeader, SingleLayerInspector } from '../inspector/layer';
import { MultiSelectionHeader, MultiSelectionPanel } from '../inspector/multi';

export function Inspector({ embedded = false }: { embedded?: boolean }) {
  const { t } = useI18n();
  const card = useEditorStore(activeCardOf);
  const selectedIds = useEditorStore((state) => state.selectedLayerIds);
  const visibleSelected = useMemo(
    () => card.layers.filter((layer) => selectedIds.includes(layer.id)),
    [card.layers, selectedIds],
  );
  const single = visibleSelected.length === 1 ? visibleSelected[0]! : null;
  const multi = visibleSelected.length > 1;
  const contextLabel = single
    ? t(`blocks.${single.type}`)
    : multi
      ? t('layers.selected', { count: visibleSelected.length })
      : t('inspector.cardContext');

  const footerText = single
    ? t('inspector.footerLayer', {
        type: t(`blocks.${single.type}`),
        index: card.layers.findIndex((layer) => layer.id === single.id) + 1,
        count: card.layers.length,
        width: Math.round(single.w),
        height: Math.round(single.h),
      })
    : multi
      ? (() => {
          const bounds = selectionBounds(visibleSelected);
          return t('inspector.footerMulti', {
            count: visibleSelected.length,
            width: Math.round(bounds.w),
            height: Math.round(bounds.h),
          });
        })()
      : t('inspector.footerCard', {
          count: card.layers.length,
          width: Math.round(card.canvas.width),
          height: Math.round(card.canvas.height),
        });

  return (
    <aside
      className="flex h-full min-h-0 w-full flex-col border-l border-border bg-background"
      data-testid="inspector"
      aria-label={t('inspector.title')}
    >
      {embedded ? null : (
        <div className="flex h-9 shrink-0 items-center justify-between gap-2 border-b border-border px-4">
          <h2 className="text-[13px] font-semibold leading-5 text-foreground">{t('inspector.title')}</h2>
        </div>
      )}
      <nav aria-label={t('beui.breadcrumb.label')} className="shrink-0 border-b border-border px-4 py-1.5">
        <ol className="flex min-w-0 items-center gap-1 text-[11px] leading-4 text-muted-foreground">
          <li className="shrink-0">{t('topbar.project')}</li>
          <li aria-hidden="true" className="shrink-0 text-muted-foreground/60">
            /
          </li>
          <li className="min-w-0 truncate" title={card.name}>
            {card.name}
          </li>
          <li aria-hidden="true" className="shrink-0 text-muted-foreground/60">
            /
          </li>
          <li className="min-w-0 truncate font-medium text-foreground" aria-current="page" title={contextLabel}>
            {contextLabel}
          </li>
        </ol>
      </nav>
      {single ? <LayerContextHeader layer={single} /> : null}
      {multi ? <MultiSelectionHeader count={visibleSelected.length} /> : null}
      <div className="n-scroll min-h-0 flex-1 overflow-y-auto">
        {single ? (
          <SingleLayerInspector key={`${card.name}:${single.id}`} layer={single} />
        ) : multi ? (
          <MultiSelectionPanel layers={visibleSelected} />
        ) : (
          <CardSettingsPanel />
        )}
      </div>
      <footer
        className="flex min-h-8 shrink-0 items-center border-t border-border px-4 py-1.5 text-[11px] leading-4 text-muted-foreground"
        data-testid="inspector-footer"
      >
        <span className="min-w-0 truncate" title={footerText}>
          {footerText}
        </span>
      </footer>
    </aside>
  );
}
