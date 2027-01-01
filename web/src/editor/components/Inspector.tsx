import { Activity, EyeOff, Layers, Link2, Lock } from '@keyline-icons/react';
import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { useI18n } from '@/i18n/provider';
import { cn } from '@/lib/utils';
import { selectionBounds } from '../geometry';
import { activeCardOf, activeProjectOf, useEditorStore } from '../store';
import { CardSettingsPanel } from '../inspector/card';
import { LayerContextHeader, SingleLayerInspector } from '../inspector/layer';
import { MultiSelectionHeader, MultiSelectionPanel } from '../inspector/multi';

export function Inspector({ embedded = false }: { embedded?: boolean }) {
  const { t } = useI18n();
  const project = useEditorStore(activeProjectOf);
  const card = useEditorStore(activeCardOf);
  const selectedIds = useEditorStore((state) => state.selectedLayerIds);
  const visibleSelected = useMemo(
    () => card.layers.filter((layer) => selectedIds.includes(layer.id)),
    [card.layers, selectedIds],
  );
  const single = visibleSelected.length === 1 ? visibleSelected[0]! : null;
  const multi = visibleSelected.length > 1;
  const singleIndex = single ? card.layers.findIndex((layer) => layer.id === single.id) + 1 : 0;
  const contextLabel = single
    ? t(`blocks.${single.type}`)
    : multi
      ? t('layers.selected', { count: visibleSelected.length })
      : t('inspector.cardContext');

  const footerText = single
    ? t('inspector.footerLayer', {
        type: t(`blocks.${single.type}`),
        index: singleIndex,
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

  const countLabel = single
    ? `${singleIndex} / ${card.layers.length}`
    : multi
      ? `${visibleSelected.length} / ${card.layers.length}`
      : String(card.layers.length);
  const countTitle = single
    ? t('inspector.layerPosition', { index: singleIndex, count: card.layers.length })
    : multi
      ? t('layers.selected', { count: visibleSelected.length })
      : footerText;

  // State chips in the pinned footer: icon-only so the footer summary keeps its exact text.
  const layerState = project.layerState[card.name] ?? {};
  const hiddenCount = visibleSelected.filter((layer) => layerState[layer.id]?.hidden === true).length;
  const lockedCount = visibleSelected.filter((layer) => layerState[layer.id]?.locked === true).length;
  const boundCount = visibleSelected.reduce((sum, layer) => sum + Object.keys(layer.bind ?? {}).length, 0);
  const trackCount = visibleSelected.reduce((sum, layer) => sum + (layer.motion?.tracks?.length ?? 0), 0);
  const footerChips: Array<{ key: string; label: string; icon: ReactNode }> = [];
  if (hiddenCount > 0) {
    footerChips.push({ key: 'hidden', label: t('inspector.stateHidden'), icon: <EyeOff className="size-3" aria-hidden="true" /> });
  }
  if (lockedCount > 0) {
    footerChips.push({ key: 'locked', label: t('inspector.stateLocked'), icon: <Lock className="size-3" aria-hidden="true" /> });
  }
  if (boundCount > 0) {
    footerChips.push({
      key: 'bound',
      label: t('inspector.boundCount', { count: boundCount }),
      icon: <Link2 className="size-3" aria-hidden="true" />,
    });
  }
  if (trackCount > 0) {
    footerChips.push({
      key: 'tracks',
      label: t('inspector.tracksCount', { count: trackCount }),
      icon: <Activity className="size-3" aria-hidden="true" />,
    });
  }

  // Scroll affordance: fade the top and bottom edges only while more content exists.
  const scrollRef = useRef<HTMLDivElement>(null);
  const contentRef = useRef<HTMLDivElement>(null);
  const [fade, setFade] = useState({ top: false, bottom: false });
  const updateScroll = useCallback(() => {
    const el = scrollRef.current;
    if (!el) return;
    const top = el.scrollTop > 2;
    const bottom = el.scrollTop + el.clientHeight < el.scrollHeight - 2;
    setFade((previous) => (previous.top === top && previous.bottom === bottom ? previous : { top, bottom }));
  }, []);
  useEffect(() => {
    updateScroll();
    const el = scrollRef.current;
    const content = contentRef.current;
    if (!el) return;
    el.addEventListener('scroll', updateScroll, { passive: true });
    window.addEventListener('resize', updateScroll);
    const observer = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(updateScroll) : null;
    if (observer) {
      observer.observe(el);
      if (content) observer.observe(content);
    }
    return () => {
      el.removeEventListener('scroll', updateScroll);
      window.removeEventListener('resize', updateScroll);
      observer?.disconnect();
    };
  }, [updateScroll, card.name, single?.id, multi]);

  return (
    <aside
      className="flex h-full min-h-0 w-full flex-col border-l border-border bg-background"
      data-testid="inspector"
      aria-label={t('inspector.title')}
    >
      {embedded ? null : (
        <div className="flex h-11 shrink-0 items-center justify-between gap-2 border-b border-border px-4">
          <h2 className="flex min-w-0 items-center gap-2 text-[13px] font-semibold leading-5 text-foreground">
            <span className="h-3.5 w-1 shrink-0 rounded-full bg-primary" aria-hidden="true" />
            <span className="truncate">{t('inspector.title')}</span>
          </h2>
          <span
            data-testid="inspector-count"
            title={countTitle}
            className="n-mono inline-flex h-6 shrink-0 items-center gap-1.5 rounded-lg border border-border/70 bg-card/50 px-2 text-[10px] font-medium leading-none text-muted-foreground"
          >
            <Layers className="size-3 text-primary/80" aria-hidden="true" />
            {countLabel}
          </span>
        </div>
      )}
      <nav aria-label={t('beui.breadcrumb.label')} className="shrink-0 border-b border-border bg-card/20 px-4 py-2">
        <ol className="flex min-w-0 items-center gap-1.5 text-[11px] leading-4 text-muted-foreground">
          <li className="shrink-0">{t('topbar.project')}</li>
          <li aria-hidden="true" className="shrink-0 text-muted-foreground/45">
            /
          </li>
          <li className="min-w-0 truncate" title={card.name}>
            {card.name}
          </li>
          <li aria-hidden="true" className="shrink-0 text-muted-foreground/45">
            /
          </li>
          <li className="min-w-0 max-w-[58%]" aria-current="page">
            <span
              className="inline-flex h-5 max-w-full items-center rounded-full border border-primary/35 bg-primary/15 px-2 text-[10px] font-medium leading-none text-foreground"
              title={contextLabel}
            >
              <span className="truncate">{contextLabel}</span>
            </span>
          </li>
        </ol>
      </nav>
      {single ? <LayerContextHeader layer={single} /> : null}
      {multi ? <MultiSelectionHeader count={visibleSelected.length} layers={visibleSelected} /> : null}
      <div className="relative flex min-h-0 flex-1 flex-col">
        <div ref={scrollRef} className="n-scroll min-h-0 flex-1 overflow-y-auto">
          <div ref={contentRef} className="flex min-w-0 flex-col">
            {single ? (
              <SingleLayerInspector key={`${card.name}:${single.id}`} layer={single} />
            ) : multi ? (
              <MultiSelectionPanel layers={visibleSelected} />
            ) : (
              <CardSettingsPanel />
            )}
          </div>
        </div>
        <div
          aria-hidden="true"
          data-visible={fade.top ? 'true' : 'false'}
          className={cn(
            'pointer-events-none absolute inset-x-0 top-0 h-5 bg-[linear-gradient(to_bottom,var(--background),transparent)] transition-opacity duration-150',
            fade.top ? 'opacity-100' : 'opacity-0',
          )}
        />
        <div
          aria-hidden="true"
          data-visible={fade.bottom ? 'true' : 'false'}
          className={cn(
            'pointer-events-none absolute inset-x-0 bottom-0 h-5 bg-[linear-gradient(to_top,var(--background),transparent)] transition-opacity duration-150',
            fade.bottom ? 'opacity-100' : 'opacity-0',
          )}
        />
      </div>
      <footer
        className="flex min-h-9 shrink-0 items-center justify-between gap-2 border-t border-border bg-card/30 px-4 py-1.5 text-[11px] leading-4 text-muted-foreground"
        data-testid="inspector-footer"
      >
        <span className="flex min-w-0 items-center gap-2">
          <span className="size-1.5 shrink-0 rounded-full bg-primary/80" aria-hidden="true" />
          <span className="min-w-0 truncate" title={footerText}>
            {footerText}
          </span>
        </span>
        {footerChips.length > 0 ? (
          <span className="flex shrink-0 items-center gap-1" data-testid="inspector-footer-chips">
            {footerChips.map((chip) => (
              <span
                key={chip.key}
                role="img"
                aria-label={chip.label}
                title={chip.label}
                className="grid size-5 place-items-center rounded-md border border-border/70 bg-card/60 text-muted-foreground"
              >
                {chip.icon}
              </span>
            ))}
          </span>
        ) : null}
      </footer>
    </aside>
  );
}
