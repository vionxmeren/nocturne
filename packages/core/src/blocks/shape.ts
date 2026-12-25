import { formatNumber } from '../text.js';
import type { ShapeLayer } from '../types.js';
import { resolveColor, type BlockContext } from './context.js';

export function renderShape(layer: ShapeLayer, context: BlockContext): string {
  const { props } = layer;
  const { theme } = context;
  const kind = props.kind ?? 'rect';
  const strokeWidth = Math.min(24, Math.max(0.5, props.strokeWidth ?? 2));
  const stroke = context.useCurrentColor ? 'currentColor' : resolveColor(theme, props.stroke, 'accent');
  const fill = context.useCurrentColor ? 'currentColor' : resolveColor(theme, props.fill, 'accent');
  const filled = props.filled !== false;
  const inset = strokeWidth / 2;
  const x = inset;
  const y = inset;
  const width = Math.max(0, layer.w - strokeWidth);
  const height = Math.max(0, layer.h - strokeWidth);
  const fillAttr = filled ? fill : 'none';

  if (kind === 'line') {
    const yLine = formatNumber(layer.h / 2);
    return `<line x1="${formatNumber(inset)}" y1="${yLine}" x2="${formatNumber(Math.max(inset, layer.w - inset))}" y2="${yLine}" stroke="${stroke}" stroke-width="${formatNumber(strokeWidth)}" stroke-linecap="round"/>`;
  }

  if (kind === 'arrow') {
    const head = Math.min(Math.max(6, layer.h * 0.42), layer.w * 0.5, strokeWidth * 5);
    const midY = layer.h / 2;
    const tipX = layer.w;
    const lineEnd = Math.max(inset, tipX - head * 0.72);
    const points = [
      `${formatNumber(tipX)},${formatNumber(midY)}`,
      `${formatNumber(tipX - head)},${formatNumber(midY - head * 0.56)}`,
      `${formatNumber(tipX - head)},${formatNumber(midY + head * 0.56)}`,
    ].join(' ');
    return [
      `<line x1="${formatNumber(inset)}" y1="${formatNumber(midY)}" x2="${formatNumber(lineEnd)}" y2="${formatNumber(midY)}" stroke="${stroke}" stroke-width="${formatNumber(strokeWidth)}" stroke-linecap="round"/>`,
      `<polygon points="${points}" fill="${stroke}"/>`,
    ].join('');
  }

  if (kind === 'ellipse') {
    return `<ellipse cx="${formatNumber(layer.w / 2)}" cy="${formatNumber(layer.h / 2)}" rx="${formatNumber(width / 2)}" ry="${formatNumber(height / 2)}" fill="${fillAttr}" stroke="${stroke}" stroke-width="${formatNumber(strokeWidth)}"/>`;
  }

  const radius = Math.min(props.radius ?? 0, width / 2, height / 2);
  return `<rect x="${formatNumber(x)}" y="${formatNumber(y)}" width="${formatNumber(width)}" height="${formatNumber(height)}" rx="${formatNumber(Math.max(0, radius))}" fill="${fillAttr}" stroke="${stroke}" stroke-width="${formatNumber(strokeWidth)}"/>`;
}
