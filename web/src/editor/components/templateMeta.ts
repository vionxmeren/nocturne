import type { CardDoc } from '@nocturne/core';
import { TEMPLATE_META, templateById, type TemplateMeta } from '../project';

export const TEMPLATE_CATEGORY_FILTERS = ['all', 'profile', 'tiles', 'stats', 'repos', 'titles', 'utility'] as const;
export type TemplateCategoryFilter = (typeof TEMPLATE_CATEGORY_FILTERS)[number];

export const TEMPLATE_CATEGORY_LABEL_KEYS: Record<TemplateCategoryFilter, string> = {
  all: 'templates.categoryAll',
  profile: 'templates.categoryProfile',
  tiles: 'templates.categoryTiles',
  stats: 'templates.categoryStats',
  repos: 'templates.categoryRepos',
  titles: 'templates.categoryTitles',
  utility: 'templates.categoryUtility',
};

export interface TemplateSummary {
  meta: TemplateMeta;
  docs: CardDoc[];
  first: CardDoc;
  cardCount: number;
  layerCount: number;
  width: number;
  height: number;
}

/** Resolves a template entry to the metadata shown on picker cards and panel rows. */
export function templateSummary(meta: TemplateMeta): TemplateSummary | null {
  const entry = templateById(meta.id);
  if (!entry) return null;
  const docs = entry.build();
  const first = docs[0];
  if (!first) return null;
  return {
    meta,
    docs,
    first,
    cardCount: docs.length,
    layerCount: first.layers.length,
    width: first.canvas.width,
    height: first.canvas.height,
  };
}

/** Number of templates in a category, used by the picker tab counters. */
export function templateCategoryCount(category: TemplateCategoryFilter): number {
  if (category === 'all') return TEMPLATE_META.length;
  return TEMPLATE_META.filter((meta) => meta.category === category).length;
}

/**
 * Shared search haystack for the picker and the Templates panel. Matches the
 * localized label and category, the template id and name, and every layer type
 * with its localized block name so "heatmap" or "chart" finds real card content.
 */
export function templateMatchesQuery(
  meta: TemplateMeta,
  needle: string,
  t: (key: string, values?: Record<string, string | number>) => string,
): boolean {
  if (!needle) return true;
  const summary = templateSummary(meta);
  const entry = templateById(meta.id);
  const layers = summary
    ? summary.first.layers.map((layer) => `${layer.type} ${t(`blocks.${layer.type}`)}`).join(' ')
    : '';
  const haystack = [t(meta.labelKey), t(meta.categoryKey), meta.category, meta.id, entry?.name ?? '', layers]
    .join(' ')
    .toLowerCase();
  return haystack.includes(needle);
}
