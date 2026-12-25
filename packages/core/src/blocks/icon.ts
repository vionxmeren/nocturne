import { escapeXml, formatNumber } from '../text.js';
import type { IconLayer, IconName } from '../types.js';
import { resolveColor, type BlockContext } from './context.js';
import { ICON_LABELS, ICON_PATHS } from './iconPaths.js';

export function renderIcon(layer: IconLayer, context: BlockContext): string {
  const { props } = layer;
  const { theme } = context;
  const requested = props.name ?? 'sparkles';
  const name: IconName = requested in ICON_PATHS ? requested : 'sparkles';
  const label = (props.label ?? ICON_LABELS[name]).trim() || ICON_LABELS[name];
  const color = context.useCurrentColor ? 'currentColor' : resolveColor(theme, props.color, 'accent');
  const strokeWidth = Math.min(8, Math.max(0.5, props.strokeWidth ?? 2));
  const size = Math.max(1, Math.min(layer.w, layer.h));
  const scale = size / 24;
  const x = (layer.w - size) / 2;
  const y = (layer.h - size) / 2;
  return `<g transform="translate(${formatNumber(x)} ${formatNumber(y)}) scale(${formatNumber(scale)})" data-icon="${escapeXml(name)}" fill="none" stroke="${escapeXml(color)}" stroke-width="${formatNumber(strokeWidth)}" stroke-linecap="round" stroke-linejoin="round" role="img" aria-label="${escapeXml(label)}"><title>${escapeXml(label)}</title><path d="${ICON_PATHS[name]}"/></g>`;
}
