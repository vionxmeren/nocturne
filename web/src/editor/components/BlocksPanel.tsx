import {
  Activity,
  BarChart2,
  BookMarked,
  FileText,
  FolderOpen,
  Frame,
  Gauge,
  Grid3x3,
  GripVertical,
  Heading,
  Image as ImageIcon,
  Language,
  LayoutDashboard,
  Minus,
  PanelTop,
  Plus,
  Quote,
  SearchX,
  Shapes,
  Star,
  Tag,
  TrendingUp,
  User,
  Waves,
} from '@keyline-icons/react';
import { useMemo, useState } from 'react';
import type { Layer } from '@nocturne/core';
import type { IconComponent } from '@/lib/icons';
import { useI18n } from '@/i18n/provider';
import { playSound } from '@/lib/sound';
import { cn } from '@/lib/utils';
import { Button } from '@/components/ui/button';
import { showUndoToast } from '../feedback';
import { LAYER_TYPES } from '../layerDefaults';
import { useEditorStore } from '../store';
import { FilterChips, PanelSearch } from './leftPanelKit';

/** One distinct, sensible Keyline icon for every layer type. */
export const BLOCK_ICONS: Record<Layer['type'], IconComponent> = {
  identity: User,
  text: FileText,
  avatar: ImageIcon,
  stat: Activity,
  tile: Frame,
  panel: PanelTop,
  'bar-chart': BarChart2,
  heatmap: Grid3x3,
  'repo-card': BookMarked,
  'language-bar': Language,
  'stats-panel': LayoutDashboard,
  'section-title': Heading,
  badge: Tag,
  group: FolderOpen,
  shape: Shapes,
  icon: Star,
  quote: Quote,
  sparkline: TrendingUp,
  progress: Gauge,
  divider: Minus,
  lines: Waves,
};

export type BlockCategory = 'content' | 'data' | 'visuals' | 'layout';

export const BLOCK_CATEGORY_ORDER: BlockCategory[] = ['content', 'data', 'visuals', 'layout'];

/** Category mapping for all 21 layer types. */
export const BLOCK_CATEGORIES: Record<BlockCategory, Layer['type'][]> = {
  content: ['text', 'identity', 'section-title', 'quote', 'badge'],
  data: ['stat', 'bar-chart', 'heatmap', 'repo-card', 'language-bar', 'stats-panel', 'sparkline', 'progress'],
  visuals: ['avatar', 'icon', 'shape', 'tile'],
  layout: ['panel', 'group', 'divider', 'lines'],
};

/** English labels and synonyms used by the search field in every locale. */
export const BLOCK_SEARCH_TERMS: Record<Layer['type'], string[]> = {
  identity: ['identity', 'profile', 'name', 'bio', 'intro', 'header'],
  text: ['text', 'heading', 'copy', 'paragraph', 'label'],
  avatar: ['avatar', 'photo', 'portrait', 'image', 'ascii'],
  stat: ['stat', 'metric', 'number', 'counter', 'kpi'],
  tile: ['tile', 'feature', 'stat tile', 'card'],
  panel: ['panel', 'box', 'surface', 'container'],
  'bar-chart': ['bar chart', 'bar', 'chart', 'activity', 'graph', 'monthly'],
  heatmap: ['heatmap', 'contributions', 'calendar', 'grid', 'activity'],
  'repo-card': ['repository card', 'repository', 'repo', 'project', 'stars'],
  'language-bar': ['language bar', 'language', 'languages', 'skills', 'stack'],
  'stats-panel': ['stats panel', 'stats', 'statistics', 'summary', 'overview'],
  'section-title': ['section title', 'title', 'heading', 'section', 'chapter'],
  badge: ['badge', 'pill', 'chip', 'status', 'tag'],
  group: ['group', 'container', 'folder', 'nest'],
  shape: ['shape', 'rectangle', 'ellipse', 'circle', 'line', 'arrow', 'box'],
  icon: ['icon', 'symbol', 'glyph', 'star'],
  quote: ['quote', 'citation', 'testimonial', 'pull quote'],
  sparkline: ['sparkline', 'trend', 'series', 'graph', 'curve'],
  progress: ['progress', 'bar', 'percent', 'goal', 'tracker'],
  divider: ['divider', 'rule', 'separator', 'line', 'hr'],
  lines: ['texture lines', 'texture', 'lines', 'pattern', 'background', 'stripes'],
};

type CategoryFilter = 'all' | BlockCategory;

const CATEGORY_HEADING_CLASS =
  'flex items-center gap-1.5 px-2.5 pb-1.5 pt-3 text-[10px] font-semibold uppercase tracking-[0.09em] text-muted-foreground';

const ICON_CHIP_CLASS =
  'grid size-8 shrink-0 place-items-center rounded-[10px] border border-primary/25 bg-primary/12 text-[color:var(--nocturne-lilac)] shadow-[inset_0_1px_0_rgba(221,221,245,0.10)] transition-colors group-hover:border-primary/45 group-hover:bg-primary/20 group-hover:text-foreground group-focus-visible:border-primary/50 group-focus-visible:bg-primary/20 group-focus-visible:text-foreground';

export function BlocksPanel() {
  const { t } = useI18n();
  const addLayer = useEditorStore((state) => state.addLayer);
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState<CategoryFilter>('all');
  const needle = query.trim().toLowerCase();

  const matches = useMemo(() => {
    const haystack = new Map<Layer['type'], string>(
      LAYER_TYPES.map((type) => [
        type,
        [
          t(`blocks.${type}`),
          t(`blocks.descriptions.${type}`),
          type,
          ...BLOCK_SEARCH_TERMS[type],
        ]
          .join(' ')
          .toLowerCase(),
      ]),
    );
    return (type: Layer['type']) =>
      (category === 'all' || BLOCK_CATEGORIES[category].includes(type)) &&
      (needle === '' || haystack.get(type)!.includes(needle));
  }, [category, needle, t]);

  const grouped = needle === '' && category === 'all';
  const visibleByCategory = BLOCK_CATEGORY_ORDER.map((id) => ({
    id,
    types: BLOCK_CATEGORIES[id].filter(matches),
  }));
  const visibleTypes = visibleByCategory.flatMap((group) => group.types);
  const isEmpty = visibleTypes.length === 0;

  const onAdd = (type: Layer['type']) => {
    addLayer(type);
    playSound('drop');
    showUndoToast(t('toast.addedBlock', { type: t(`blocks.${type}`) }));
  };

  const clearSearch = () => setQuery('');

  const renderRow = (type: Layer['type']) => {
    const Icon = BLOCK_ICONS[type];
    const label = t(`blocks.${type}`);
    const description = t(`blocks.descriptions.${type}`);
    return (
      <li key={type} className="list-none">
        <button
          type="button"
          data-testid={`block-item-${type}`}
          draggable
          title={`${label}: ${description}`}
          onDragStart={(event) => {
            event.dataTransfer.setData('application/x-nocturne-block', type);
            event.dataTransfer.setData('text/plain', type);
            event.dataTransfer.effectAllowed = 'copy';
            playSound('dragStart');
          }}
          onClick={() => onAdd(type)}
          className={cn(
            'group relative flex min-h-10 w-full cursor-grab items-center gap-1.5 rounded-xl border border-transparent px-2 py-0.5 text-left outline-none transition-colors',
            'hover:border-primary/25 hover:bg-card/80 focus-visible:border-primary/50 focus-visible:bg-card/80 focus-visible:ring-2 focus-visible:ring-ring/70 active:cursor-grabbing',
            'pointer-coarse:min-h-[45px] pointer-coarse:gap-2 pointer-coarse:px-2.5',
          )}
        >
          <GripVertical
            className="size-3.5 shrink-0 text-muted-foreground/35 transition-colors group-hover:text-muted-foreground/80 group-focus-visible:text-muted-foreground/80"
            aria-hidden="true"
          />
          <span className={ICON_CHIP_CLASS} data-block-icon={type}>
            <Icon className="size-4" aria-hidden="true" />
          </span>
          <span className="flex min-w-0 flex-1 flex-col">
            <span className="truncate text-xs font-medium leading-4 text-foreground">{label}</span>
            <span data-block-desc={type} className="truncate text-[11px] leading-[14px] text-muted-foreground">
              {description}
            </span>
          </span>
          <span
            aria-hidden="true"
            className={cn(
              'grid size-6 shrink-0 place-items-center rounded-lg border border-border/70 bg-card/60 text-muted-foreground transition-colors',
              'group-hover:border-primary/50 group-hover:bg-primary/20 group-hover:text-foreground',
              'group-focus-visible:border-primary/50 group-focus-visible:bg-primary/20 group-focus-visible:text-foreground',
              'pointer-coarse:size-8',
            )}
          >
            <Plus className="size-3.5" />
          </span>
        </button>
      </li>
    );
  };

  const chips = [
    { id: 'all', label: t('blocks.categories.all') },
    ...BLOCK_CATEGORY_ORDER.map((id) => ({ id, label: t(`blocks.categories.${id}`) })),
  ];
  const activeCategoryLabel =
    category === 'all' ? t('blocks.categories.all') : t(`blocks.categories.${category}`);

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className="flex shrink-0 flex-col gap-2 border-b border-border/60 px-3 pb-2.5 pt-2.5">
        <PanelSearch
          value={query}
          onChange={setQuery}
          placeholder={t('left.searchBlocks')}
          label={t('left.searchBlocks')}
          clearLabel={t('left.clearSearch')}
          testId="blocks-search"
        />
        <FilterChips
          options={chips}
          value={category}
          onChange={(next) => setCategory(next as CategoryFilter)}
          label={t('left.blockCategories')}
          testIdPrefix="block-category"
        />
        <p id="blocks-hint" className="sr-only">
          {t('left.blocksHint')}
        </p>
      </div>
      <div
        data-testid="blocks-scroll"
        className="n-scroll min-h-0 flex-1 overflow-y-auto px-2 pb-4"
        aria-describedby="blocks-hint"
      >
        {isEmpty ? (
          <div
            role="status"
            data-testid="blocks-empty"
            className="mt-3 flex flex-col items-center gap-2.5 rounded-xl border border-dashed border-border bg-card/30 px-4 py-7 text-center"
          >
            <span
              className="grid size-9 place-items-center rounded-xl border border-primary/25 bg-primary/10 text-[color:var(--nocturne-lilac)]"
              aria-hidden="true"
            >
              <SearchX className="size-4" />
            </span>
            <p className="max-w-[15rem] text-xs leading-relaxed text-muted-foreground">{t('left.blocksEmpty')}</p>
            <Button
              size="sm"
              variant="secondary"
              className="h-7 rounded-lg px-2.5 text-[11px] pointer-coarse:h-11"
              onClick={clearSearch}
            >
              {t('left.clearSearch')}
            </Button>
          </div>
        ) : grouped ? (
          <div className="flex flex-col">
            {visibleByCategory.map((group) => (
              <section
                key={group.id}
                aria-labelledby={`blocks-cat-${group.id}`}
                className="flex flex-col first:[&>h4]:pt-2"
              >
                <h4 id={`blocks-cat-${group.id}`} className={CATEGORY_HEADING_CLASS}>
                  <span className="size-1 shrink-0 rounded-full bg-primary/80" aria-hidden="true" />
                  <span className="shrink-0">{t(`blocks.categories.${group.id}`)}</span>
                  <span className="n-mono shrink-0 rounded-full border border-border/70 bg-card/60 px-1.5 text-[10px] font-medium leading-4 normal-case tracking-normal text-muted-foreground">
                    {group.types.length}
                  </span>
                  <span className="ml-1 h-px min-w-2 flex-1 bg-border/60" aria-hidden="true" />
                </h4>
                <ul className="flex flex-col gap-0.5">{group.types.map(renderRow)}</ul>
              </section>
            ))}
          </div>
        ) : (
          <div className="flex flex-col">
            <p
              role="status"
              className="flex items-center justify-between gap-2 px-2.5 pb-1.5 pt-2.5 text-[10px] font-semibold uppercase tracking-[0.09em] text-muted-foreground"
            >
              <span className="flex min-w-0 items-center gap-1.5">
                <span className="size-1 shrink-0 rounded-full bg-primary/80" aria-hidden="true" />
                <span className="truncate">{activeCategoryLabel}</span>
              </span>
              <span className="n-mono shrink-0 rounded-full border border-border/70 bg-card/60 px-1.5 text-[10px] font-medium leading-4 normal-case tracking-normal text-muted-foreground">
                {t(visibleTypes.length === 1 ? 'left.blocksCountOne' : 'left.blocksCount', { count: visibleTypes.length })}
              </span>
            </p>
            <ul aria-label={t('left.blocks')} className="flex flex-col gap-0.5">
              {visibleTypes.map(renderRow)}
            </ul>
          </div>
        )}
      </div>
    </div>
  );
}
