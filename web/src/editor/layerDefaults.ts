import { DEMO_ASCII, type CardDoc, type Layer } from '@nocturne/core';
import { cloneValue } from './project';

export const LAYER_TYPES: Layer['type'][] = [
  'identity',
  'text',
  'avatar',
  'stat',
  'tile',
  'panel',
  'bar-chart',
  'heatmap',
  'repo-card',
  'language-bar',
  'stats-panel',
  'section-title',
  'badge',
  'group',
  'shape',
  'icon',
  'quote',
  'sparkline',
  'progress',
  'divider',
  'lines',
];

type LayerOf<K extends Layer['type']> = Extract<Layer, { type: K }>;

const DEFAULTS: { [K in Layer['type']]: () => LayerOf<K> } = {
  text: () =>
    ({
      id: 'text',
      type: 'text',
      x: 0,
      y: 0,
      w: 360,
      h: 56,
      props: { text: 'New text', variant: 'heading', size: 40 },
    }) as LayerOf<'text'>,
  identity: () =>
    ({
      id: 'identity',
      type: 'identity',
      x: 0,
      y: 0,
      w: 460,
      h: 240,
      props: {
        first: 'Ada',
        last: 'Lovelace',
        eyebrow: 'Engineer · London',
        bio: 'Builds small systems with clear edges.',
        handle: 'ada',
        website: 'ada.example',
      },
    }) as LayerOf<'identity'>,
  lines: () =>
    ({
      id: 'lines',
      type: 'lines',
      x: 0,
      y: 0,
      w: 400,
      h: 160,
      props: { variant: 'staff', count: 5, opacity: 0.32 },
    }) as LayerOf<'lines'>,
  divider: () =>
    ({
      id: 'divider',
      type: 'divider',
      x: 0,
      y: 0,
      w: 320,
      h: 24,
      props: { label: 'Divider' },
    }) as LayerOf<'divider'>,
  panel: () =>
    ({
      id: 'panel',
      type: 'panel',
      x: 0,
      y: 0,
      w: 280,
      h: 150,
      props: { variant: 'outline', eyebrow: 'Panel', title: 'Title', caption: 'Caption text.' },
    }) as LayerOf<'panel'>,
  avatar: () =>
    ({
      id: 'avatar',
      type: 'avatar',
      x: 0,
      y: 0,
      w: 160,
      h: 160,
      props: { mode: 'ascii', ascii: DEMO_ASCII, color: 'accentBright', ring: true, shape: 'circle' },
    }) as LayerOf<'avatar'>,
  stat: () =>
    ({
      id: 'stat',
      type: 'stat',
      x: 0,
      y: 0,
      w: 260,
      h: 130,
      props: { eyebrow: 'Stat', value: 42, suffix: '', caption: 'Caption' },
    }) as LayerOf<'stat'>,
  tile: () =>
    ({
      id: 'tile',
      type: 'tile',
      x: 0,
      y: 0,
      w: 280,
      h: 200,
      props: { variant: 'solid', label: 'Stars', value: 0, suffix: '+', blurb: 'Short description.', arrow: true },
      bind: { value: 'github.totals.stars' },
    }) as LayerOf<'tile'>,
  'bar-chart': () =>
    ({
      id: 'bar-chart',
      type: 'bar-chart',
      x: 0,
      y: 0,
      w: 460,
      h: 220,
      props: { eyebrow: 'Activity', meta: 'Last 12 months', showValues: false },
      bind: { data: 'github.contributions.monthly' },
    }) as LayerOf<'bar-chart'>,
  heatmap: () =>
    ({
      id: 'heatmap',
      type: 'heatmap',
      x: 0,
      y: 0,
      w: 600,
      h: 220,
      props: { weeks: 26, eyebrow: 'Contributions', meta: 'Refreshed daily', showLegend: true, showMonths: true },
      bind: { days: 'github.contributions.days' },
    }) as LayerOf<'heatmap'>,
  'repo-card': () =>
    ({
      id: 'repo-card',
      type: 'repo-card',
      x: 0,
      y: 0,
      w: 293.333,
      h: 188,
      props: { name: 'repository', description: '', language: 'TypeScript', stars: 0, forks: 0, variant: 'soft' },
      bind: {
        name: 'github.repos.0.name',
        description: 'github.repos.0.description',
        language: 'github.repos.0.language',
        stars: 'github.repos.0.stars',
        forks: 'github.repos.0.forks',
      },
    }) as LayerOf<'repo-card'>,
  'language-bar': () =>
    ({
      id: 'language-bar',
      type: 'language-bar',
      x: 0,
      y: 0,
      w: 420,
      h: 120,
      props: { eyebrow: 'Languages', showLegend: true },
      bind: { languages: 'github.languages' },
    }) as LayerOf<'language-bar'>,
  'stats-panel': () =>
    ({
      id: 'stats-panel',
      type: 'stats-panel',
      x: 0,
      y: 0,
      w: 560,
      h: 240,
      props: { eyebrow: 'Last 12 months', title: 'Contribution summary' },
      bind: {
        streak: 'github.contributions.currentStreak',
        total: 'github.contributions.total',
        activeDays: 'github.contributions.activeDays',
        bestDay: 'github.contributions.bestDay.count',
        monthly: 'github.contributions.monthly',
      },
    }) as LayerOf<'stats-panel'>,
  'section-title': () =>
    ({
      id: 'section-title',
      type: 'section-title',
      x: 0,
      y: 0,
      w: 620,
      h: 68,
      props: { title: 'Selected', accent: 'work', index: '01', subtitle: 'Projects', align: 'start' },
    }) as LayerOf<'section-title'>,
  badge: () =>
    ({
      id: 'badge',
      type: 'badge',
      x: 0,
      y: 0,
      w: 140,
      h: 28,
      props: { label: 'Badge', dot: true },
    }) as LayerOf<'badge'>,
  group: () =>
    ({
      id: 'group',
      type: 'group',
      x: 0,
      y: 0,
      w: 300,
      h: 200,
      props: { variant: 'plain', label: 'Group' },
    }) as LayerOf<'group'>,
  shape: () =>
    ({
      id: 'shape',
      type: 'shape',
      x: 0,
      y: 0,
      w: 220,
      h: 120,
      props: { kind: 'rect', fill: 'accent', stroke: 'accent', strokeWidth: 2, radius: 16, filled: true },
    }) as LayerOf<'shape'>,
  icon: () =>
    ({
      id: 'icon',
      type: 'icon',
      x: 0,
      y: 0,
      w: 64,
      h: 64,
      props: { name: 'sparkles', label: 'Sparkles', color: 'accentBright', strokeWidth: 2 },
    }) as LayerOf<'icon'>,
  quote: () =>
    ({
      id: 'quote',
      type: 'quote',
      x: 0,
      y: 0,
      w: 420,
      h: 160,
      props: { text: 'Quiet systems, composed with care.', author: 'Ada Lovelace', source: 'Field notes', size: 22 },
    }) as LayerOf<'quote'>,
  sparkline: () =>
    ({
      id: 'sparkline',
      type: 'sparkline',
      x: 0,
      y: 0,
      w: 360,
      h: 120,
      props: {
        eyebrow: 'Momentum',
        meta: 'Last 12 months',
        values: [3, 5, 4, 8, 6, 9, 7, 11],
        stroke: 'accent',
        fill: 'accentBright',
        strokeWidth: 2,
        showDot: true,
      },
    }) as LayerOf<'sparkline'>,
  progress: () =>
    ({
      id: 'progress',
      type: 'progress',
      x: 0,
      y: 0,
      w: 340,
      h: 44,
      props: { label: 'Progress', value: 64, max: 100, suffix: '%', showValue: true, color: 'accent', track: 'surface' },
    }) as LayerOf<'progress'>,
};

/** Layers in paint order (lowest z first, then array order). */
export function orderedLayers(card: CardDoc): Layer[] {
  return card.layers
    .map((layer, index) => ({ layer, index }))
    .sort((a, b) => (a.layer.z ?? 0) - (b.layer.z ?? 0) || a.index - b.index)
    .map((entry) => entry.layer);
}

/** Layers in panel order: topmost first. */
export function layersTopDown(card: CardDoc): Layer[] {
  return orderedLayers(card).reverse();
}

export function directChildren(card: CardDoc, parentId: string | undefined): Layer[] {
  return orderedLayers(card).filter((layer) => layer.parentId === parentId);
}

export function rootLayers(card: CardDoc): Layer[] {
  return orderedLayers(card).filter((layer) => layer.parentId === undefined || !card.layers.some((candidate) => candidate.id === layer.parentId));
}

export function descendantIds(card: CardDoc, layerId: string): string[] {
  const result: string[] = [];
  const byParent = new Map<string, string[]>();
  for (const layer of card.layers) {
    if (!layer.parentId) continue;
    const list = byParent.get(layer.parentId) ?? [];
    list.push(layer.id);
    byParent.set(layer.parentId, list);
  }
  const stack = [...(byParent.get(layerId) ?? [])];
  while (stack.length > 0) {
    const id = stack.pop()!;
    if (result.includes(id)) continue;
    result.push(id);
    stack.push(...(byParent.get(id) ?? []));
  }
  return result;
}

export function isDescendant(card: CardDoc, layerId: string, ancestorId: string): boolean {
  let current = card.layers.find((layer) => layer.id === layerId);
  const seen = new Set<string>();
  while (current?.parentId) {
    if (current.parentId === ancestorId) return true;
    if (seen.has(current.parentId)) return false;
    seen.add(current.parentId);
    current = card.layers.find((layer) => layer.id === current!.parentId);
  }
  return false;
}

export function layerDepth(card: CardDoc, layer: Layer): number {
  let depth = 0;
  let current: Layer | undefined = layer;
  const seen = new Set<string>([layer.id]);
  while (current?.parentId) {
    if (seen.has(current.parentId)) break;
    seen.add(current.parentId);
    const parent: Layer | undefined = card.layers.find((candidate) => candidate.id === current!.parentId);
    if (!parent) break;
    depth += 1;
    current = parent;
  }
  return depth;
}

export function expandSelectionWithDescendants(card: CardDoc, ids: string[]): string[] {
  const expanded = new Set(ids.filter((id) => card.layers.some((layer) => layer.id === id)));
  for (const id of [...expanded]) {
    const layer = card.layers.find((candidate) => candidate.id === id);
    if (layer?.type !== 'group') continue;
    for (const childId of descendantIds(card, id)) expanded.add(childId);
  }
  return [...expanded];
}

/** Keeps group bounds equal to the union of their direct children after edits. */
export function syncGroupBounds(card: CardDoc): void {
  const groups = card.layers.filter((layer): layer is LayerOf<'group'> => layer.type === 'group');
  if (groups.length === 0) return;
  groups.sort((a, b) => layerDepth(card, b) - layerDepth(card, a));
  for (const group of groups) {
    const children = card.layers.filter((layer) => layer.parentId === group.id);
    if (children.length === 0) continue;
    const left = Math.min(...children.map((layer) => layer.x));
    const top = Math.min(...children.map((layer) => layer.y));
    const right = Math.max(...children.map((layer) => layer.x + layer.w));
    const bottom = Math.max(...children.map((layer) => layer.y + layer.h));
    group.x = Math.round(left * 100) / 100;
    group.y = Math.round(top * 100) / 100;
    group.w = Math.max(4, Math.round((right - left) * 100) / 100);
    group.h = Math.max(4, Math.round((bottom - top) * 100) / 100);
  }
}

export function uniqueLayerId(card: CardDoc, type: Layer['type']): string {
  const existing = new Set(card.layers.map((layer) => layer.id));
  if (!existing.has(type)) return type;
  let index = 2;
  while (existing.has(`${type}-${index}`)) index += 1;
  return `${type}-${index}`;
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

export function clampLayerToCanvas(canvas: CardDoc['canvas'], x: number, y: number, w: number, h: number): { x: number; y: number } {
  const maxX = Math.max(0, canvas.width - w);
  const maxY = Math.max(0, canvas.height - h);
  return {
    x: Math.round(clamp(x, -Math.min(w, canvas.width), Math.max(maxX, 0)) * 100) / 100,
    y: Math.round(clamp(y, -Math.min(h, canvas.height), Math.max(maxY, 0)) * 100) / 100,
  };
}

export function createDefaultLayer(type: Layer['type'], card: CardDoc, point?: { x: number; y: number }): Layer {
  const draft = cloneValue(DEFAULTS[type]());
  const id = uniqueLayerId(card, type);
  const offset = (card.layers.length % 5) * 16;
  const position = point
    ? { x: point.x - draft.w / 2, y: point.y - draft.h / 2 }
    : { x: (card.canvas.width - draft.w) / 2 + offset - 32, y: (card.canvas.height - draft.h) / 2 + offset - 32 };
  const clamped = clampLayerToCanvas(card.canvas, position.x, position.y, draft.w, draft.h);
  const maxZ = card.layers.reduce((max, layer) => Math.max(max, layer.z ?? 0), 0);
  draft.id = id;
  draft.x = clamped.x;
  draft.y = clamped.y;
  draft.z = Math.max(0, maxZ + 1);
  return draft;
}

export const BINDING_SUGGESTIONS: string[] = [
  'github.user.login',
  'github.user.name',
  'github.user.bio',
  'github.user.location',
  'github.user.company',
  'github.user.blog',
  'github.user.followers',
  'github.user.publicRepos',
  'github.totals.stars',
  'github.totals.forks',
  'github.totals.followers',
  'github.totals.publicRepos',
  'github.contributions.total',
  'github.contributions.activeDays',
  'github.contributions.currentStreak',
  'github.contributions.longestStreak',
  'github.contributions.bestDay.count',
  'github.contributions.bestDay.date',
  'github.contributions.monthly',
  'github.contributions.days',
  'github.languages',
  ...Array.from({ length: 6 }, (_, index) => [`github.repos.${index}.name`, `github.repos.${index}.description`, `github.repos.${index}.stars`, `github.repos.${index}.forks`, `github.repos.${index}.language`]).flat(),
];

export function layerSummary(layer: Layer): string {
  const props = layer.props as Record<string, unknown>;
  const pick = (key: string): string => (typeof props[key] === 'string' || typeof props[key] === 'number' ? String(props[key]) : '');
  switch (layer.type) {
    case 'text':
      return pick('text');
    case 'identity':
      return [pick('first'), pick('last')].filter(Boolean).join(' ');
    case 'section-title':
      return pick('title');
    case 'tile':
      return pick('label');
    case 'stat':
      return pick('eyebrow') || pick('value');
    case 'repo-card':
      return pick('name');
    case 'badge':
      return pick('label');
    case 'group':
      return pick('label');
    case 'shape':
      return pick('kind');
    case 'icon':
      return pick('label') || pick('name');
    case 'quote':
      return pick('text');
    case 'sparkline':
      return pick('eyebrow') || (Array.isArray(props.values) ? `${props.values.length} pts` : '');
    case 'progress':
      return pick('label') || pick('value');
    case 'panel':
      return pick('title') || pick('eyebrow');
    case 'divider':
      return pick('label');
    default:
      return '';
  }
}
