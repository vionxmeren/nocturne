import { CANVAS_PATTERNS, ICON_NAMES, type Layer } from '@nocturne/core';
import { avatarModeOf, defaultPropValue, groupVariantOf, hasProp, panelVariantOf, shapeKindOf, type Props } from './defaults';

export type FieldControl =
  | 'text'
  | 'textarea'
  | 'number'
  | 'select'
  | 'segmented'
  | 'align'
  | 'switch'
  | 'color'
  | 'values'
  | 'icon'
  | 'asset';

export interface FieldOption {
  value: string;
  labelKey: string;
}

export interface FieldDef {
  key: string;
  labelKey: string;
  group: string;
  control: FieldControl;
  options?: FieldOption[];
  storedValues?: Record<string, string>;
  min?: number;
  max?: number;
  step?: number;
  unit?: string;
  optional?: boolean;
  allowAuto?: boolean;
  placeholderKey?: string;
  bindable?: boolean;
  visible?: (props: Props) => boolean;
  rows?: number;
  monospace?: boolean;
  allowAutoColor?: boolean;
  previewToken?: string;
}

export interface BindOnlyDef {
  key: string;
  labelKey: string;
  placeholder: string;
}

export interface NoteDef {
  group: string;
  textKey: string;
  visible?: (props: Props) => boolean;
}

export interface GroupDef {
  id: string;
  defaultOpen?: boolean;
}

export interface BlockSpec {
  groups: GroupDef[];
  fields: FieldDef[];
  bindOnly?: BindOnlyDef[];
  notes?: NoteDef[];
}

type Extra = Omit<Partial<FieldDef>, 'key' | 'labelKey' | 'group' | 'control' | 'options'>;

const field = (key: string, label: string, group: string, control: FieldControl, extra: Extra = {}): FieldDef => ({
  key,
  labelKey: `inspector.${label}`,
  group,
  control,
  ...extra,
});
const text = (key: string, label: string, group = 'content', extra?: Extra) => field(key, label, group, 'text', extra);
const area = (key: string, label: string, group = 'content', extra?: Extra) => field(key, label, group, 'textarea', extra);
const num = (key: string, label: string, group: string, extra?: Extra) => field(key, label, group, 'number', extra);
const color = (key: string, label: string, group = 'style', extra?: Extra) => field(key, label, group, 'color', extra);
const toggle = (key: string, label: string, group: string, extra?: Extra) => field(key, label, group, 'switch', extra);
const seg = (key: string, label: string, group: string, options: FieldOption[], extra?: Extra): FieldDef => ({
  ...field(key, label, group, 'segmented', extra),
  options,
});
const align = (key: string, group: string, extra?: Extra): FieldDef => {
  const base = field(key, 'align', group, 'align', extra);
  return { ...base, options: ALIGN_OPTIONS };
};

const options = (group: string, values: string[]): FieldOption[] =>
  values.map((value) => ({ value, labelKey: `inspector.options.${group}.${value}` }));

export const ALIGN_OPTIONS = options('align', ['start', 'center', 'end']);
const TEXT_VARIANTS = options('textVariant', ['heading', 'body', 'mono']);
const LINE_VARIANTS = options('linesVariant', [...CANVAS_PATTERNS]);
const PANEL_VARIANTS = options('panelVariant', ['outline', 'soft', 'solid']);
const TILE_VARIANTS = options('tileVariant', ['solid', 'outline', 'soft']);
const REPO_VARIANTS = options('repoVariant', ['soft', 'outline']);
const IDENTITY_LAYOUTS = options('identityLayout', ['inline', 'stacked']);
const AVATAR_MODES = options('avatarMode', ['image', 'ascii']);
const AVATAR_SHAPES = options('avatarShape', ['circle', 'squircle', 'square']);
const GROUP_VARIANTS = options('groupVariant', ['plain', 'frame', 'panel']);
const SHAPE_KINDS = options('shapeKind', ['rect', 'ellipse', 'line', 'arrow']);
const ICON_OPTIONS = options('iconName', [...ICON_NAMES]);

const CONTENT: GroupDef = { id: 'content', defaultOpen: true };
const STYLE: GroupDef = { id: 'style', defaultOpen: true };
const STYLE_GROUPS: GroupDef[] = [CONTENT, STYLE];

const isImage = (props: Props) => avatarModeOf(props) === 'image';
const isAscii = (props: Props) => avatarModeOf(props) === 'ascii';
const isArea = (props: Props) => {
  const kind = shapeKindOf(props);
  return kind === 'rect' || kind === 'ellipse';
};
const isRect = (props: Props) => shapeKindOf(props) === 'rect';
const isDrawn = (props: Props) => groupVariantOf(props) !== 'plain';
const isSolid = (props: Props) => panelVariantOf(props) === 'solid';

const SPECS: Record<Layer['type'], BlockSpec> = {
  text: {
    groups: [
      CONTENT,
      { id: 'typography', defaultOpen: true },
      { id: 'appearance', defaultOpen: true },
    ],
    fields: [
      area('text', 'text', 'content', { optional: false, bindable: true, rows: 3 }),
      seg('variant', 'variant', 'typography', TEXT_VARIANTS),
      num('size', 'size', 'typography', { min: 4, max: 240, step: 1, unit: 'px' }),
      num('weight', 'weight', 'typography', { min: 100, max: 900, step: 100 }),
      num('lineHeight', 'lineHeight', 'typography', { min: 0.7, max: 3, step: 0.05 }),
      num('maxLines', 'maxLines', 'typography', {
        min: 1,
        max: 30,
        step: 1,
        allowAuto: true,
        placeholderKey: 'inspector.noLimit',
      }),
      color('color', 'color', 'appearance'),
      toggle('italic', 'italic', 'appearance'),
      align('align', 'appearance', { storedValues: { start: 'start', center: 'middle', end: 'end' } }),
    ],
  },
  identity: {
    groups: [CONTENT],
    fields: [
      text('first', 'first', 'content', { optional: false, bindable: true }),
      text('last', 'last', 'content', { bindable: true }),
      text('eyebrow', 'eyebrow', 'content', { bindable: true }),
      area('bio', 'bio', 'content', { bindable: true, rows: 3 }),
      text('handle', 'handle', 'content', { bindable: true }),
      text('website', 'website', 'content', { bindable: true }),
      seg('layout', 'nameLayout', 'content', IDENTITY_LAYOUTS),
      num('size', 'nameSize', 'content', {
        min: 12,
        max: 200,
        step: 1,
        unit: 'px',
        allowAuto: true,
        placeholderKey: 'inspector.autoFit',
      }),
    ],
  },
  lines: {
    groups: STYLE_GROUPS,
    fields: [
      seg('variant', 'variant', 'content', LINE_VARIANTS),
      num('count', 'count', 'content', { min: 1, max: 400, step: 1 }),
      text('seed', 'seed'),
      num('opacity', 'fillOpacity', 'style', { min: 0, max: 1, step: 0.05 }),
      color('color', 'color'),
    ],
  },
  divider: {
    groups: STYLE_GROUPS,
    fields: [text('label', 'label', 'content', { bindable: true }), color('color', 'color')],
  },
  panel: {
    groups: STYLE_GROUPS,
    fields: [
      text('eyebrow', 'eyebrow', 'content', { bindable: true }),
      text('title', 'titleProp', 'content', { bindable: true }),
      area('caption', 'caption', 'content', { bindable: true, rows: 3 }),
      seg('variant', 'variant', 'style', PANEL_VARIANTS),
      color('color', 'color', 'style', { visible: isSolid }),
      num('radius', 'radius', 'style', { min: 0, max: 120, step: 1, unit: 'px' }),
    ],
  },
  avatar: {
    groups: [
      { id: 'photo', defaultOpen: true },
      { id: 'frame', defaultOpen: true },
    ],
    fields: [
      seg('mode', 'mode', 'photo', AVATAR_MODES),
      field('asset', 'imageAsset', 'photo', 'asset', { bindable: true, visible: isImage }),
      area('ascii', 'ascii', 'photo', { bindable: true, rows: 6, monospace: true, visible: isAscii }),
      num('asciiSize', 'asciiSize', 'photo', {
        min: 2,
        max: 60,
        step: 1,
        unit: 'px',
        allowAuto: true,
        placeholderKey: 'inspector.autoFit',
        visible: isAscii,
      }),
      seg('shape', 'shape', 'frame', AVATAR_SHAPES, { visible: isImage }),
      color('color', 'color', 'frame'),
      toggle('ring', 'ring', 'frame'),
      toggle('statusDot', 'statusDot', 'frame'),
      toggle('duotone', 'duotone', 'frame', { visible: isImage }),
    ],
    notes: [{ group: 'photo', textKey: 'inspector.asciiAutoNote', visible: (props) => isAscii(props) && !hasProp(props, 'asciiSize') }],
  },
  stat: {
    groups: STYLE_GROUPS,
    fields: [
      text('eyebrow', 'eyebrow', 'content', { bindable: true }),
      text('value', 'value', 'content', { bindable: true }),
      text('suffix', 'suffix', 'content', { bindable: true }),
      text('prefix', 'prefix', 'content', { bindable: true }),
      text('italic', 'accentPhrase', 'content', { bindable: true }),
      text('caption', 'caption', 'content', { bindable: true }),
      color('color', 'color'),
      num('size', 'size', 'style', { min: 6, max: 200, step: 1, unit: 'px' }),
    ],
  },
  tile: {
    groups: STYLE_GROUPS,
    fields: [
      text('index', 'index', 'content'),
      text('label', 'label', 'content', { bindable: true }),
      text('value', 'value', 'content', { bindable: true }),
      text('suffix', 'suffix', 'content', { bindable: true }),
      text('blurb', 'blurb', 'content', { bindable: true }),
      seg('variant', 'variant', 'style', TILE_VARIANTS),
      color('color', 'color'),
      num('radius', 'radius', 'style', { min: 0, max: 120, step: 1, unit: 'px' }),
      toggle('arrow', 'arrow', 'style'),
    ],
  },
  'bar-chart': {
    groups: STYLE_GROUPS,
    fields: [
      text('eyebrow', 'eyebrow', 'content', { bindable: true }),
      text('meta', 'meta', 'content', { bindable: true }),
      toggle('showValues', 'showValues', 'content'),
      color('color', 'color'),
      color('highlightColor', 'highlightColor'),
    ],
    bindOnly: [{ key: 'data', labelKey: 'inspector.chartData', placeholder: 'github.contributions.monthly' }],
  },
  heatmap: {
    groups: STYLE_GROUPS,
    fields: [
      text('eyebrow', 'eyebrow', 'content', { bindable: true }),
      text('meta', 'meta', 'content', { bindable: true }),
      num('weeks', 'weeks', 'content', { min: 4, max: 60, step: 1 }),
      toggle('showLegend', 'showLegend', 'content'),
      toggle('showMonths', 'showMonths', 'content'),
      color('color', 'color', 'style', { allowAutoColor: true, previewToken: 'accent' }),
    ],
    bindOnly: [{ key: 'days', labelKey: 'inspector.heatmapDays', placeholder: 'github.contributions.days' }],
  },
  'repo-card': {
    groups: STYLE_GROUPS,
    fields: [
      text('name', 'repoName', 'content', { bindable: true }),
      area('description', 'description', 'content', { bindable: true, rows: 3 }),
      text('language', 'language', 'content', { bindable: true }),
      text('stars', 'stars', 'content', { bindable: true }),
      text('forks', 'forks', 'content', { bindable: true }),
      text('updated', 'updated', 'content', { bindable: true }),
      seg('variant', 'variant', 'style', REPO_VARIANTS),
      color('color', 'color'),
    ],
  },
  'language-bar': {
    groups: [CONTENT],
    fields: [
      text('eyebrow', 'eyebrow', 'content', { bindable: true }),
      toggle('showLegend', 'showLegend', 'content'),
    ],
    bindOnly: [{ key: 'languages', labelKey: 'inspector.languagesField', placeholder: 'github.languages' }],
  },
  'stats-panel': {
    groups: STYLE_GROUPS,
    fields: [
      text('eyebrow', 'eyebrow', 'content', { bindable: true }),
      text('title', 'titleProp', 'content', { bindable: true }),
      color('color', 'color'),
    ],
    bindOnly: [
      { key: 'streak', labelKey: 'inspector.fieldStreak', placeholder: 'github.contributions.currentStreak' },
      { key: 'total', labelKey: 'inspector.fieldTotal', placeholder: 'github.contributions.total' },
      { key: 'activeDays', labelKey: 'inspector.fieldActiveDays', placeholder: 'github.contributions.activeDays' },
      { key: 'bestDay', labelKey: 'inspector.fieldBestDay', placeholder: 'github.contributions.bestDay.count' },
      { key: 'monthly', labelKey: 'inspector.fieldMonthly', placeholder: 'github.contributions.monthly' },
    ],
  },
  'section-title': {
    groups: STYLE_GROUPS,
    fields: [
      text('title', 'titleProp', 'content', { optional: false, bindable: true }),
      text('accent', 'accent', 'content', { bindable: true }),
      text('index', 'index', 'content', { bindable: true }),
      text('subtitle', 'subtitle', 'content', { bindable: true }),
      align('align', 'style'),
      color('color', 'color'),
    ],
  },
  badge: {
    groups: STYLE_GROUPS,
    fields: [
      text('label', 'label', 'content', { bindable: true }),
      toggle('dot', 'dot', 'style'),
      color('color', 'color'),
      color('background', 'background'),
    ],
  },
  group: {
    groups: STYLE_GROUPS,
    fields: [
      seg('variant', 'variant', 'content', GROUP_VARIANTS),
      text('label', 'label', 'content', { bindable: true, visible: isDrawn }),
      color('color', 'color', 'style', { visible: isDrawn }),
      num('radius', 'radius', 'style', { min: 0, max: 120, step: 1, unit: 'px', visible: isDrawn }),
    ],
    notes: [{ group: 'content', textKey: 'inspector.groupPlainNote', visible: (props) => groupVariantOf(props) === 'plain' }],
  },
  shape: {
    groups: STYLE_GROUPS,
    fields: [
      seg('kind', 'kind', 'content', SHAPE_KINDS),
      color('fill', 'fill', 'style', { visible: isArea }),
      toggle('filled', 'filled', 'style', { visible: isArea }),
      num('radius', 'radius', 'style', { min: 0, max: 400, step: 1, unit: 'px', visible: isRect }),
      color('stroke', 'stroke', 'style'),
      num('strokeWidth', 'strokeWidth', 'style', { min: 0.5, max: 24, step: 0.5, unit: 'px' }),
    ],
  },
  icon: {
    groups: STYLE_GROUPS,
    fields: [
      { ...field('name', 'iconName', 'content', 'icon'), options: ICON_OPTIONS },
      text('label', 'iconLabel', 'content', { bindable: true }),
      color('color', 'color'),
      num('strokeWidth', 'strokeWidth', 'style', { min: 0.5, max: 8, step: 0.5, unit: 'px' }),
    ],
  },
  quote: {
    groups: STYLE_GROUPS,
    fields: [
      area('text', 'text', 'content', { optional: false, bindable: true, rows: 3 }),
      text('author', 'author', 'content', { bindable: true }),
      text('source', 'source', 'content', { bindable: true }),
      num('size', 'size', 'style', { min: 12, max: 96, step: 1, unit: 'px' }),
      color('color', 'color'),
    ],
  },
  sparkline: {
    groups: STYLE_GROUPS,
    fields: [
      field('values', 'values', 'content', 'values', { bindable: true }),
      text('eyebrow', 'eyebrow', 'content', { bindable: true }),
      text('meta', 'meta', 'content', { bindable: true }),
      color('stroke', 'stroke'),
      color('fill', 'fill'),
      num('strokeWidth', 'strokeWidth', 'style', { min: 0.5, max: 12, step: 0.5, unit: 'px' }),
      toggle('showDot', 'showDot', 'style'),
    ],
  },
  progress: {
    groups: STYLE_GROUPS,
    fields: [
      text('label', 'label', 'content', { bindable: true }),
      num('value', 'value', 'content', { step: 1, bindable: true }),
      num('max', 'max', 'content', { min: 1, step: 1, bindable: true }),
      text('suffix', 'suffix', 'content', { bindable: true }),
      toggle('showValue', 'showValue', 'content'),
      color('color', 'color'),
      color('track', 'track'),
    ],
  },
};

export function getBlockSpec(type: Layer['type']): BlockSpec {
  return SPECS[type] ?? { groups: [], fields: [] };
}

export function getBindableFields(spec: BlockSpec): Array<{ key: string; labelKey: string; placeholder: string }> {
  return [
    ...spec.fields
      .filter((item) => item.bindable)
      .map((item) => ({ key: item.key, labelKey: item.labelKey, placeholder: '' })),
    ...(spec.bindOnly ?? []).map((item) => ({ key: item.key, labelKey: item.labelKey, placeholder: item.placeholder })),
  ];
}

const REPO_SUGGESTIONS: Record<string, string> = {
  name: 'github.repos.0.name',
  description: 'github.repos.0.description',
  language: 'github.repos.0.language',
  stars: 'github.repos.0.stars',
  forks: 'github.repos.0.forks',
};
const STATS_SUGGESTIONS: Record<string, string> = {
  streak: 'github.contributions.currentStreak',
  total: 'github.contributions.total',
  activeDays: 'github.contributions.activeDays',
  bestDay: 'github.contributions.bestDay.count',
  monthly: 'github.contributions.monthly',
};

export function bindingSuggestion(type: Layer['type'], prop: string): string {
  if (type === 'repo-card') return REPO_SUGGESTIONS[prop] ?? '';
  if (type === 'stats-panel') return STATS_SUGGESTIONS[prop] ?? '';
  if (type === 'bar-chart' && prop === 'data') return 'github.contributions.monthly';
  if (type === 'heatmap' && prop === 'days') return 'github.contributions.days';
  if (type === 'language-bar' && prop === 'languages') return 'github.languages';
  return '';
}

export function isFieldModified(layer: Layer, field: FieldDef): boolean {
  return field.optional !== false && hasProp(layer.props as Props, field.key);
}
