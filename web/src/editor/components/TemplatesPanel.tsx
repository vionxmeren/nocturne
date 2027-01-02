import { ArrowUpRight, ChevronLeft, ChevronRight, Layers, Plus, Ruler, SearchX } from '@keyline-icons/react';
import { motion, useReducedMotion } from 'motion/react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { useI18n } from '@/i18n/provider';
import { playSound } from '@/lib/sound';
import { cn } from '@/lib/utils';
import { Button } from '@/components/ui/button';
import { showUndoToast } from '../feedback';
import { TEMPLATE_META, projectData, projectThemeConfig } from '../project';
import { activeProjectOf, useEditorStore } from '../store';
import { TemplateThumb } from './TemplateThumb';
import { FilterChips, PanelSearch } from './leftPanelKit';
import {
  TEMPLATE_CATEGORY_FILTERS,
  TEMPLATE_CATEGORY_LABEL_KEYS,
  templateCategoryCount,
  templateMatchesQuery,
  templateSummary,
  type TemplateCategoryFilter,
} from './templateMeta';

const PAGE_SIZE = 4;

const PAGER_BUTTON_CLASS = cn(
  'inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg border border-border bg-background/40 text-muted-foreground outline-none transition-colors',
  'hover:border-primary/40 hover:bg-muted hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring',
  'disabled:cursor-not-allowed disabled:border-border/60 disabled:bg-transparent disabled:opacity-40 disabled:hover:border-border/60 disabled:hover:bg-transparent disabled:hover:text-muted-foreground',
  'pointer-coarse:h-11 pointer-coarse:w-11',
);

const META_CHIP_CLASS =
  'inline-flex h-5 items-center gap-1 rounded-md border border-border/70 bg-background/40 px-1.5 text-[10px] font-medium text-muted-foreground';

export function TemplatesPanel() {
  const { t } = useI18n();
  const project = useEditorStore(activeProjectOf);
  const previewTheme = useEditorStore((state) => state.previewTheme);
  const openTemplateAsNewProject = useEditorStore((state) => state.openTemplateAsNewProject);
  const appendTemplate = useEditorStore((state) => state.appendTemplate);
  const reduceMotion = useReducedMotion();
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState<TemplateCategoryFilter>('all');
  const [page, setPage] = useState(1);
  const scrollRef = useRef<HTMLDivElement>(null);
  const data = useMemo(() => projectData(project), [project]);
  const theme = useMemo(() => projectThemeConfig(project, previewTheme), [project, previewTheme]);
  const needle = query.trim().toLowerCase();

  const filtered = useMemo(() => {
    return TEMPLATE_META.filter(
      (meta) => (category === 'all' || meta.category === category) && templateMatchesQuery(meta, needle, t),
    );
  }, [category, needle, t]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const pageStart = (safePage - 1) * PAGE_SIZE;
  const visible = filtered.slice(pageStart, pageStart + PAGE_SIZE);
  const rangeLabel =
    visible.length === 0
      ? t('templates.rangeEmpty', { total: filtered.length })
      : t('templates.range', {
          from: pageStart + 1,
          to: pageStart + visible.length,
          total: filtered.length,
        });

  useEffect(() => {
    if (scrollRef.current) scrollRef.current.scrollTop = 0;
  }, [safePage, category, needle]);

  const onQueryChange = (next: string) => {
    setQuery(next);
    setPage(1);
  };

  const onCategoryChange = (next: string) => {
    setCategory(next as TemplateCategoryFilter);
    setPage(1);
    playSound('select');
  };

  const clearFilters = () => {
    setQuery('');
    setCategory('all');
    setPage(1);
  };

  const onOpen = (templateId: string, label: string) => {
    const opened = openTemplateAsNewProject(templateId, label);
    if (opened) {
      playSound('success');
      showUndoToast(t('toast.templateOpened', { name: label }));
    }
  };

  const onAppend = (templateId: string, label: string) => {
    const added = appendTemplate(templateId);
    if (added > 0) {
      playSound('drop');
      showUndoToast(t('toast.templateAppended', { name: label }));
    }
  };

  const chips = TEMPLATE_CATEGORY_FILTERS.map((id) => ({
    id,
    label: t(TEMPLATE_CATEGORY_LABEL_KEYS[id]),
    count: templateCategoryCount(id),
  }));

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className="flex shrink-0 flex-col gap-2 border-b border-border/60 px-3 pb-2.5 pt-2.5">
        <PanelSearch
          value={query}
          onChange={onQueryChange}
          placeholder={t('left.searchTemplates')}
          label={t('left.searchTemplates')}
          clearLabel={t('left.clearSearch')}
          testId="templates-search"
        />
        <FilterChips
          options={chips}
          value={category}
          onChange={onCategoryChange}
          label={t('left.templateCategories')}
          testIdPrefix="template-category"
        />
        <p id="templates-hint" className="sr-only">
          {t('left.templatesHint')}
        </p>
        <p
          role="status"
          data-testid="templates-summary"
          className="hidden items-center justify-between gap-2 px-0.5 pt-0.5 text-[10px] font-semibold uppercase tracking-[0.09em] text-muted-foreground sm:flex"
        >
          <span className="flex min-w-0 items-center gap-1.5">
            <span className="size-1 shrink-0 rounded-full bg-primary/80" aria-hidden="true" />
            <span className="truncate">{t(TEMPLATE_CATEGORY_LABEL_KEYS[category])}</span>
          </span>
          <span className="n-mono shrink-0 rounded-full border border-border/70 bg-card/60 px-1.5 text-[10px] font-medium leading-4 normal-case tracking-normal text-muted-foreground">
            {t(filtered.length === 1 ? 'left.templatesCountOne' : 'left.templatesCount', {
              count: filtered.length,
            })}
          </span>
        </p>
      </div>
      <div
        ref={scrollRef}
        data-testid="templates-scroll"
        className="n-scroll min-h-0 flex-1 overflow-y-auto px-3 pb-3 pt-2.5"
        aria-describedby="templates-hint"
      >
        {visible.length === 0 ? (
          <div
            role="status"
            data-testid="templates-empty"
            className="flex flex-col items-center gap-2.5 rounded-xl border border-dashed border-border bg-card/30 px-4 py-7 text-center"
          >
            <span
              className="grid size-9 place-items-center rounded-xl border border-primary/25 bg-primary/10 text-[color:var(--nocturne-lilac)]"
              aria-hidden="true"
            >
              <SearchX className="size-4" />
            </span>
            <p className="max-w-[15rem] text-xs leading-relaxed text-muted-foreground">
              {t('left.templatesEmpty')}
            </p>
            <p className="max-w-[15rem] text-[11px] leading-relaxed text-muted-foreground">
              {t('left.templatesEmptyHint')}
            </p>
            <Button
              size="sm"
              variant="secondary"
              className="h-7 rounded-lg px-2.5 text-[11px] pointer-coarse:h-11"
              onClick={clearFilters}
            >
              {t('left.clearFilters')}
            </Button>
          </div>
        ) : (
          <motion.div
            key={`${category}:${safePage}`}
            data-testid="templates-grid"
            initial={{ opacity: 0, y: reduceMotion ? 0 : 6 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: reduceMotion ? 0 : 0.16, ease: [0.22, 1, 0.36, 1] }}
            className="flex flex-col gap-2.5"
          >
            {visible.map((meta) => {
              const summary = templateSummary(meta);
              if (!summary) return null;
              const { first, cardCount, layerCount, width, height } = summary;
              const label = t(meta.labelKey);
              return (
                <article
                  key={meta.id}
                  data-testid={`template-item-${meta.id}`}
                  className={cn(
                    'group relative flex flex-col rounded-2xl border border-border bg-card/70 p-2.5 shadow-[inset_0_1px_0_rgba(221,221,245,0.04)] outline-none transition-[border-color,background-color] duration-200',
                    'hover:border-primary/35 hover:bg-card focus-within:border-primary/40 focus-within:bg-card',
                  )}
                >
                  <TemplateThumb doc={first} data={data} theme={theme} fit="contain" />
                  <div className="mt-2.5 flex min-w-0 flex-1 flex-col px-0.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="inline-flex min-w-0 items-center gap-1.5 text-[10px] font-semibold uppercase tracking-[0.09em] text-muted-foreground">
                        <span className="size-1.5 shrink-0 rounded-full bg-primary/80" aria-hidden="true" />
                        <span className="truncate">{t(meta.categoryKey)}</span>
                      </span>
                      <span
                        data-template-meta="cards"
                        className="n-mono shrink-0 rounded-full border border-border/70 bg-background/40 px-1.5 text-[10px] font-medium leading-4 text-muted-foreground"
                      >
                        {cardCount === 1 ? t('templates.countOne') : t('templates.count', { count: cardCount })}
                      </span>
                    </div>
                    <h3 className="mt-1.5 truncate text-[13px] font-semibold leading-5 text-foreground" title={label}>
                      {label}
                    </h3>
                    <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
                      <span data-template-meta="layers" className={META_CHIP_CLASS}>
                        <Layers className="size-3" aria-hidden="true" />
                        {t(layerCount === 1 ? 'left.cardMetaLayersOne' : 'left.cardMetaLayers', { count: layerCount })}
                      </span>
                      <span data-template-meta="size" className={cn(META_CHIP_CLASS, 'n-mono')}>
                        <Ruler className="size-3" aria-hidden="true" />
                        {width} × {height}
                      </span>
                    </div>
                    <div className="mt-2.5 flex gap-1.5 border-t border-border/60 pt-2.5">
                      <Button
                        size="sm"
                        variant="secondary"
                        className="h-8 min-w-0 flex-1 rounded-xl border-border/80 bg-background/40 px-2 text-[11px] hover:border-primary/40 hover:bg-muted/70 pointer-coarse:h-11"
                        title={t('left.openTemplate')}
                        onClick={() => onOpen(meta.id, label)}
                      >
                        <ArrowUpRight className="size-3.5 shrink-0" aria-hidden="true" />
                        {t('common.open')}
                      </Button>
                      <Button
                        size="sm"
                        variant="ghost"
                        className="h-8 min-w-0 flex-1 rounded-xl border border-transparent px-2 text-[11px] text-muted-foreground hover:border-border/70 hover:bg-muted/60 hover:text-foreground pointer-coarse:h-11"
                        title={t('left.appendTemplate')}
                        onClick={() => onAppend(meta.id, label)}
                      >
                        <Plus className="size-3.5 shrink-0" aria-hidden="true" />
                        {t('common.add')}
                      </Button>
                    </div>
                  </div>
                </article>
              );
            })}
          </motion.div>
        )}
      </div>
      <div className="flex shrink-0 items-center justify-between gap-2 border-t border-border bg-card/50 px-3 py-2">
        <div className="flex min-w-0 flex-col gap-1">
          <span
            data-testid="templates-page"
            className="inline-flex items-center gap-1.5 text-[11px] font-medium text-foreground/90"
          >
            <span className="size-1.5 shrink-0 rounded-full bg-primary/80" aria-hidden="true" />
            {t('templates.page', { page: safePage, total: totalPages })}
          </span>
          <span className="flex items-center gap-1.5">
            <span className="flex items-center gap-1" aria-hidden="true" data-testid="templates-dots">
              {Array.from({ length: totalPages }, (_, index) => (
                <span
                  key={index}
                  className={cn(
                    'h-1 rounded-full transition-[width,background-color] duration-200 motion-reduce:transition-none',
                    index + 1 === safePage ? 'w-4 bg-primary' : 'w-1.5 bg-border',
                  )}
                />
              ))}
            </span>
            <span data-testid="templates-range" className="n-mono text-[10px] text-muted-foreground">
              {rangeLabel}
            </span>
          </span>
        </div>
        <div className="flex shrink-0 items-center gap-1">
          <button
            type="button"
            data-testid="templates-prev"
            aria-label={t('templates.previousPage')}
            title={t('templates.previousPage')}
            disabled={safePage <= 1}
            onClick={() => {
              setPage(Math.max(1, safePage - 1));
              playSound('select');
            }}
            className={PAGER_BUTTON_CLASS}
          >
            <ChevronLeft className="size-4" aria-hidden="true" />
          </button>
          <button
            type="button"
            data-testid="templates-next"
            aria-label={t('templates.nextPage')}
            title={t('templates.nextPage')}
            disabled={safePage >= totalPages}
            onClick={() => {
              setPage(Math.min(totalPages, safePage + 1));
              playSound('select');
            }}
            className={PAGER_BUTTON_CLASS}
          >
            <ChevronRight className="size-4" aria-hidden="true" />
          </button>
        </div>
      </div>
    </div>
  );
}
