import { escapeXml, estimateTextWidth, formatNumber } from '../text.js';
import { FONT_STACKS } from '../tokens.js';
import type { BadgeLayer } from '../types.js';
import { resolveColor, type BlockContext } from './context.js';

export function renderBadge(layer: BadgeLayer, context: BlockContext): string {
  const { props } = layer;
  const { theme } = context;
  const label = (props.label ?? '').trim();
  if (!label) return '';
  const upper = label.toUpperCase();
  const fontSize = 11;
  const padding = 13;
  const dot = props.dot === true;
  const textWidth = estimateTextWidth(upper, fontSize, 'mono') + upper.length * 0.09 * fontSize;
  const width = Math.min(layer.w, textWidth + padding * 2 + (dot ? 11 : 0));
  const height = 26;
  const top = Math.max(0, (layer.h - height) / 2);
  const fill = resolveColor(theme, props.background, 'surface');
  const stroke = resolveColor(theme, props.color, 'border');
  const textColor = resolveColor(theme, props.color, 'text');
  const parts: string[] = [
    `<rect x="0.5" y="${formatNumber(top + 0.5)}" width="${formatNumber(Math.max(0, width - 1))}" height="${height - 1}" rx="${height / 2 - 0.5}" fill="${escapeXml(fill)}" stroke="${escapeXml(stroke)}" stroke-width="1"/>`,
  ];
  let textX = padding;
  if (dot) {
    parts.push(`<circle cx="${formatNumber(padding + 2.5)}" cy="${formatNumber(top + height / 2)}" r="3" fill="${escapeXml(theme.color('accent'))}"/>`);
    textX = padding + 11;
  }
  parts.push(
    `<text x="${formatNumber(textX)}" y="${formatNumber(top + height / 2 + 3.8)}" font-family="${escapeXml(FONT_STACKS.mono)}" font-size="${fontSize}" font-weight="500" letter-spacing="0.9" fill="${escapeXml(textColor)}">${escapeXml(upper)}</text>`,
  );
  return parts.join('');
}
