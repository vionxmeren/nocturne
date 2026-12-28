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
        [t(`blocks.${type}`), type, ...BLOCK_SEARCH_TERMS[type]].join(' ').toLowerCase(),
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
    return (
      <li key={type} className="list-none">
        <button
          type="button"
          data-testid={`block-item-${type}`}
          draggable
          title={label}
          onDragStart={(event) => {
            event.dataTransfer.setData('application/x-nocturne-block', type);
            event.dataTransfer.setData('text/plain', type);
            event.dataTransfer.effectAllowed = 'copy';
            playSound('dragStart');
          }}
          onClick={() => onAdd(type)}
          className={cn(
            'group flex min-h-9 w-full cursor-grab items-center gap-2 rounded-lg border border-transparent px-2 py-1.5 text-left text-xs font-medium text-foreground outline-none transition-colors',
            'hover:border-border hover:bg-muted/70 focus-visible:ring-2 focus-visible:ring-ring active:cursor-grabbing pointer-coarse:min-h-11',
          )}
        >
          <GripVertical
            className="size-3.5 shrink-0 text-muted-foreground/40 transition-colors group-hover:text-muted-foreground"
            aria-hidden="true"
          />
          <span className="grid size-5 shrink-0 place-items-center rounded-md bg-muted text-primary">
            <Icon className="size-3.5" aria-hidden="true" />
          </span>
          <span className="min-w-0 flex-1 leading-tight">{label}</span>
          <Plus
            className="size-3.5 shrink-0 text-muted-foreground opacity-0 transition-opacity group-hover:opacity-100 group-focus-visible:opacity-100 pointer-coarse:opacity-100"
            aria-hidden="true"
          />
        </button>
      </li>
    );
  };

  const chips = [
    { id: 'all', label: t('blocks.categories.all') },
    ...BLOCK_CATEGORY_ORDER.map((id) => ({ id, label: t(`blocks.categories.${id}`) })),
  ];

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className="flex shrink-0 flex-col gap-2 px-3 pb-2 pt-2.5">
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
        className="n-scroll min-h-0 flex-1 overflow-y-auto px-3 pb-3"
        aria-describedby="blocks-hint"
      >
        {isEmpty ? (
          <div
            role="status"
            data-testid="blocks-empty"
            className="flex flex-col items-center gap-2 rounded-lg border border-dashed border-border px-4 py-6 text-center"
          >
            <p className="text-xs text-muted-foreground">{t('left.blocksEmpty')}</p>
            <Button
              size="sm"
              variant="secondary"
              className="h-7 px-2 text-[11px] pointer-coarse:h-11"
              onClick={clearSearch}
            >
              {t('left.clearSearch')}
            </Button>
          </div>
        ) : grouped ? (
          <div className="flex flex-col gap-1">
            {visibleByCategory.map((group) => (
              <section key={group.id} aria-labelledby={`blocks-cat-${group.id}`}>
                <h4
                  id={`blocks-cat-${group.id}`}
                  className="flex items-center gap-1.5 px-1 pb-1 pt-2 text-[11px] font-semibold text-muted-foreground"
                >
                  <span>{t(`blocks.categories.${group.id}`)}</span>
                  <span className="n-mono text-[10px] font-normal text-muted-foreground/80">{group.types.length}</span>
                </h4>
                <ul className="flex flex-col gap-0.5">{group.types.map(renderRow)}</ul>
              </section>
            ))}
          </div>
        ) : (
          <ul aria-label={t('left.blocks')} className="flex flex-col gap-0.5">
            {visibleTypes.map(renderRow)}
          </ul>
        )}
      </div>
    </div>
  );
}
