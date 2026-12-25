import { escapeXml, formatNumber } from '../text.js';
import { FONT_STACKS } from '../tokens.js';
import type { ProgressLayer } from '../types.js';
import { resolveColor, safeIdPart, type BlockContext } from './context.js';

export function renderProgress(layer: ProgressLayer, context: BlockContext): string {
  const { props } = layer;
  const { theme, prefix } = context;
  const label = props.label?.trim() ?? '';
  const showValue = props.showValue !== false;
  const rawValue = typeof props.value === 'number' && Number.isFinite(props.value) ? props.value : 0;
  const max = typeof props.max === 'number' && Number.isFinite(props.max) && props.max > 0 ? props.max : 100;
  const ratio = Math.min(1, Math.max(0, rawValue / max));
  const valueText = props.suffix !== undefined ? `${formatNumber(rawValue)}${props.suffix}` : `${formatNumber(rawValue)} / ${formatNumber(max)}`;
  const color = context.useCurrentColor ? 'currentColor' : resolveColor(theme, props.color, 'accent');
  const track = resolveColor(theme, props.track, 'surface');
  const hasHeader = Boolean(label || showValue);
  const headerHeight = hasHeader ? 20 : 2;
  const available = Math.max(2, layer.h - headerHeight);
  const barHeight = Math.min(14, Math.max(4, available));
  const barY = hasHeader ? headerHeight : 0;
  const id = `${prefix}-${safeIdPart(layer.id)}-progress`;
  const parts: string[] = [];

  if (label) {
    parts.push(
      `<text x="0" y="13" font-family="${escapeXml(FONT_STACKS.sans)}" font-size="13" font-weight="500" fill="${escapeXml(theme.color('text'))}">${escapeXml(label)}</text>`,
    );
  }
  if (showValue) {
    parts.push(
      `<text x="${formatNumber(layer.w)}" y="13" text-anchor="end" font-family="${escapeXml(FONT_STACKS.mono)}" font-size="11" font-weight="500" letter-spacing="0.6" fill="${escapeXml(theme.color('accent'))}">${escapeXml(valueText)}</text>`,
    );
  }

  parts.push(
    `<rect x="0" y="${formatNumber(barY)}" width="${formatNumber(layer.w)}" height="${formatNumber(barHeight)}" rx="${formatNumber(barHeight / 2)}" fill="${escapeXml(track)}"/>`,
  );

  const fillWidth = Math.max(ratio > 0 ? barHeight : 0, layer.w * ratio);
  if (fillWidth > 0) {
    const animate = !context.static;
    if (animate) {
      const cls = `${id}-fill`;
      context.addCss(
        `@keyframes ${id}-fill-kf { from { transform: scaleX(0); } to { transform: scaleX(1); } }\n.${cls} { transform-box: fill-box; transform-origin: left center; animation: ${id}-fill-kf 0.8s cubic-bezier(0.2, 0.7, 0.2, 1) both; }\n@media (prefers-reduced-motion: reduce) { .${cls} { animation: none !important; transform: none !important; } }`,
      );
      parts.push(
        `<rect class="${cls}" x="0" y="${formatNumber(barY)}" width="${formatNumber(Math.min(layer.w, fillWidth))}" height="${formatNumber(barHeight)}" rx="${formatNumber(barHeight / 2)}" fill="${escapeXml(color)}"/>`,
      );
    } else {
      parts.push(
        `<rect x="0" y="${formatNumber(barY)}" width="${formatNumber(Math.min(layer.w, fillWidth))}" height="${formatNumber(barHeight)}" rx="${formatNumber(barHeight / 2)}" fill="${escapeXml(color)}"/>`,
      );
    }
  }
  return parts.join('');
}
