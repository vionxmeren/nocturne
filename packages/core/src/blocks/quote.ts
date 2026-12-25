import { escapeXml, formatNumber, wrapText } from '../text.js';
import { FONT_STACKS } from '../tokens.js';
import type { QuoteLayer } from '../types.js';
import { resolveColor, type BlockContext } from './context.js';

export function renderQuote(layer: QuoteLayer, context: BlockContext): string {
  const { props } = layer;
  const { theme } = context;
  const text = props.text.trim();
  if (!text) return '';
  const author = props.author?.trim();
  const source = props.source?.trim();
  const size = props.size ?? 24;
  const color = context.useCurrentColor ? 'currentColor' : resolveColor(theme, props.color, 'text');
  const markSize = Math.min(56, Math.max(28, size * 2));
  const showMark = layer.w >= 220;
  const textX = showMark ? Math.round(markSize * 0.72) : 0;
  const textWidth = Math.max(20, layer.w - textX);
  const attributionHeight = author || source ? (author ? 20 : 0) + (source ? 18 : 0) + 8 : 0;
  const lineHeight = size * 1.32;
  const maxLines = Math.max(1, Math.min(6, Math.floor(Math.max(lineHeight, layer.h - attributionHeight) / lineHeight)));
  const lines = wrapText(text, { maxWidth: textWidth, fontSize: size, font: 'display', maxLines });
  const parts: string[] = [];

  if (showMark) {
    parts.push(
      `<text x="0" y="${formatNumber(markSize * 0.78)}" font-family="${escapeXml(FONT_STACKS.display)}" font-size="${formatNumber(markSize)}" font-weight="500" fill="${escapeXml(theme.color('accent'))}" aria-hidden="true">&#8220;</text>`,
    );
  }

  const startBaseline = size * 0.94;
  lines.forEach((line, index) => {
    parts.push(
      `<text x="${formatNumber(textX)}" y="${formatNumber(startBaseline + index * lineHeight)}" font-family="${escapeXml(FONT_STACKS.display)}" font-size="${formatNumber(size)}" font-style="italic" fill="${escapeXml(color)}">${escapeXml(line)}</text>`,
    );
  });

  let attributionY = startBaseline + (lines.length - 1) * lineHeight + lineHeight * 0.92;
  if (author) {
    const label = author.toUpperCase();
    parts.push(
      `<text x="${formatNumber(textX)}" y="${formatNumber(attributionY)}" font-family="${escapeXml(FONT_STACKS.mono)}" font-size="10.5" font-weight="500" letter-spacing="1.4" fill="${escapeXml(theme.color('accent'))}">${escapeXml(label)}</text>`,
    );
    attributionY += 17;
  }
  if (source) {
    parts.push(
      `<text x="${formatNumber(textX)}" y="${formatNumber(attributionY)}" font-family="${escapeXml(FONT_STACKS.sans)}" font-size="12" fill="${escapeXml(theme.color('muted'))}">${escapeXml(source)}</text>`,
    );
  }
  return parts.join('');
}
