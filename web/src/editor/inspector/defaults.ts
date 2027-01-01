import { CANVAS_PATTERNS, ICON_LABELS, ICON_NAMES, type IconName, type Layer } from '@nocturne/core';

export type Props = Record<string, unknown>;
export type TextVariant = 'heading' | 'body' | 'mono';

/** Mirrors VARIANT_DEFAULTS in packages/core/src/blocks/text.ts. */
export const TEXT_VARIANT_DEFAULTS: Record<TextVariant, { size: number; weight: number; lineHeight: number }> = {
  heading: { size: 44, weight: 500, lineHeight: 1.12 },
  body: { size: 16, weight: 400, lineHeight: 1.5 },
  mono: { size: 13, weight: 500, lineHeight: 1.4 },
};

const pick = <T extends string>(value: unknown, allowed: readonly T[], fallback: T): T =>
  typeof value === 'string' && (allowed as readonly string[]).includes(value) ? (value as T) : fallback;

export const textVariantOf = (props: Props): TextVariant => pick(props.variant, ['heading', 'body', 'mono'], 'body');
export const linesVariantOf = (props: Props) => pick(props.variant, CANVAS_PATTERNS, 'staff');
export const avatarModeOf = (props: Props) => pick(props.mode, ['image', 'ascii'], 'image');
export const shapeKindOf = (props: Props) => pick(props.kind, ['rect', 'ellipse', 'line', 'arrow'], 'rect');
export const groupVariantOf = (props: Props) => pick(props.variant, ['plain', 'frame', 'panel'], 'plain');
export const panelVariantOf = (props: Props) => pick(props.variant, ['outline', 'soft', 'solid'], 'soft');
const iconNameOf = (props: Props): IconName => pick(props.name, ICON_NAMES, 'sparkles');

const EMPTY = '';

/**
 * The value each block renderer actually uses when the prop is absent.
 * Keep in sync with packages/core/src/blocks/*; inspector.test.tsx pins it.
 */
export function defaultPropValue(layer: Layer, key: string): unknown {
  const props = layer.props as Props;
  switch (layer.type) {
    case 'text': {
      const variant = textVariantOf(props);
      const table: Record<string, unknown> = {
        text: EMPTY,
        variant,
        ...TEXT_VARIANT_DEFAULTS[variant],
        color: variant === 'mono' ? 'muted' : 'text',
        italic: false,
        align: 'start',
      };
      return table[key];
    }
    case 'identity': {
      const table: Record<string, unknown> = { layout: 'inline' };
      return table[key] ?? EMPTY;
    }
    case 'lines': {
      const variant = linesVariantOf(props);
      const table: Record<string, unknown> = {
        variant,
        seed: layer.id,
        count: 5,
        opacity: variant === 'staff' ? 0.55 : 0.6,
        color: variant === 'staff' ? 'rule' : 'dot',
      };
      return table[key];
    }
    case 'divider':
      return key === 'color' ? 'rule' : EMPTY;
    case 'panel': {
      const variant = panelVariantOf(props);
      const table: Record<string, unknown> = { variant, radius: 14, color: 'surfaceRaised', eyebrow: EMPTY, title: EMPTY, caption: EMPTY };
      return table[key];
    }
    case 'avatar': {
      const mode = avatarModeOf(props);
      const table: Record<string, unknown> = {
        mode,
        shape: 'circle',
        color: 'accent',
        ring: false,
        statusDot: false,
        duotone: false,
        ascii: EMPTY,
        asset: EMPTY,
      };
      return table[key];
    }
    case 'stat': {
      const table: Record<string, unknown> = {
        value: 0,
        suffix: EMPTY,
        prefix: EMPTY,
        color: 'text',
        size: 56,
        eyebrow: EMPTY,
        italic: EMPTY,
        caption: EMPTY,
      };
      return table[key];
    }
    case 'tile': {
      const table: Record<string, unknown> = {
        variant: 'solid',
        color: 'accent',
        radius: 14,
        arrow: true,
        value: 0,
        suffix: EMPTY,
        index: EMPTY,
        label: EMPTY,
        blurb: EMPTY,
      };
      return table[key];
    }
    case 'bar-chart': {
      const table: Record<string, unknown> = {
        showValues: false,
        color: 'accent',
        highlightColor: 'accentBright',
        eyebrow: EMPTY,
        meta: EMPTY,
      };
      return table[key];
    }
    case 'heatmap': {
      const table: Record<string, unknown> = { weeks: 52, showLegend: true, showMonths: true, eyebrow: EMPTY, meta: EMPTY };
      return table[key];
    }
    case 'repo-card': {
      const table: Record<string, unknown> = { variant: 'soft', color: 'accent' };
      return table[key] ?? EMPTY;
    }
    case 'language-bar':
      return key === 'showLegend' ? true : EMPTY;
    case 'stats-panel':
      return key === 'color' ? 'accent' : EMPTY;
    case 'section-title': {
      const table: Record<string, unknown> = { align: 'start', color: 'text' };
      return table[key] ?? EMPTY;
    }
    case 'badge': {
      const table: Record<string, unknown> = { dot: false, color: 'text', background: 'surface', label: EMPTY };
      return table[key];
    }
    case 'group': {
      const table: Record<string, unknown> = { variant: 'plain', color: 'rule', radius: 14, label: EMPTY };
      return table[key];
    }
    case 'shape': {
      const table: Record<string, unknown> = {
        kind: 'rect',
        fill: 'accent',
        stroke: 'accent',
        strokeWidth: 2,
        radius: 0,
        filled: true,
      };
      return table[key];
    }
    case 'icon': {
      const name = iconNameOf(props);
      const table: Record<string, unknown> = {
        name,
        label: ICON_LABELS[name],
        color: 'accent',
        strokeWidth: 2,
      };
      return table[key];
    }
    case 'quote': {
      const table: Record<string, unknown> = { size: 24, color: 'text', text: EMPTY, author: EMPTY, source: EMPTY };
      return table[key];
    }
    case 'sparkline': {
      const table: Record<string, unknown> = {
        values: [],
        stroke: 'accent',
        fill: 'accent',
        strokeWidth: 2,
        showDot: true,
        eyebrow: EMPTY,
        meta: EMPTY,
      };
      return table[key];
    }
    case 'progress': {
      const table: Record<string, unknown> = {
        value: 0,
        max: 100,
        showValue: true,
        color: 'accent',
        track: 'surface',
        label: EMPTY,
        suffix: EMPTY,
      };
      return table[key];
    }
    default:
      return undefined;
  }
}

const FALSE_BY_DEFAULT = new Set(['dot', 'ring', 'statusDot', 'duotone', 'italic', 'showValues']);

/** Renderer semantics for booleans: most switches default on via `!== false`. */
export function booleanValue(layer: Layer, key: string): boolean {
  const raw = (layer.props as Props)[key];
  if (FALSE_BY_DEFAULT.has(key)) return raw === true || raw === 'true';
  if (raw === undefined || raw === null) return defaultPropValue(layer, key) === true;
  return raw !== false && raw !== 'false';
}

export function hasProp(props: Props, key: string): boolean {
  return Object.prototype.hasOwnProperty.call(props, key) && props[key] !== undefined;
}
