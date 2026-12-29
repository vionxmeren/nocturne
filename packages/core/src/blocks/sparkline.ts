import { escapeXml, formatNumber } from '../text.js';
import { FONT_STACKS } from '../tokens.js';
import type { SparklineLayer } from '../types.js';
import { resolveColor, safeIdPart, type BlockContext } from './context.js';

function toSparkValue(item: unknown): number | null {
  if (typeof item === 'number' && Number.isFinite(item)) return item;
  if (item && typeof item === 'object' && !Array.isArray(item)) {
    const record = item as { total?: unknown; value?: unknown };
    if (typeof record.total === 'number' && Number.isFinite(record.total)) return record.total;
    if (typeof record.value === 'number' && Number.isFinite(record.value)) return record.value;
  }
  return null;
}

export function renderSparkline(layer: SparklineLayer, context: BlockContext): string {
  const { props } = layer;
  const { theme, prefix } = context;
  // Literal series are numbers; bound series such as github.contributions.monthly
  // arrive as objects with a total or value field.
  const rawValues: unknown[] = Array.isArray(props.values) ? props.values : [];
  const values: number[] = [];
  for (const item of rawValues) {
    const value = toSparkValue(item);
    if (value !== null) values.push(value);
  }
  const stroke = context.useCurrentColor ? 'currentColor' : resolveColor(theme, props.stroke, 'accent');
  const fill = context.useCurrentColor ? 'currentColor' : resolveColor(theme, props.fill, 'accent');
  const strokeWidth = Math.min(12, Math.max(0.5, props.strokeWidth ?? 2));
  const parts: string[] = [];
  const header = Boolean(props.eyebrow || props.meta);
  const top = header ? 28 : 4;
  const bottom = 4;
  const baseline = layer.h - bottom;
  const areaHeight = Math.max(6, baseline - top);
  const id = `${prefix}-${safeIdPart(layer.id)}-spark`;

  if (props.eyebrow) {
    parts.push(
      `<text x="0" y="12" font-family="${escapeXml(FONT_STACKS.mono)}" font-size="10.5" font-weight="500" letter-spacing="1.4" fill="${escapeXml(theme.color('accent'))}">${escapeXml(props.eyebrow.toUpperCase())}</text>`,
    );
  }
  if (props.meta) {
    parts.push(
      `<text x="${formatNumber(layer.w)}" y="12" text-anchor="end" font-family="${escapeXml(FONT_STACKS.mono)}" font-size="10.5" letter-spacing="0.6" fill="${escapeXml(theme.color('muted'))}">${escapeXml(props.meta)}</text>`,
    );
  }

  if (values.length === 0) {
    parts.push(`<line x1="0" y1="${formatNumber(baseline)}" x2="${formatNumber(layer.w)}" y2="${formatNumber(baseline)}" stroke="${escapeXml(theme.color('rule'))}" stroke-width="${formatNumber(strokeWidth)}" stroke-linecap="round"/>`);
    return parts.join('');
  }

  const padX = strokeWidth / 2 + 2;
  const left = padX;
  const right = Math.max(left + 1, layer.w - padX);
  const width = right - left;
  const rawMin = Math.min(...values);
  const rawMax = Math.max(...values);
  const flat = rawMax === rawMin;
  const range = flat ? Math.max(1, Math.abs(rawMax) * 0.2) : rawMax - rawMin;
  const points = values.map((value, index) => {
    const x = values.length === 1 ? left + width / 2 : left + (index / (values.length - 1)) * width;
    const ratio = flat ? 0.5 : (value - rawMin) / range;
    const y = top + areaHeight - ratio * areaHeight;
    return [x, y] as const;
  });
  const last = points[points.length - 1]!;
  const first = points[0]!;
  const linePoints = points.map(([x, y]) => `${formatNumber(x)},${formatNumber(y)}`).join(' ');
  const areaPath = `M ${formatNumber(first[0])} ${formatNumber(baseline)} L ${points.map(([x, y]) => `${formatNumber(x)} ${formatNumber(y)}`).join(' L ')} L ${formatNumber(last[0])} ${formatNumber(baseline)} Z`;

  parts.push(`<path d="${areaPath}" fill="${escapeXml(fill)}" opacity="0.16"/>`);
  const animate = !context.static;
  if (animate) {
    const cls = `${id}-draw`;
    context.addCss(
      `@keyframes ${id}-draw-kf { from { stroke-dashoffset: 1; } to { stroke-dashoffset: 0; } }\n.${cls} { stroke-dashoffset: 1; animation: ${id}-draw-kf 0.9s ease-out both; }\n@media (prefers-reduced-motion: reduce) { .${cls} { stroke-dashoffset: 0 !important; animation: none !important; } }`,
    );
    parts.push(
      `<polyline class="${cls}" pathLength="1" stroke-dasharray="1" stroke-dashoffset="1" points="${linePoints}" fill="none" stroke="${escapeXml(stroke)}" stroke-width="${formatNumber(strokeWidth)}" stroke-linecap="round" stroke-linejoin="round"/>`,
    );
  } else {
    parts.push(
      `<polyline points="${linePoints}" fill="none" stroke="${escapeXml(stroke)}" stroke-width="${formatNumber(strokeWidth)}" stroke-linecap="round" stroke-linejoin="round"/>`,
    );
  }
  if (props.showDot !== false) {
    parts.push(`<circle cx="${formatNumber(last[0])}" cy="${formatNumber(last[1])}" r="${formatNumber(Math.max(2.5, strokeWidth * 1.4))}" fill="${escapeXml(theme.color('accentBright'))}" stroke="${escapeXml(theme.color('card'))}" stroke-width="${formatNumber(Math.max(1, strokeWidth * 0.6))}"/>`);
  }
  return parts.join('');
}
