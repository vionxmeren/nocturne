import { ChevronLeft, ChevronRight } from '@keyline-icons/react';
import { useMemo, useState } from 'react';
import { useI18n } from '@/i18n/provider';
import { playSound } from '@/lib/sound';
import { cn } from '@/lib/utils';
import { Button } from '@/components/ui/button';
import { showUndoToast } from '../feedback';
import { TEMPLATE_META, projectData, projectThemeConfig, templateById } from '../project';
import { activeProjectOf, useEditorStore } from '../store';
import { TemplateThumb } from './TemplateThumb';
import { FilterChips, PanelSearch } from './leftPanelKit';

const PAGE_SIZE = 4;

const CATEGORY_FILTERS = ['all', 'profile', 'tiles', 'stats', 'repos', 'titles', 'utility'] as const;
type TemplateCategory = (typeof CATEGORY_FILTERS)[number];

const CATEGORY_LABEL_KEYS: Record<TemplateCategory, string> = {
  all: 'templates.categoryAll',
  profile: 'templates.categoryProfile',
  tiles: 'templates.categoryTiles',
  stats: 'templates.categoryStats',
  repos: 'templates.categoryRepos',
  titles: 'templates.categoryTitles',
  utility: 'templates.categoryUtility',
};

export function TemplatesPanel() {
  const { t } = useI18n();
  const project = useEditorStore(activeProjectOf);
  const previewTheme = useEditorStore((state) => state.previewTheme);
  const openTemplateAsNewProject = useEditorStore((state) => state.openTemplateAsNewProject);
  const appendTemplate = useEditorStore((state) => state.appendTemplate);
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState<TemplateCategory>('all');
  const [page, setPage] = useState(1);
  const data = useMemo(() => projectData(project), [project]);
  const theme = projectThemeConfig(project, previewTheme);
  const needle = query.trim().toLowerCase();

  const filtered = useMemo(() => {
    return TEMPLATE_META.filter((meta) => {
      if (category !== 'all' && meta.category !== category) return false;
      if (!needle) return true;
      const entry = templateById(meta.id);
      const haystack = [
        t(meta.labelKey),
        t(meta.categoryKey),
        meta.category,
        meta.id,
        entry?.name ?? '',
      ]
        .join(' ')
        .toLowerCase();
      return haystack.includes(needle);
    });
  }, [category, needle, t]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const visible = filtered.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE);

  const onQueryChange = (next: string) => {
    setQuery(next);
    setPage(1);
  };

  const onCategoryChange = (next: string) => {
    setCategory(next as TemplateCategory);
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

  const chips = CATEGORY_FILTERS.map((id) => ({ id, label: t(CATEGORY_LABEL_KEYS[id]) }));

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className="flex shrink-0 flex-col gap-2 px-3 pb-2 pt-2.5">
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
      </div>
      <div
        data-testid="templates-scroll"
        className="n-scroll min-h-0 flex-1 overflow-y-auto px-3 pb-2"
        aria-describedby="templates-hint"
      >
        {visible.length === 0 ? (
          <div
            role="status"
            data-testid="templates-empty"
            className="flex flex-col items-center gap-2 rounded-lg border border-dashed border-border px-4 py-6 text-center"
          >
            <p className="text-xs text-muted-foreground">{t('left.templatesEmpty')}</p>
            <Button
              size="sm"
              variant="secondary"
              className="h-7 px-2 text-[11px] pointer-coarse:h-11"
              onClick={clearFilters}
            >
              {t('left.clearFilters')}
            </Button>
          </div>
        ) : (
          <div className="flex flex-col gap-2">
            {visible.map((meta) => {
              const entry = templateById(meta.id);
              if (!entry) return null;
              const docs = entry.build();
              const first = docs[0];
              if (!first) return null;
              const count = docs.length;
              const label = t(meta.labelKey);
              return (
                <article
                  key={meta.id}
                  data-testid={`template-item-${meta.id}`}
                  className="rounded-xl border border-border bg-card/50 p-2"
                >
                  <div className="flex h-24 items-center justify-center overflow-hidden rounded-lg border border-border/60 bg-background/80">
                    <TemplateThumb doc={first} data={data} theme={theme} fit="contain" className="border-0 bg-transparent" />
                  </div>
                  <div className="mt-2 min-w-0">
                    <h3 className="truncate text-xs font-semibold text-foreground" title={label}>
                      {label}
                    </h3>
                    <p className="mt-0.5 truncate text-[11px] text-muted-foreground">
                      {t(meta.categoryKey)}
                      {count > 1 ? ` · ${t('templates.count', { count })}` : ''}
                    </p>
                  </div>
                  <div className="mt-2 flex gap-1.5">
                    <Button
                      size="sm"
                      variant="secondary"
                      className="h-8 flex-1 px-2 text-[11px] pointer-coarse:h-11"
                      title={t('left.openTemplate')}
                      onClick={() => onOpen(meta.id, label)}
                    >
                      {t('common.open')}
                    </Button>
                    <Button
                      size="sm"
                      variant="ghost"
                      className="h-8 flex-1 px-2 text-[11px] pointer-coarse:h-11"
                      title={t('left.appendTemplate')}
                      onClick={() => onAppend(meta.id, label)}
                    >
                      {t('common.add')}
                    </Button>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </div>
      <div className="flex shrink-0 items-center justify-between gap-2 border-t border-border px-3 py-2">
        <span className="text-[11px] text-muted-foreground" data-testid="templates-page">
          {t('templates.page', { page: safePage, total: totalPages })}
        </span>
        <div className="flex items-center gap-1">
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
            className={cn(
              'inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg border border-border text-muted-foreground outline-none transition-colors',
              'hover:bg-muted hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-40 pointer-coarse:h-11 pointer-coarse:w-11',
            )}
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
            className={cn(
              'inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg border border-border text-muted-foreground outline-none transition-colors',
              'hover:bg-muted hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-40 pointer-coarse:h-11 pointer-coarse:w-11',
            )}
          >
            <ChevronRight className="size-4" aria-hidden="true" />
          </button>
        </div>
      </div>
    </div>
  );
}
