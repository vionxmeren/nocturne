import { escapeXml, formatNumber } from '../text.js';
import { FONT_STACKS } from '../tokens.js';
import type { GroupLayer } from '../types.js';
import { resolveColor, type BlockContext } from './context.js';

export function renderGroup(layer: GroupLayer, context: BlockContext): string {
  const { props } = layer;
  const { theme } = context;
  const variant = props.variant ?? 'plain';
  if (variant === 'plain') return '';
  const radius = props.radius ?? 14;
  const stroke = resolveColor(theme, props.color, 'rule');
  const fill = variant === 'panel' ? theme.color('surface') : 'none';
  const parts: string[] = [
    `<rect x="0.5" y="0.5" width="${formatNumber(Math.max(0, layer.w - 1))}" height="${formatNumber(Math.max(0, layer.h - 1))}" rx="${formatNumber(radius)}" fill="${escapeXml(fill)}" stroke="${escapeXml(stroke)}" stroke-width="1"/>`,
  ];
  const label = props.label?.trim();
  if (label) {
    parts.push(
      `<text x="14" y="19" font-family="${escapeXml(FONT_STACKS.mono)}" font-size="10" font-weight="500" letter-spacing="1.4" fill="${escapeXml(theme.color('accent'))}">${escapeXml(label.toUpperCase())}</text>`,
    );
  }
  return parts.join('');
}
