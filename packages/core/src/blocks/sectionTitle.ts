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
  const accentColor = context.useCurrentColor ? 'currentColor' : theme.color('accent');
  const fullText = accent ? `${title} ${accent}` : title;

  const titleSize = Math.min(44, Math.max(18, layer.h * 0.69));
  const metaSize = Math.max(9, Math.min(10.5, layer.h * 0.17));
  const metaBaseline = Math.max(11, layer.h * 0.21);
  const titleBaseline = layer.h - Math.max(9, layer.h * 0.17);
  let size = titleSize;
  const fullWidthAt = (value: number) => estimateTextWidth(fullText, value, 'display');
  const estimate = fullWidthAt(size);
  if (estimate > layer.w) size = Math.max(16, size * (layer.w / estimate));
  const fullWidth = fullWidthAt(size);
  const startX = align === 'center' ? Math.max(0, (layer.w - fullWidth) / 2) : align === 'end' ? Math.max(0, layer.w - fullWidth) : 0;
  const parts: string[] = [];

  // Top line: index, hairline rule and subtitle share one baseline like a running head.
  const indexText = index ? index.toUpperCase() : '';
  const subtitleText = subtitle ? subtitle.toUpperCase() : '';
  const indexWidth = indexText ? estimateTextWidth(indexText, metaSize, 'mono') + indexText.length * 1.4 : 0;
  const subtitleWidth = subtitleText ? estimateTextWidth(subtitleText, metaSize, 'mono') + subtitleText.length * 1.2 : 0;
  const rowStart = align === 'start' ? 0 : startX;
  const rowEnd = align === 'start' ? layer.w : startX + fullWidth;
  const ruleStart = rowStart + (indexText ? indexWidth + 10 : 0);
  const ruleEnd = rowEnd - (subtitleText ? subtitleWidth + 10 : 0);
  if (ruleEnd - ruleStart > 8) {
    const ruleY = metaBaseline - metaSize * 0.32;
    parts.push(
      `<line x1="${formatNumber(ruleStart)}" y1="${formatNumber(ruleY)}" x2="${formatNumber(ruleEnd)}" y2="${formatNumber(ruleY)}" stroke="${escapeXml(theme.color('rule'))}" stroke-width="1"/>`,
    );
  }
  if (indexText) {
    parts.push(
      `<text x="${formatNumber(rowStart)}" y="${formatNumber(metaBaseline)}" font-family="${escapeXml(FONT_STACKS.mono)}" font-size="${formatNumber(metaSize)}" font-weight="500" letter-spacing="1.4" fill="${escapeXml(accentColor)}">${escapeXml(indexText)}</text>`,
    );
  }
  if (subtitleText) {
    parts.push(
      `<text x="${formatNumber(rowEnd)}" y="${formatNumber(metaBaseline)}" text-anchor="end" font-family="${escapeXml(FONT_STACKS.mono)}" font-size="${formatNumber(metaSize)}" letter-spacing="1.2" fill="${escapeXml(theme.color('muted'))}">${escapeXml(subtitleText)}</text>`,
    );
  }

  const spans = `<tspan>${escapeXml(title)}</tspan>${accent ? ` <tspan font-style="italic" fill="${escapeXml(context.useCurrentColor ? 'currentColor' : theme.color('accentBright'))}">${escapeXml(accent)}</tspan>` : ''}`;
  parts.push(
    `<text x="${formatNumber(startX)}" y="${formatNumber(titleBaseline)}" font-family="${escapeXml(FONT_STACKS.display)}" font-size="${formatNumber(size)}" font-weight="500" fill="${escapeXml(titleColor)}">${spans}</text>`,
  );
  // The 2 px accent rule closes the divider and frames the cards below.
  parts.push(`<rect x="0" y="${formatNumber(layer.h - 2)}" width="${formatNumber(layer.w)}" height="2" fill="${escapeXml(accentColor)}"/>`);
  return parts.join('');
}
