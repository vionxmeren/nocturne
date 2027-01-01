import { escapeXml, formatNumber } from '../text.js';
import { FONT_STACKS } from '../tokens.js';
import type { BarChartLayer } from '../types.js';
import { resolveColor, safeIdPart, type BlockContext } from './context.js';

const MONTH_LABELS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

export function shortMonthLabel(value: string | undefined): string {
  if (!value) return '';
  const match = /^\d{4}-(\d{1,2})/.exec(value);
  if (match) return MONTH_LABELS[Number(match[1]) - 1] ?? value.slice(5, 8);
  return value;
}

export function renderBarChart(layer: BarChartLayer, context: BlockContext): string {
  const { props } = layer;
  const { theme, prefix } = context;
  const color = resolveColor(theme, props.color, 'accent');
  const highlight = resolveColor(theme, props.highlightColor, 'accentBright');
  const raw = props.data ?? [];
  const items = raw.map((datum) => ({
    label: datum.label ?? shortMonthLabel(datum.month) ?? '',
    value: Number(datum.value ?? datum.total ?? 0),
    partial: datum.partial === true,
  }));
  const id = `${prefix}-${safeIdPart(layer.id)}-bars`;
  const parts: string[] = [];
  const hasHeader = Boolean(props.eyebrow || props.meta);
  const top = hasHeader ? 34 : 20;
  const bottom = 24;
  const areaHeight = Math.max(10, layer.h - top - bottom);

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
  const baseline = top + areaHeight;
  if (items.length === 0) {
    parts.push(`<line x1="0" y1="${formatNumber(baseline)}" x2="${formatNumber(layer.w)}" y2="${formatNumber(baseline)}" stroke="${escapeXml(theme.color('rule'))}" stroke-width="1"/>`);
    return parts.join('');
  }

  const maxValue = Math.max(1, ...items.map((item) => item.value));
  const maxIndex = items.findIndex((item) => item.value === maxValue);
  const column = layer.w / items.length;
  const barWidth = Math.min(20, Math.max(5, column * 0.36));
  // Quiet editorial grid: three hairline rules behind the bars and a firmer baseline.
  for (const ratio of [0.25, 0.5, 0.75]) {
    const y = baseline - areaHeight * ratio;
    parts.push(
      `<line x1="0" y1="${formatNumber(y)}" x2="${formatNumber(layer.w)}" y2="${formatNumber(y)}" stroke="${escapeXml(theme.color('rule'))}" stroke-width="1" opacity="0.55"/>`,
    );
  }
  parts.push(
    `<line x1="0" y1="${formatNumber(baseline)}" x2="${formatNumber(layer.w)}" y2="${formatNumber(baseline)}" stroke="${escapeXml(theme.color('rule'))}" stroke-width="1"/>`,
  );

  const animate = !context.static;
  if (animate) {
    const cls = `${id}-grow`;
    context.addCss(
      `@keyframes ${id}-grow-kf { from { transform: scaleY(0); } to { transform: scaleY(1); } }\n.${cls} { transform-box: fill-box; transform-origin: bottom; animation: ${id}-grow-kf 0.8s cubic-bezier(0.2, 0.7, 0.2, 1) both; }\n@media (prefers-reduced-motion: reduce) { .${cls} { animation: none !important; } }`,
    );
  }
  // Dense charts label only the peak; wide charts with a few bars label every value.
  const showAllValues = column >= 60;
  const showLabelEvery = column >= 26 ? 1 : 2;
  items.forEach((item, index) => {
    const cx = column * index + column / 2;
    const barHeight = item.value <= 0 ? 0 : Math.max(2, (item.value / maxValue) * areaHeight);
    const x = cx - barWidth / 2;
    const y = baseline - barHeight;
    const isMax = index === maxIndex && item.value > 0;
    const fill = isMax ? highlight : color;
    const opacityAttr = item.partial ? ' opacity="0.45"' : isMax ? '' : ' opacity="0.72"';
    const delay = ` style="animation-delay:${(index * 0.045).toFixed(2)}s"`;
    if (barHeight > 0) {
      parts.push(
        `<rect${animate ? ` class="${id}-grow"` : ''}${animate ? delay : ''} x="${formatNumber(x)}" y="${formatNumber(y)}" width="${formatNumber(barWidth)}" height="${formatNumber(barHeight)}" fill="${escapeXml(fill)}"${opacityAttr}/>`,
      );
    }
    if (props.showValues && item.value > 0 && (isMax || showAllValues)) {
      parts.push(
        `<text x="${formatNumber(cx)}" y="${formatNumber(y - 7)}" text-anchor="middle" font-family="${escapeXml(FONT_STACKS.mono)}" font-size="${isMax ? 11 : 10}" font-weight="${isMax ? 600 : 400}" fill="${escapeXml(isMax ? theme.color('text') : theme.color('muted'))}">${escapeXml(String(item.value))}</text>`,
      );
    }
    if (item.label && (index % showLabelEvery === 0 || isMax)) {
      parts.push(
        `<text x="${formatNumber(cx)}" y="${formatNumber(baseline + 17)}" text-anchor="middle" font-family="${escapeXml(FONT_STACKS.mono)}" font-size="10" font-weight="${isMax ? 600 : 400}" fill="${escapeXml(isMax ? theme.color('text') : theme.color('muted'))}">${escapeXml(item.label)}</text>`,
      );
    }
  });

  return parts.join('');
}
