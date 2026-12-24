import { escapeXml, formatNumber, wrapText } from '../text.js';
import { FONT_STACKS } from '../tokens.js';
import type { PanelLayer } from '../types.js';
import { resolveColor, type BlockContext } from './context.js';

export function renderPanel(layer: PanelLayer, context: BlockContext): string {
  const { props } = layer;
  const { theme } = context;
  const variant = props.variant ?? 'soft';
  const radius = props.radius ?? 14;
  const stroke = theme.color('border');
  let fill = theme.color('surface');
  if (variant === 'outline') fill = 'none';
  else if (variant === 'solid') fill = resolveColor(theme, props.color, 'surfaceRaised');
  const rect = `<rect x="0.5" y="0.5" width="${formatNumber(Math.max(0, layer.w - 1))}" height="${formatNumber(Math.max(0, layer.h - 1))}" rx="${formatNumber(radius)}" fill="${escapeXml(fill)}" stroke="${escapeXml(variant === 'outline' ? theme.color('rule') : stroke)}" stroke-width="1"/>`;

  const parts: string[] = [rect];
  const padding = 22;
  const contentWidth = Math.max(10, layer.w - padding * 2);
  let cursorY = padding;
  const eyebrow = props.eyebrow?.trim();
  const title = props.title?.trim();
  const caption = props.caption?.trim();

  if (eyebrow) {
    parts.push(
      `<text x="${padding}" y="${formatNumber(cursorY + 10)}" font-family="${escapeXml(FONT_STACKS.mono)}" font-size="10" font-weight="500" letter-spacing="1.6" fill="${escapeXml(theme.color('accent'))}">${escapeXml(eyebrow.toUpperCase())}</text>`,
    );
    cursorY += 22;
  }
  if (title) {
    const titleSize = 26;
    const lines = wrapText(title, { maxWidth: contentWidth, fontSize: titleSize, font: 'display', maxLines: 2 });
    const titleColor = context.useCurrentColor ? 'currentColor' : theme.color('text');
    for (let index = 0; index < lines.length; index += 1) {
      parts.push(
        `<text x="${padding}" y="${formatNumber(cursorY + titleSize * 0.84 + index * titleSize * 1.14)}" font-family="${escapeXml(FONT_STACKS.display)}" font-size="${titleSize}" font-weight="500" fill="${escapeXml(titleColor)}">${escapeXml(lines[index]!)}</text>`,
      );
    }
    cursorY += lines.length * titleSize * 1.14 + 8;
  }
  if (caption) {
    const captionSize = 14;
    const lineHeight = 21;
    const lines = wrapText(caption, {
      maxWidth: contentWidth,
      fontSize: captionSize,
      font: 'sans',
      maxLines: Math.max(1, Math.floor((layer.h - cursorY - padding) / lineHeight)),
    });
    for (let index = 0; index < lines.length; index += 1) {
      parts.push(
        `<text x="${padding}" y="${formatNumber(cursorY + captionSize * 0.82 + index * lineHeight)}" font-family="${escapeXml(FONT_STACKS.sans)}" font-size="${captionSize}" fill="${escapeXml(theme.color('muted'))}">${escapeXml(lines[index]!)}</text>`,
      );
    }
  }
  return parts.join('');
}
