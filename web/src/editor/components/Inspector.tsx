import {
  AlignCenterHorizontal,
  AlignCenterVertical,
  AlignEndHorizontal,
  AlignEndVertical,
  AlignHorizontalDistributeCenter,
  AlignStartHorizontal,
  AlignStartVertical,
  AlignVerticalDistributeCenter,
  Bin as Trash,
  ChevronDown,
  Copy,
} from '@keyline-icons/react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { ICON_NAMES, type Easing, type Layer } from '@nocturne/core';
import { useI18n } from '@/i18n/provider';
import { playSound } from '@/lib/sound';
import { cn } from '@/lib/utils';
import { Button } from '@/components/ui/button';
import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from '@/components/ui/breadcrumb';
import { Collapsible, CollapsibleContent, CollapsibleIndicator, CollapsibleTrigger } from '@/components/ui/collapsible';
import { IconButton } from '@/components/ui/icon-button';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { RangeSlider } from '@/components/ui/slider';
import { Switch } from '@/components/ui/switch';
import { showUndoToast } from '../feedback';
import { selectionBounds } from '../geometry';
import { BINDING_SUGGESTIONS } from '../layerDefaults';
import { EASING_OPTIONS } from '../motion';
import { activeCardOf, activeProjectOf, layerUiStateOf, useEditorStore } from '../store';

type FieldSection = 'content' | 'style';

type FieldDef =
  | { kind: 'text' | 'textarea' | 'color'; key: string; section: FieldSection; labelKey?: string; placeholder?: string }
  | { kind: 'number'; key: string; section: FieldSection; labelKey?: string; min?: number; max?: number; step?: number }
  | { kind: 'select'; key: string; section: FieldSection; labelKey?: string; options: string[] }
  | { kind: 'switch'; key: string; section: FieldSection; labelKey?: string };

const PROP_LABEL_KEYS: Record<string, string> = {
  text: 'inspector.text',
  variant: 'inspector.variant',
  size: 'inspector.size',
  color: 'inspector.color',
  italic: 'inspector.italic',
  align: 'inspector.align',
  weight: 'inspector.weight',
  lineHeight: 'inspector.lineHeight',
  maxLines: 'inspector.maxLines',
  first: 'inspector.first',
  last: 'inspector.last',
  eyebrow: 'inspector.eyebrow',
  bio: 'inspector.bio',
  handle: 'inspector.handle',
  website: 'inspector.website',
  count: 'inspector.count',
  seed: 'inspector.seed',
  opacity: 'inspector.fillOpacity',
  label: 'inspector.label',
  title: 'inspector.titleProp',
  caption: 'inspector.caption',
  radius: 'inspector.radius',
  value: 'inspector.value',
  suffix: 'inspector.suffix',
  prefix: 'inspector.prefix',
  blurb: 'inspector.blurb',
  arrow: 'inspector.arrow',
  shape: 'inspector.shape',
  ring: 'inspector.ring',
  statusDot: 'inspector.statusDot',
  duotone: 'inspector.duotone',
  mode: 'inspector.mode',
  ascii: 'inspector.ascii',
  asciiSize: 'inspector.size',
  meta: 'inspector.meta',
  showLegend: 'inspector.showLegend',
  showMonths: 'inspector.showMonths',
  showValues: 'inspector.showValues',
  weeks: 'inspector.weeks',
  description: 'inspector.description',
  language: 'inspector.language',
  stars: 'inspector.stars',
  forks: 'inspector.forks',
  updated: 'inspector.updated',
  highlightColor: 'inspector.highlightColor',
  accent: 'inspector.accent',
  index: 'inspector.index',
  subtitle: 'inspector.subtitle',
  dot: 'inspector.dot',
  background: 'inspector.background',
  asset: 'inspector.source',
  kind: 'inspector.kind',
  fill: 'inspector.fill',
  stroke: 'inspector.stroke',
  strokeWidth: 'inspector.strokeWidth',
  filled: 'inspector.filled',
  name: 'inspector.iconName',
  author: 'inspector.author',
  source: 'inspector.source',
  values: 'inspector.values',
  showDot: 'inspector.showDot',
  track: 'inspector.track',
  showValue: 'inspector.showValue',
  max: 'inspector.max',
};

const FIELD_DEFS: Record<Layer['type'], FieldDef[]> = {
  identity: [
    { kind: 'text', key: 'first', section: 'content' },
    { kind: 'text', key: 'last', section: 'content' },
    { kind: 'text', key: 'eyebrow', section: 'content' },
    { kind: 'textarea', key: 'bio', section: 'content' },
    { kind: 'text', key: 'handle', section: 'content' },
    { kind: 'text', key: 'website', section: 'content' },
  ],
  text: [
    { kind: 'textarea', key: 'text', section: 'content' },
    { kind: 'select', key: 'variant', section: 'content', options: ['heading', 'body', 'mono'] },
    { kind: 'number', key: 'size', section: 'style', min: 4, max: 240, step: 1 },
    { kind: 'number', key: 'weight', section: 'style', min: 100, max: 900, step: 100 },
    { kind: 'number', key: 'lineHeight', section: 'style', min: 0.7, max: 3, step: 0.05 },
    { kind: 'number', key: 'maxLines', section: 'style', min: 1, max: 30, step: 1 },
    { kind: 'color', key: 'color', section: 'style' },
    { kind: 'switch', key: 'italic', section: 'style' },
    { kind: 'select', key: 'align', section: 'style', options: ['start', 'middle', 'end'] },
  ],
  lines: [
    { kind: 'select', key: 'variant', section: 'content', options: ['staff', 'dot-grid', 'grain'] },
    { kind: 'number', key: 'count', section: 'content', min: 1, max: 400, step: 1 },
    { kind: 'text', key: 'seed', section: 'content' },
    { kind: 'number', key: 'opacity', section: 'style', labelKey: 'inspector.fillOpacity', min: 0, max: 1, step: 0.05 },
    { kind: 'color', key: 'color', section: 'style' },
  ],
  divider: [
    { kind: 'text', key: 'label', section: 'content' },
    { kind: 'color', key: 'color', section: 'style' },
  ],
  panel: [
    { kind: 'text', key: 'eyebrow', section: 'content' },
    { kind: 'text', key: 'title', section: 'content' },
    { kind: 'textarea', key: 'caption', section: 'content' },
    { kind: 'select', key: 'variant', section: 'style', options: ['outline', 'soft', 'solid'] },
    { kind: 'color', key: 'color', section: 'style' },
    { kind: 'number', key: 'radius', section: 'style', min: 0, max: 120, step: 1 },
  ],
  avatar: [
    { kind: 'select', key: 'mode', section: 'content', options: ['image', 'ascii'] },
    { kind: 'textarea', key: 'ascii', section: 'content' },
    { kind: 'text', key: 'asset', section: 'content', placeholder: 'data:image/png;base64,…' },
    { kind: 'select', key: 'shape', section: 'style', options: ['circle', 'squircle', 'square'] },
    { kind: 'color', key: 'color', section: 'style' },
    { kind: 'switch', key: 'ring', section: 'style' },
    { kind: 'switch', key: 'statusDot', section: 'style' },
    { kind: 'switch', key: 'duotone', section: 'style' },
    { kind: 'number', key: 'asciiSize', section: 'style', labelKey: 'inspector.size', min: 2, max: 60, step: 1 },
  ],
  stat: [
    { kind: 'text', key: 'eyebrow', section: 'content' },
    { kind: 'text', key: 'value', section: 'content' },
    { kind: 'text', key: 'suffix', section: 'content' },
    { kind: 'text', key: 'prefix', section: 'content' },
    { kind: 'text', key: 'italic', section: 'content' },
    { kind: 'text', key: 'caption', section: 'content' },
    { kind: 'color', key: 'color', section: 'style' },
    { kind: 'number', key: 'size', section: 'style', min: 6, max: 200, step: 1 },
  ],
  tile: [
    { kind: 'text', key: 'label', section: 'content' },
    { kind: 'text', key: 'value', section: 'content' },
    { kind: 'text', key: 'suffix', section: 'content' },
    { kind: 'text', key: 'blurb', section: 'content' },
    { kind: 'select', key: 'variant', section: 'style', options: ['solid', 'outline', 'soft'] },
    { kind: 'color', key: 'color', section: 'style' },
    { kind: 'number', key: 'radius', section: 'style', min: 0, max: 120, step: 1 },
    { kind: 'switch', key: 'arrow', section: 'style' },
  ],
  'bar-chart': [
    { kind: 'text', key: 'eyebrow', section: 'content' },
    { kind: 'text', key: 'meta', section: 'content' },
    { kind: 'switch', key: 'showValues', section: 'content' },
    { kind: 'color', key: 'color', section: 'style' },
    { kind: 'color', key: 'highlightColor', section: 'style' },
  ],
  heatmap: [
    { kind: 'text', key: 'eyebrow', section: 'content' },
    { kind: 'text', key: 'meta', section: 'content' },
    { kind: 'number', key: 'weeks', section: 'content', min: 4, max: 60, step: 1 },
    { kind: 'switch', key: 'showLegend', section: 'content' },
    { kind: 'switch', key: 'showMonths', section: 'content' },
    { kind: 'color', key: 'color', section: 'style' },
  ],
  'repo-card': [
    { kind: 'text', key: 'name', section: 'content' },
    { kind: 'textarea', key: 'description', section: 'content' },
    { kind: 'text', key: 'language', section: 'content' },
    { kind: 'text', key: 'stars', section: 'content' },
    { kind: 'text', key: 'forks', section: 'content' },
    { kind: 'text', key: 'updated', section: 'content' },
    { kind: 'select', key: 'variant', section: 'style', options: ['soft', 'outline'] },
    { kind: 'color', key: 'color', section: 'style' },
  ],
  'language-bar': [
    { kind: 'text', key: 'eyebrow', section: 'content' },
    { kind: 'switch', key: 'showLegend', section: 'content' },
  ],
  'stats-panel': [
    { kind: 'text', key: 'eyebrow', section: 'content' },
    { kind: 'text', key: 'title', section: 'content' },
    { kind: 'color', key: 'color', section: 'style' },
  ],
  'section-title': [
    { kind: 'text', key: 'title', section: 'content' },
    { kind: 'text', key: 'accent', section: 'content' },
    { kind: 'text', key: 'index', section: 'content' },
    { kind: 'text', key: 'subtitle', section: 'content' },
    { kind: 'select', key: 'align', section: 'style', options: ['start', 'center', 'end'] },
    { kind: 'color', key: 'color', section: 'style' },
  ],
  badge: [
    { kind: 'text', key: 'label', section: 'content' },
    { kind: 'switch', key: 'dot', section: 'style' },
    { kind: 'color', key: 'color', section: 'style' },
    { kind: 'color', key: 'background', section: 'style' },
  ],
  group: [
    { kind: 'select', key: 'variant', section: 'content', options: ['plain', 'frame', 'panel'] },
    { kind: 'text', key: 'label', section: 'content' },
    { kind: 'color', key: 'color', section: 'style' },
    { kind: 'number', key: 'radius', section: 'style', min: 0, max: 120, step: 1 },
  ],
  shape: [
    { kind: 'select', key: 'kind', section: 'content', options: ['rect', 'ellipse', 'line', 'arrow'] },
    { kind: 'color', key: 'fill', section: 'style' },
    { kind: 'color', key: 'stroke', section: 'style' },
    { kind: 'number', key: 'strokeWidth', section: 'style', min: 0.5, max: 24, step: 0.5 },
    { kind: 'number', key: 'radius', section: 'style', min: 0, max: 400, step: 1 },
    { kind: 'switch', key: 'filled', section: 'style' },
  ],
  icon: [
    { kind: 'select', key: 'name', section: 'content', options: [...ICON_NAMES] },
    { kind: 'text', key: 'label', section: 'content' },
    { kind: 'color', key: 'color', section: 'style' },
    { kind: 'number', key: 'strokeWidth', section: 'style', min: 0.5, max: 8, step: 0.5 },
  ],
  quote: [
    { kind: 'textarea', key: 'text', section: 'content' },
    { kind: 'text', key: 'author', section: 'content' },
    { kind: 'text', key: 'source', section: 'content' },
    { kind: 'number', key: 'size', section: 'style', min: 12, max: 96, step: 1 },
    { kind: 'color', key: 'color', section: 'style' },
  ],
  sparkline: [
    { kind: 'text', key: 'values', section: 'content', placeholder: '3, 5, 8, 13' },
    { kind: 'text', key: 'eyebrow', section: 'content' },
    { kind: 'text', key: 'meta', section: 'content' },
    { kind: 'color', key: 'stroke', section: 'style' },
    { kind: 'color', key: 'fill', section: 'style' },
    { kind: 'number', key: 'strokeWidth', section: 'style', min: 0.5, max: 12, step: 0.5 },
    { kind: 'switch', key: 'showDot', section: 'style' },
  ],
  progress: [
    { kind: 'text', key: 'label', section: 'content' },
    { kind: 'number', key: 'value', section: 'content', step: 1 },
    { kind: 'number', key: 'max', section: 'content', min: 1, step: 1 },
    { kind: 'text', key: 'suffix', section: 'content' },
    { kind: 'switch', key: 'showValue', section: 'content' },
    { kind: 'color', key: 'color', section: 'style' },
    { kind: 'color', key: 'track', section: 'style' },
  ],
};

const BINDABLE_PROPS: Record<Layer['type'], string[]> = {
  identity: ['first', 'last', 'eyebrow', 'bio', 'handle', 'website'],
  text: ['text'],
  lines: [],
  divider: ['label'],
  panel: ['eyebrow', 'title', 'caption'],
  avatar: ['ascii', 'asset'],
  stat: ['value', 'suffix', 'prefix', 'eyebrow', 'caption', 'italic'],
  tile: ['label', 'value', 'suffix', 'blurb'],
  'bar-chart': ['data', 'eyebrow', 'meta'],
  heatmap: ['days', 'eyebrow', 'meta'],
  'repo-card': ['name', 'description', 'language', 'stars', 'forks', 'updated'],
  'language-bar': ['languages', 'eyebrow'],
  'stats-panel': ['streak', 'total', 'activeDays', 'bestDay', 'monthly', 'eyebrow', 'title'],
  'section-title': ['title', 'accent', 'index', 'subtitle'],
  badge: ['label'],
  group: ['label'],
  shape: [],
  icon: ['label'],
  quote: ['text', 'author', 'source'],
  sparkline: ['values', 'eyebrow', 'meta'],
  progress: ['label', 'value', 'max', 'suffix'],
};

function labelFor(t: (key: string) => string, field: { key: string; labelKey?: string }): string {
  if (field.labelKey) return t(field.labelKey);
  const key = PROP_LABEL_KEYS[field.key];
  return key ? t(key) : field.key;
}

function fieldValue(props: Record<string, unknown>, key: string): unknown {
  return props[key];
}

function NumberField({
  label,
  value,
  min,
  max,
  step = 1,
  onCommit,
  disabled,
}: {
  label: string;
  value: number;
  min?: number;
  max?: number;
  step?: number;
  onCommit: (value: number) => void;
  disabled?: boolean;
}) {
  const [text, setText] = useState(String(value));
  const focusedRef = useRef(false);
  useEffect(() => {
    if (!focusedRef.current) setText(String(value));
  }, [value]);
  const commit = (raw: string) => {
    const parsed = Number(raw);
    if (raw.trim() !== '' && Number.isFinite(parsed)) onCommit(parsed);
  };
  return (
    <Input
      label={label}
      type="number"
      value={text}
      disabled={disabled}
      min={min}
      max={max}
      step={step}
      onFocus={() => {
        focusedRef.current = true;
      }}
      onBlur={(event) => {
        focusedRef.current = false;
        const current = (event.target as HTMLInputElement).value;
        setText(current);
        commit(current);
      }}
      onChange={(next) => {
        setText(next);
        if (next.trim() !== '' && Number.isFinite(Number(next))) commit(next);
      }}
      classNames={{
        root: 'gap-1',
        label: 'px-0.5 text-[11px] font-normal text-muted-foreground',
        field: 'h-8 rounded-lg',
        input: 'text-xs',
      }}
    />
  );
}

function TextField({
  label,
  value,
  onChange,
  multiline,
  disabled,
  placeholder,
  list,
  error,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  multiline?: boolean;
  disabled?: boolean;
  placeholder?: string;
  list?: string;
  error?: string | boolean;
}) {
  if (multiline) {
    return (
      <label className="flex flex-col gap-1">
        <span className="px-0.5 text-[11px] font-normal text-muted-foreground">{label}</span>
        <textarea
          value={value}
          disabled={disabled}
          placeholder={placeholder}
          rows={3}
          onChange={(event) => onChange(event.target.value)}
          className={cn(
            'w-full resize-y rounded-lg border border-input bg-card px-3 py-2 text-xs text-foreground outline-none transition-colors placeholder:text-muted-foreground/70',
            'focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-50',
          )}
        />
      </label>
    );
  }
  return (
    <Input
      label={label}
      value={value}
      disabled={disabled}
      placeholder={placeholder}
      error={error}
      onChange={onChange}
      className="gap-1"
      classNames={{
        root: 'gap-1',
        label: 'px-0.5 text-[11px] font-normal text-muted-foreground',
        field: 'h-8 rounded-lg',
        input: 'text-xs',
      }}
      {...(list ? { list } : {})}
    />
  );
}

function SelectField({
  label,
  value,
  options,
  onValueChange,
  disabled,
}: {
  label: string;
  value: string;
  options: string[];
  onValueChange: (value: string) => void;
  disabled?: boolean;
}) {
  const display = value || options[0] || '';
  return (
    <div className="flex flex-col gap-1">
      <span className="px-0.5 text-[11px] font-normal text-muted-foreground">{label}</span>
      <Select value={display} onValueChange={onValueChange} disabled={disabled}>
        <SelectTrigger className="h-8 w-full rounded-lg text-xs">
          <SelectValue placeholder={display} />
        </SelectTrigger>
        <SelectContent>
          {options.map((option) => (
            <SelectItem key={option} value={option}>
              {option}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  );
}

function Section({
  title,
  defaultOpen = true,
  children,
}: {
  title: string;
  defaultOpen?: boolean;
  children: React.ReactNode;
}) {
  return (
    <Collapsible defaultOpen={defaultOpen} className="border-b border-border">
      <CollapsibleTrigger className="flex min-h-10 w-full items-center justify-between gap-2 px-4 py-2.5 text-left text-[11px] font-semibold uppercase tracking-[0.14em] text-muted-foreground outline-none hover:text-foreground focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring pointer-coarse:min-h-11">
        <span>{title}</span>
        <CollapsibleIndicator className="text-muted-foreground">
          <ChevronDown className="size-3.5" aria-hidden="true" />
        </CollapsibleIndicator>
      </CollapsibleTrigger>
      <CollapsibleContent>
        <div className="flex flex-col gap-2.5 px-4 pb-4">{children}</div>
      </CollapsibleContent>
    </Collapsible>
  );
}

function LayerNameInput({ layer }: { layer: Layer }) {
  const { t } = useI18n();
  const renameLayer = useEditorStore((state) => state.renameLayer);
  const [value, setValue] = useState(layer.id);
  const [invalid, setInvalid] = useState(false);
  useEffect(() => {
    setValue(layer.id);
    setInvalid(false);
  }, [layer.id]);
  const commit = () => {
    const next = value.trim();
    if (next === layer.id) {
      setInvalid(false);
      return;
    }
    const ok = renameLayer(layer.id, next);
    if (ok) {
      setInvalid(false);
      playSound('check');
    } else {
      setInvalid(true);
      setValue(layer.id);
    }
  };
  return (
    <div className="flex flex-col gap-1">
      <Input
        label={t('inspector.layerName')}
        value={value}
        error={invalid}
        onChange={(next) => {
          setValue(next);
          setInvalid(false);
        }}
        onBlur={commit}
        onKeyDown={(event) => {
          if (event.key === 'Enter' && !event.nativeEvent.isComposing) {
            event.preventDefault();
            (event.target as HTMLInputElement).blur();
          }
          event.stopPropagation();
        }}
        className="gap-1"
        classNames={{
          root: 'gap-1',
          label: 'px-0.5 text-[11px] font-normal text-muted-foreground',
          field: 'h-8 rounded-lg',
          input: 'text-xs font-mono',
        }}
      />
      {invalid ? <p className="px-0.5 text-[11px] text-destructive">{t('inspector.invalidName')}</p> : null}
    </div>
  );
}

function CardNameInput() {
  const { t } = useI18n();
  const card = useEditorStore(activeCardOf);
  const renameCard = useEditorStore((state) => state.renameCard);
  const activeIndex = useEditorStore((state) => state.activeCardIndex);
  const [value, setValue] = useState(card.name);
  const [invalid, setInvalid] = useState(false);
  useEffect(() => {
    setValue(card.name);
    setInvalid(false);
  }, [card.name]);
  const commit = () => {
    const next = value.trim();
    if (next === card.name) {
      setInvalid(false);
      return;
    }
    const ok = renameCard(activeIndex, next);
    if (ok) {
      setInvalid(false);
      playSound('check');
    } else {
      setInvalid(true);
      setValue(card.name);
    }
  };
  return (
    <div className="flex flex-col gap-1">
      <Input
        label={t('left.cardName')}
        value={value}
        error={invalid}
        onChange={(next) => {
          setValue(next);
          setInvalid(false);
        }}
        onBlur={commit}
        onKeyDown={(event) => {
          if (event.key === 'Enter' && !event.nativeEvent.isComposing) {
            event.preventDefault();
            (event.target as HTMLInputElement).blur();
          }
          event.stopPropagation();
        }}
        className="gap-1"
        classNames={{
          root: 'gap-1',
          label: 'px-0.5 text-[11px] font-normal text-muted-foreground',
          field: 'h-8 rounded-lg',
          input: 'text-xs',
        }}
      />
      {invalid ? <p className="px-0.5 text-[11px] text-destructive">{t('inspector.invalidName')}</p> : null}
    </div>
  );
}

function CardSettingsPanel() {
  const { t } = useI18n();
  const project = useEditorStore(activeProjectOf);
  const card = useEditorStore(activeCardOf);
  const updateCardSettings = useEditorStore((state) => state.updateCardSettings);
  const previewTheme = useEditorStore((state) => state.previewTheme);
  const setPreviewTheme = useEditorStore((state) => state.setPreviewTheme);
  const duration = card.timeline?.duration ?? 3;
  const loop = card.timeline?.loop ?? false;

  return (
    <div className="flex flex-col">
      <Section title={t('inspector.layout')}>
        <p className="text-xs leading-relaxed text-muted-foreground">{t('inspector.noSelection')}</p>
        <CardNameInput />
        <div className="grid grid-cols-2 gap-2">
          <NumberField
            label={t('inspector.w')}
            value={card.canvas.width}
            min={64}
            max={4096}
            step={1}
            onCommit={(value) => updateCardSettings({ canvas: { width: value } }, `canvas-w:${card.name}`)}
          />
          <NumberField
            label={t('inspector.h')}
            value={card.canvas.height}
            min={64}
            max={4096}
            step={1}
            onCommit={(value) => updateCardSettings({ canvas: { height: value } }, `canvas-h:${card.name}`)}
          />
        </div>
        <SelectField
          label={t('inspector.background')}
          value={card.canvas.background ?? 'bg'}
          options={['bg', 'card', 'surface', 'dusk', 'ink', 'paper']}
          onValueChange={(value) => updateCardSettings({ canvas: { background: value } })}
        />
        <SelectField
          label={t('topbar.theme')}
          value={previewTheme}
          options={['dusk', 'paper']}
          onValueChange={(value) => {
            if (value === 'dusk' || value === 'paper') {
              setPreviewTheme(value);
              playSound('toggleOn');
            }
          }}
        />
        <NumberField
          label={t('inspector.radius')}
          value={card.canvas.radius ?? 14}
          min={0}
          max={200}
          step={1}
          onCommit={(value) => updateCardSettings({ canvas: { radius: value } }, `canvas-r:${card.name}`)}
        />
        <SelectField
          label={t('inspector.fontMode')}
          value={card.export?.fonts ?? 'embedded'}
          options={['embedded', 'system']}
          onValueChange={(value) => {
            if (value === 'embedded' || value === 'system') {
              updateCardSettings({ export: { fonts: value } });
              playSound('select');
            }
          }}
        />
        <p className="text-[11px] leading-relaxed text-muted-foreground">{t('inspector.fontModeHint')}</p>
      </Section>
      <Section title={t('timeline.title')}>
        <div className="grid grid-cols-2 gap-2">
          <NumberField
            label={t('timeline.duration')}
            value={duration}
            min={0.1}
            max={120}
            step={0.1}
            onCommit={(value) => updateCardSettings({ timeline: { duration: value } }, `timeline-d:${card.name}`)}
          />
          <div className="flex items-end pb-1">
            <Switch
              checked={loop}
              onCheckedChange={(checked) => updateCardSettings({ timeline: { loop: checked } })}
              label={t('timeline.loop')}
            />
          </div>
        </div>
      </Section>
      <Section title={t('status.snapshot')} defaultOpen={false}>
        <dl className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-1 text-[11px]">
          <dt className="text-muted-foreground">{t('inspector.handle')}</dt>
          <dd className="n-mono truncate text-foreground">@{project.github.username}</dd>
          <dt className="text-muted-foreground">{t('inspector.updated')}</dt>
          <dd className="n-mono text-foreground">{project.github.snapshot.fetchedAt.slice(0, 10)}</dd>
          <dt className="text-muted-foreground">{t('inspector.count')}</dt>
          <dd className="n-mono text-foreground">
            {project.github.snapshot.repos.length} repos · {project.github.snapshot.contributions.days.length} days
          </dd>
        </dl>
      </Section>
    </div>
  );
}

function MultiSelectionPanel({ layers }: { layers: Layer[] }) {
  const { t } = useI18n();
  const selectedIds = useEditorStore((state) => state.selectedLayerIds);
  const setSelectionPosition = useEditorStore((state) => state.setSelectionPosition);
  const setSelectionOpacity = useEditorStore((state) => state.setSelectionOpacity);
  const alignSelection = useEditorStore((state) => state.alignSelection);
  const distributeSelection = useEditorStore((state) => state.distributeSelection);
  const duplicateLayers = useEditorStore((state) => state.duplicateLayers);
  const deleteLayers = useEditorStore((state) => state.deleteLayers);
  const bounds = useMemo(() => selectionBounds(layers), [layers]);
  const first = layers[0];
  const opacity = first ? first.opacity ?? 1 : 1;

  const alignButtons: Array<{ edge: Parameters<typeof alignSelection>[0]; label: string; icon: React.ReactNode }> = [
    { edge: 'left', label: t('stage.alignLeft'), icon: <AlignStartVertical className="size-4" aria-hidden="true" /> },
    { edge: 'centerX', label: t('stage.alignCenterX'), icon: <AlignCenterVertical className="size-4" aria-hidden="true" /> },
    { edge: 'right', label: t('stage.alignRight'), icon: <AlignEndVertical className="size-4" aria-hidden="true" /> },
    { edge: 'top', label: t('stage.alignTop'), icon: <AlignStartHorizontal className="size-4" aria-hidden="true" /> },
    { edge: 'centerY', label: t('stage.alignCenterY'), icon: <AlignCenterHorizontal className="size-4" aria-hidden="true" /> },
    { edge: 'bottom', label: t('stage.alignBottom'), icon: <AlignEndHorizontal className="size-4" aria-hidden="true" /> },
  ];

  return (
    <div className="flex flex-col">
      <Section title={t('inspector.layout')}>
        <p className="text-xs leading-relaxed text-muted-foreground">{t('inspector.multiSelection', { count: layers.length })}</p>
        <div className="grid grid-cols-2 gap-2">
          <NumberField
            label={t('inspector.x')}
            value={bounds.x}
            onCommit={(value) => setSelectionPosition(value, bounds.y)}
          />
          <NumberField
            label={t('inspector.y')}
            value={bounds.y}
            onCommit={(value) => setSelectionPosition(bounds.x, value)}
          />
        </div>
        <p className="text-[11px] leading-relaxed text-muted-foreground">{t('inspector.geometryForMulti')}</p>
        <div className="flex flex-col gap-1.5">
          <div className="flex items-center justify-between text-[11px] text-muted-foreground">
            <span>{t('inspector.opacity')}</span>
            <span className="n-mono">{Math.round(opacity * 100)}%</span>
          </div>
          <RangeSlider
            min={0}
            max={100}
            step={1}
            value={Math.round(opacity * 100)}
            showTicks={false}
            aria-label={t('inspector.opacity')}
            formatValueText={(value) => `${value}%`}
            onValueChange={(value) => setSelectionOpacity(value / 100)}
          />
        </div>
        <div className="flex flex-col gap-1.5">
          <span className="text-[11px] text-muted-foreground">{t('stage.toolbar')}</span>
          <div className="flex flex-wrap gap-0.5 rounded-lg border border-border bg-card/60 p-1">
            {alignButtons.map((item) => (
              <IconButton
                key={item.edge}
                label={item.label}
                size="sm"
                onClick={() => {
                  alignSelection(item.edge);
                  playSound('drop');
                }}
              >
                {item.icon}
              </IconButton>
            ))}
            <IconButton
              label={t('stage.distributeX')}
              size="sm"
              disabled={layers.length < 3}
              onClick={() => {
                distributeSelection('x');
                playSound('drop');
              }}
            >
              <AlignHorizontalDistributeCenter className="size-4" aria-hidden="true" />
            </IconButton>
            <IconButton
              label={t('stage.distributeY')}
              size="sm"
              disabled={layers.length < 3}
              onClick={() => {
                distributeSelection('y');
                playSound('drop');
              }}
            >
              <AlignVerticalDistributeCenter className="size-4" aria-hidden="true" />
            </IconButton>
          </div>
        </div>
        <div className="flex gap-1.5">
          <Button
            variant="secondary"
            size="sm"
            className="h-8 flex-1"
            onClick={() => {
              const created = duplicateLayers(selectedIds);
              if (created.length > 0) {
                playSound('copy');
                showUndoToast(t('toast.duplicated', { count: created.length }));
              }
            }}
          >
            <Copy className="size-3.5" aria-hidden="true" />
            {t('stage.duplicate')}
          </Button>
          <Button
            variant="ghost"
            size="sm"
            className="h-8 flex-1 text-destructive"
            onClick={() => {
              const count = deleteLayers(selectedIds);
              if (count > 0) {
                playSound('delete');
                showUndoToast(t('toast.deletedLayers', { count }));
              }
            }}
          >
            <Trash className="size-3.5" aria-hidden="true" />
            {t('stage.delete')}
          </Button>
        </div>
      </Section>
    </div>
  );
}

function MotionPathEditor({ layer }: { layer: Layer }) {
  const { t } = useI18n();
  const card = useEditorStore(activeCardOf);
  const setLayerPath = useEditorStore((state) => state.setLayerPath);
  const duration = card.timeline?.duration ?? 3;
  const points = layer.motion?.path?.points ?? [];
  const update = (next: typeof points) => setLayerPath(layer.id, { points: next });
  if (points.length < 2) {
    return (
      <Button
        variant="secondary"
        size="sm"
        className="h-8 w-full text-[11px]"
        onClick={() =>
          setLayerPath(layer.id, {
            points: [
              { t: 0, x: 0, y: 0, ease: 'ease-out' },
              { t: Math.min(duration, 1), x: 60, y: -24 },
            ],
          })
        }
      >
        {t('timeline.addPath')}
      </Button>
    );
  }
  return (
    <div className="flex flex-col gap-2 rounded-lg border border-border bg-card/50 p-2" data-testid="motion-path-editor">
      <div className="flex items-center justify-between gap-2">
        <span className="text-[11px] font-medium text-foreground">{t('timeline.motionPath')}</span>
        <Button variant="ghost" size="sm" className="h-7 px-2 text-[10px]" onClick={() => setLayerPath(layer.id, null)}>
          {t('timeline.removePath')}
        </Button>
      </div>
      {points.map((point, index) => (
        <div key={index} className="flex flex-col gap-1 rounded-md border border-border/70 p-1.5">
          <div className="flex items-center justify-between text-[10px] text-muted-foreground">
            <span>{t('timeline.pathPoint', { index: index + 1 })}</span>
            <IconButton
              label={t('timeline.removePoint')}
              size="sm"
              tone="danger"
              disabled={points.length <= 2}
              onClick={() => update(points.filter((_, itemIndex) => itemIndex !== index))}
            >
              <Trash className="size-3.5" aria-hidden="true" />
            </IconButton>
          </div>
          <div className="grid grid-cols-3 gap-1">
            <NumberField
              label={t('timeline.pathTime')}
              value={point.t}
              min={0}
              max={duration}
              step={0.05}
              onCommit={(value) => update(points.map((item, itemIndex) => (itemIndex === index ? { ...item, t: Math.min(duration, Math.max(0, value)) } : item)))}
            />
            <NumberField
              label="X"
              value={point.x}
              step={1}
              onCommit={(value) => update(points.map((item, itemIndex) => (itemIndex === index ? { ...item, x: value } : item)))}
            />
            <NumberField
              label="Y"
              value={point.y}
              step={1}
              onCommit={(value) => update(points.map((item, itemIndex) => (itemIndex === index ? { ...item, y: value } : item)))}
            />
          </div>
          <Select
            value={point.ease ?? 'linear'}
            onValueChange={(value) =>
              update(
                points.map((item, itemIndex) =>
                  itemIndex === index ? { ...item, ...(value === 'linear' ? { ease: undefined } : { ease: value as Easing }) } : item,
                ),
              )
            }
          >
            <SelectTrigger className="h-7 w-full rounded-md text-[10px]" aria-label={t('timeline.easing')}>
              <SelectValue placeholder={t('easing.linear')} />
            </SelectTrigger>
            <SelectContent>
              {EASING_OPTIONS.map((option) => (
                <SelectItem key={option.value} value={option.value}>
                  {t(option.labelKey)}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      ))}
      <Button
        variant="secondary"
        size="sm"
        className="h-7 text-[10px]"
        onClick={() => {
          const last = points[points.length - 1]!;
          update([...points, { t: Math.min(duration, last.t + 0.5), x: last.x + 30, y: last.y - 12 }]);
        }}
      >
        {t('timeline.addPoint')}
      </Button>
    </div>
  );
}

function SingleLayerInspector({ layer }: { layer: Layer }) {
  const { t } = useI18n();
  const project = useEditorStore(activeProjectOf);
  const card = useEditorStore(activeCardOf);
  const updateLayer = useEditorStore((state) => state.updateLayer);
  const updateLayerProps = useEditorStore((state) => state.updateLayerProps);
  const setLayerBind = useEditorStore((state) => state.setLayerBind);
  const toggleLayerHidden = useEditorStore((state) => state.toggleLayerHidden);
  const toggleLayersLock = useEditorStore((state) => state.toggleLayersLock);

  const ui = layerUiStateOf(project, card.name, layer.id);
  const props = layer.props as Record<string, unknown>;
  const binds = layer.bind ?? {};
  const fields = FIELD_DEFS[layer.type] ?? [];
  const contentFields = fields.filter((field) => field.section === 'content');
  const styleFields = fields.filter((field) => field.section === 'style');
  const bindable = BINDABLE_PROPS[layer.type] ?? [];
  const tracks = layer.motion?.tracks ?? [];

  const commitProp = (key: string, value: unknown) => {
    updateLayerProps(layer.id, { [key]: value }, `prop:${layer.id}:${key}`);
  };

  const renderField = (field: FieldDef) => {
    const boundPath = binds[field.key];
    const bound = Boolean(boundPath);
    const raw = fieldValue(props, field.key);
    const label = labelFor(t, field);

    if (field.kind === 'number') {
      const value = typeof raw === 'number' ? raw : typeof raw === 'string' && raw.trim() !== '' && Number.isFinite(Number(raw)) ? Number(raw) : keyDefaultNumber(field.key, field.min);
      return (
        <div key={field.key} className="relative">
          <NumberField
            label={bound ? `${label} → ${boundPath}` : label}
            value={value}
            min={field.min}
            max={field.max}
            step={field.step}
            disabled={bound}
            onCommit={(next) => {
              let clamped = next;
              if (field.min !== undefined) clamped = Math.max(field.min, clamped);
              if (field.max !== undefined) clamped = Math.min(field.max, clamped);
              commitProp(field.key, clamped);
            }}
          />
        </div>
      );
    }

    if (field.kind === 'switch') {
      const checked = raw === true || raw === 'true';
      return (
        <div key={field.key} className={cn(bound && 'opacity-60')}>
          <Switch
            checked={bound ? false : checked}
            disabled={bound}
            onCheckedChange={(next) => {
              commitProp(field.key, next);
              playSound(next ? 'toggleOn' : 'toggleOff');
            }}
            label={bound ? `${label} → ${boundPath}` : label}
          />
        </div>
      );
    }

    if (field.kind === 'select') {
      const value = typeof raw === 'string' && field.options.includes(raw) ? raw : field.options[0]!;
      return (
        <SelectField
          key={field.key}
          label={bound ? `${label} → ${boundPath}` : label}
          value={value}
          options={field.options}
          disabled={bound}
          onValueChange={(next) => commitProp(field.key, next)}
        />
      );
    }

    const value = Array.isArray(raw) ? raw.join(', ') : typeof raw === 'string' ? raw : raw === undefined || raw === null ? '' : String(raw);
    const isTextarea = field.kind === 'textarea' || (field.kind === 'text' && (field.key === 'ascii' || field.key === 'bio'));
    return (
      <TextField
        key={field.key}
        label={bound ? `${label} → ${boundPath}` : label}
        value={bound ? '' : value}
        placeholder={bound ? boundPath : field.placeholder}
        disabled={bound}
        multiline={field.kind === 'textarea' || isTextarea}
        onChange={(next) => {
          if (field.key === 'seed' && next.trim() !== '' && /^-?\d+$/.test(next.trim())) commitProp(field.key, Number(next.trim()));
          else if (field.key === 'values') {
            const numbers = next
              .split(/[\s,]+/)
              .map((part) => Number(part))
              .filter((number) => Number.isFinite(number));
            commitProp(field.key, numbers);
          } else commitProp(field.key, next);
        }}
      />
    );
  };

  return (
    <div className="flex flex-col">
      <div className="flex flex-col gap-2.5 border-b border-border px-4 py-3">
        <LayerNameInput layer={layer} />
        <div className="flex items-center justify-between gap-3">
          <Switch
            checked={ui.hidden !== true}
            onCheckedChange={() => {
              const hidden = toggleLayerHidden(layer.id);
              playSound(hidden ? 'toggleOff' : 'toggleOn');
            }}
            label={t('inspector.visible')}
          />
          <Switch
            checked={ui.locked === true}
            onCheckedChange={() => {
              const locked = toggleLayersLock([layer.id]);
              playSound(locked ? 'toggleOn' : 'toggleOff');
            }}
            label={t('inspector.locked')}
          />
        </div>
      </div>

      <Section title={t('inspector.layout')}>
        <div className="grid grid-cols-2 gap-2">
          <NumberField
            label={t('inspector.x')}
            value={layer.x}
            step={1}
            onCommit={(value) => updateLayer(layer.id, { x: value }, `layout:${layer.id}:x`)}
          />
          <NumberField
            label={t('inspector.y')}
            value={layer.y}
            step={1}
            onCommit={(value) => updateLayer(layer.id, { y: value }, `layout:${layer.id}:y`)}
          />
          <NumberField
            label={t('inspector.w')}
            value={layer.w}
            min={4}
            step={1}
            onCommit={(value) => updateLayer(layer.id, { w: value }, `layout:${layer.id}:w`)}
          />
          <NumberField
            label={t('inspector.h')}
            value={layer.h}
            min={4}
            step={1}
            onCommit={(value) => updateLayer(layer.id, { h: value }, `layout:${layer.id}:h`)}
          />
          <NumberField
            label={t('inspector.rotation')}
            value={layer.rotate ?? 0}
            min={-180}
            max={180}
            step={1}
            onCommit={(value) => updateLayer(layer.id, { rotate: value }, `layout:${layer.id}:rotate`)}
          />
          <NumberField
            label={t('inspector.z')}
            value={layer.z ?? 0}
            min={-999}
            max={999}
            step={1}
            onCommit={(value) => updateLayer(layer.id, { z: Math.round(value) }, `layout:${layer.id}:z`)}
          />
        </div>
        <div className="flex flex-col gap-1.5">
          <div className="flex items-center justify-between text-[11px] text-muted-foreground">
            <span>{t('inspector.opacity')}</span>
            <span className="n-mono">{Math.round((layer.opacity ?? 1) * 100)}%</span>
          </div>
          <RangeSlider
            min={0}
            max={100}
            step={1}
            value={Math.round((layer.opacity ?? 1) * 100)}
            showTicks={false}
            aria-label={t('inspector.opacity')}
            formatValueText={(value) => `${value}%`}
            onValueChange={(value) => updateLayer(layer.id, { opacity: value / 100 }, `layout:${layer.id}:opacity`)}
          />
        </div>
      </Section>

      {contentFields.length > 0 ? <Section title={t('inspector.content')}>{contentFields.map(renderField)}</Section> : null}
      {styleFields.length > 0 ? <Section title={t('inspector.style')}>{styleFields.map(renderField)}</Section> : null}

      {bindable.length > 0 ? (
        <Section title={t('inspector.data')} defaultOpen={false}>
          <datalist id="nocturne-binding-suggestions">
            {BINDING_SUGGESTIONS.map((path) => (
              <option key={path} value={path} />
            ))}
          </datalist>
          {bindable.map((prop) => {
            const labelKey = PROP_LABEL_KEYS[prop];
            const label = labelKey ? t(labelKey) : prop;
            const boundPath = binds[prop] ?? '';
            return (
              <TextField
                key={prop}
                label={boundPath ? `${label} · ${t('status.bound')}` : label}
                value={boundPath}
                placeholder={t('inspector.bindingPlaceholder')}
                list="nocturne-binding-suggestions"
                onChange={(next) => setLayerBind(layer.id, prop, next.trim() === '' ? null : next)}
              />
            );
          })}
          <p className="text-[11px] leading-relaxed text-muted-foreground">{t('inspector.bindingNotAvailable')}</p>
        </Section>
      ) : null}

      <Section title={t('inspector.motion')} defaultOpen={false}>
        <p className="text-[11px] leading-relaxed text-muted-foreground">{t('inspector.motionHint')}</p>
        <MotionPathEditor layer={layer} />
        {tracks.length === 0 ? (
          <p className="text-[11px] text-muted-foreground">{t('timeline.noTracks')}</p>
        ) : (
          <div className="flex flex-wrap gap-1">
            {tracks.map((track) => (
              <span key={track.property} className="n-mono rounded-full border border-border bg-card/70 px-2 py-0.5 text-[10px] text-foreground">
                {track.property} · {track.keys.length}
              </span>
            ))}
          </div>
        )}
      </Section>
    </div>
  );
}

function keyDefaultNumber(key: string, fallback?: number): number {
  if (key === 'opacity') return 1;
  if (key === 'count') return 5;
  if (key === 'size') return 40;
  if (key === 'weight') return 500;
  if (key === 'lineHeight') return 1.2;
  if (key === 'maxLines') return 2;
  if (key === 'radius') return 14;
  if (key === 'weeks') return 26;
  if (key === 'strokeWidth') return 2;
  if (key === 'max') return 100;
  return fallback ?? 0;
}

export function Inspector() {
  const { t } = useI18n();
  const card = useEditorStore(activeCardOf);
  const selectedIds = useEditorStore((state) => state.selectedLayerIds);
  const activeIndex = useEditorStore((state) => state.activeCardIndex);
  const visibleSelected = useMemo(
    () => card.layers.filter((layer) => selectedIds.includes(layer.id)),
    [card.layers, selectedIds],
  );

  return (
    <aside className="flex h-full min-h-0 w-full flex-col border-l border-border bg-background" data-testid="inspector" aria-label={t('inspector.title')}>
      <div className="flex items-center justify-between gap-2 border-b border-border px-4 py-2.5">
        <h2 className="text-xs font-semibold uppercase tracking-[0.14em] text-muted-foreground">{t('inspector.title')}</h2>
        <span className="n-mono max-w-[55%] truncate text-[10px] text-muted-foreground" title={card.name}>
          {card.name}
        </span>
      </div>
      <div className="border-b border-border px-4 py-2">
        <Breadcrumb>
          <BreadcrumbList>
            <BreadcrumbItem>
              <BreadcrumbPage>{t('topbar.project')}</BreadcrumbPage>
            </BreadcrumbItem>
            <BreadcrumbSeparator />
            <BreadcrumbItem>
              <BreadcrumbPage>{card.name}</BreadcrumbPage>
            </BreadcrumbItem>
            <BreadcrumbSeparator />
            <BreadcrumbItem>
              <BreadcrumbPage>
                {visibleSelected.length === 0
                  ? t('left.cards')
                  : visibleSelected.length === 1
                    ? t(`blocks.${visibleSelected[0]!.type}`)
                    : t('layers.selected', { count: visibleSelected.length })}
              </BreadcrumbPage>
            </BreadcrumbItem>
          </BreadcrumbList>
        </Breadcrumb>
      </div>
      <div className="n-scroll min-h-0 flex-1 overflow-y-auto">
        {visibleSelected.length === 0 ? (
          <CardSettingsPanel />
        ) : visibleSelected.length === 1 ? (
          <SingleLayerInspector key={`${card.name}:${visibleSelected[0]!.id}`} layer={visibleSelected[0]!} />
        ) : (
          <MultiSelectionPanel layers={visibleSelected} />
        )}
        <div className="px-4 py-3 text-[10px] text-muted-foreground">
          <span className="n-mono">{activeIndex + 1}</span> / {card.layers.length} layers · {Math.round(card.canvas.width)} × {Math.round(card.canvas.height)}
        </div>
      </div>
    </aside>
  );
}
