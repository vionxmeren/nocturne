import { escapeXml, estimateTextWidth, formatNumber } from '../text.js';
import { FONT_STACKS } from '../tokens.js';
import type { DividerLayer } from '../types.js';
import { resolveColor, type BlockContext } from './context.js';

export function renderDivider(layer: DividerLayer, context: BlockContext): string {
  const color = resolveColor(context.theme, layer.props.color, 'rule');
  const y = layer.h / 2;
  const label = layer.props.label?.trim();
  if (!label) {
    return `<line x1="0" y1="${formatNumber(y)}" x2="${formatNumber(layer.w)}" y2="${formatNumber(y)}" stroke="${escapeXml(color)}" stroke-width="1"/>`;
  }
  const upper = label.toUpperCase();
  const fontSize = 10;
  const labelWidth = estimateTextWidth(upper, fontSize, 'mono') + fontSize * 0.08 * upper.length;
  const center = layer.w / 2;
  const gap = 12;
  const leftEnd = Math.max(0, center - labelWidth / 2 - gap);
  const rightStart = Math.min(layer.w, center + labelWidth / 2 + gap);
  const plateWidth = labelWidth + 16;
  return [
    `<g>`,
    `<line x1="0" y1="${formatNumber(y)}" x2="${formatNumber(leftEnd)}" y2="${formatNumber(y)}" stroke="${escapeXml(color)}" stroke-width="1"/>`,
    `<line x1="${formatNumber(rightStart)}" y1="${formatNumber(y)}" x2="${formatNumber(layer.w)}" y2="${formatNumber(y)}" stroke="${escapeXml(color)}" stroke-width="1"/>`,
    `<rect x="${formatNumber(center - plateWidth / 2)}" y="${formatNumber(y - 9)}" width="${formatNumber(plateWidth)}" height="18" fill="${escapeXml(context.theme.color('card'))}"/>`,
    `<text x="${formatNumber(center)}" y="${formatNumber(y + 3.5)}" text-anchor="middle" font-family="${escapeXml(FONT_STACKS.mono)}" font-size="${fontSize}" font-weight="500" letter-spacing="0.16em" fill="${escapeXml(context.theme.color('muted'))}">${escapeXml(upper)}</text>`,
    `</g>`,
  ].join('');
}
