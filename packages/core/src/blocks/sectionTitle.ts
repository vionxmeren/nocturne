import { escapeXml, estimateTextWidth, formatNumber } from '../text.js';
import { FONT_STACKS } from '../tokens.js';
import type { SectionTitleLayer } from '../types.js';
import { resolveColor, type BlockContext } from './context.js';

export function renderSectionTitle(layer: SectionTitleLayer, context: BlockContext): string {
  const { props } = layer;
  const { theme } = context;
  const align = props.align ?? 'start';
  const index = props.index?.trim();
  const title = props.title.trim();
  const accent = props.accent?.trim();
  const subtitle = props.subtitle?.trim();
  const titleColor = context.useCurrentColor ? 'currentColor' : resolveColor(theme, props.color, 'text');

  const indexSize = 11;
  const indexWidth = index ? estimateTextWidth(index, indexSize, 'mono') + indexSize * 0.14 * index.length + 14 : 0;
  const fullText = accent ? `${title} ${accent}` : title;
  let size = 34;
  const available = Math.max(40, layer.w - indexWidth - (subtitle ? estimateTextWidth(subtitle, 11, 'mono') + 30 : 0));
  const estimate = estimateTextWidth(fullText, size, 'display');
  if (estimate > available) size = Math.max(18, size * (available / estimate));
  const fullWidth = estimateTextWidth(fullText, size, 'display') + indexWidth;
  const startX = align === 'center' ? Math.max(0, (layer.w - fullWidth) / 2) : align === 'end' ? Math.max(0, layer.w - fullWidth) : 0;
  const baseline = layer.h / 2 + size * 0.31;
  const parts: string[] = [];
  if (index) {
    parts.push(
      `<text x="${formatNumber(startX)}" y="${formatNumber(baseline - 2)}" font-family="${escapeXml(FONT_STACKS.mono)}" font-size="${indexSize}" font-weight="500" letter-spacing="1.4" fill="${escapeXml(theme.color('accent'))}">${escapeXml(index.toUpperCase())}</text>`,
    );
  }
  const titleX = startX + indexWidth;
  const spans = `<tspan>${escapeXml(title)}</tspan>${accent ? ` <tspan font-style="italic" fill="${escapeXml(context.useCurrentColor ? 'currentColor' : theme.color('accentBright'))}">${escapeXml(accent)}</tspan>` : ''}`;
  parts.push(
    `<text x="${formatNumber(titleX)}" y="${formatNumber(baseline)}" font-family="${escapeXml(FONT_STACKS.display)}" font-size="${formatNumber(size)}" font-weight="500" fill="${escapeXml(titleColor)}">${spans}</text>`,
  );
  if (subtitle) {
    parts.push(
      `<text x="${formatNumber(layer.w)}" y="${formatNumber(baseline - 3)}" text-anchor="end" font-family="${escapeXml(FONT_STACKS.mono)}" font-size="10.5" letter-spacing="1.2" fill="${escapeXml(theme.color('muted'))}">${escapeXml(subtitle.toUpperCase())}</text>`,
    );
  }
  return parts.join('');
}
