import { escapeXml, estimateTextWidth, formatNumber } from '../text.js';
import { FONT_STACKS } from '../tokens.js';
import type { BadgeLayer } from '../types.js';
import { resolveColor, type BlockContext } from './context.js';

const BADGE_FONT_SIZE = 11;
const BADGE_TRACKING = 0.09;

function measureBadgeLabel(value: string): number {
  return estimateTextWidth(value, BADGE_FONT_SIZE, 'mono') + value.length * BADGE_TRACKING * BADGE_FONT_SIZE;
}

function fitBadgeLabel(value: string, maxWidth: number): string {
  if (measureBadgeLabel(value) <= maxWidth) return value;
  let trimmed = value;
  while (trimmed.length > 0 && measureBadgeLabel(`${trimmed.trimEnd()}…`) > maxWidth) {
    trimmed = trimmed.slice(0, -1);
  }
  const fitted = trimmed.trimEnd();
  return fitted ? `${fitted}…` : '…';
}

export function renderBadge(layer: BadgeLayer, context: BlockContext): string {
  const { props } = layer;
  const { theme } = context;
  const label = (props.label ?? '').trim();
  if (!label) return '';
  const upper = label.toUpperCase();
  const padding = 13;
  const dot = props.dot === true;
  const fullWidth = measureBadgeLabel(upper) + padding * 2 + (dot ? 11 : 0);
  const width = Math.min(layer.w, fullWidth);
  const textX = padding + (dot ? 11 : 0);
  const text = fitBadgeLabel(upper, Math.max(0, layer.w - textX - padding));
  const height = 26;
  const top = Math.max(0, (layer.h - height) / 2);
  const fill = resolveColor(theme, props.background, 'surface');
  const stroke = resolveColor(theme, props.color, 'border');
  const textColor = resolveColor(theme, props.color, 'text');
  const parts: string[] = [
    `<rect x="0.5" y="${formatNumber(top + 0.5)}" width="${formatNumber(Math.max(0, width - 1))}" height="${height - 1}" rx="${height / 2 - 0.5}" fill="${escapeXml(fill)}" stroke="${escapeXml(stroke)}" stroke-width="1"/>`,
  ];
  if (dot) {
    parts.push(`<circle cx="${formatNumber(padding + 2.5)}" cy="${formatNumber(top + height / 2)}" r="3" fill="${escapeXml(theme.color('accent'))}"/>`);
  }
  parts.push(
    `<text x="${formatNumber(textX)}" y="${formatNumber(top + height / 2 + 3.8)}" font-family="${escapeXml(FONT_STACKS.mono)}" font-size="${BADGE_FONT_SIZE}" font-weight="500" letter-spacing="0.9" fill="${escapeXml(textColor)}">${escapeXml(text)}</text>`,
  );
  return parts.join('');
}
