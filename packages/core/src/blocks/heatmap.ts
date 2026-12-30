import { escapeXml, formatNumber } from '../text.js';
import { FONT_STACKS, HEAT } from '../tokens.js';
import type { HeatmapDay, HeatmapLayer } from '../types.js';
import { safeIdPart, type BlockContext } from './context.js';

const MONTH_SHORT = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

function emptyDay(index: number): HeatmapDay {
  return { date: `empty-${index}`, count: 0, level: 0 };
}

export function renderHeatmap(layer: HeatmapLayer, context: BlockContext): string {
  const { props } = layer;
  const { theme, prefix } = context;
  const weeks = props.weeks ?? 52;
  const totalCells = weeks * 7;
  let days = (props.days ?? []).slice(-totalCells);
  if (days.length < totalCells) {
    const pad = Array.from({ length: totalCells - days.length }, (_, index) => emptyDay(index));
    days = [...pad, ...days];
  }
  const id = `${prefix}-${safeIdPart(layer.id)}-heat`;
  const ramp = HEAT[theme.name === 'paper' ? 'paper' : 'dusk'];
  const cell = 12;
  const gap = 3;
  const gridWidth = weeks * (cell + gap) - gap;
  const x0 = Math.max(0, Math.min(44, (layer.w - gridWidth) / 2));
  const y0 = props.eyebrow || props.meta ? 62 : 34;
  const parts: string[] = [];
  const topY = 12;

  if (props.eyebrow) {
    parts.push(
      `<text x="${formatNumber(x0)}" y="${topY + 4}" font-family="${escapeXml(FONT_STACKS.mono)}" font-size="10.5" font-weight="500" letter-spacing="1.4" fill="${escapeXml(theme.color('accent'))}">${escapeXml(props.eyebrow.toUpperCase())}</text>`,
    );
  }
  if (props.meta) {
    parts.push(
      `<text x="${formatNumber(layer.w - x0)}" y="${topY + 4}" text-anchor="end" font-family="${escapeXml(FONT_STACKS.mono)}" font-size="10.5" letter-spacing="0.6" fill="${escapeXml(theme.color('muted'))}">${escapeXml(props.meta)}</text>`,
    );
  }

  const animate = !context.static;
  if (animate) {
    const cls = `${id}-cell`;
    context.addCss(
      `@keyframes ${id}-pop-kf { 0% { opacity: 0; transform: scale(0.3); } 70% { opacity: 1; transform: scale(1.15); } 100% { opacity: 1; transform: scale(1); } }\n.${cls} { transform-box: fill-box; transform-origin: center; animation: ${id}-pop-kf 0.4s ease-out both; }\n@media (prefers-reduced-motion: reduce) { .${cls} { animation: none !important; } }`,
    );
  }
  const cellClass = `${id}-cell`;
  const activeColor = props.color ? theme.color(props.color) : undefined;
  let monthCursor = '';
  const monthLabels: Array<{ x: number; label: string }> = [];
  let maxDelay = 0;
  days.forEach((day, index) => {
    const col = Math.floor(index / 7);
    const row = index % 7;
    const x = x0 + col * (cell + gap);
    const y = y0 + row * (cell + gap);
    const level = Math.max(0, Math.min(5, Math.round(day.level)));
    const isEmpty = day.date.startsWith('empty-');
    const fill = isEmpty
      ? theme.color('surface')
      : activeColor && level > 0
        ? activeColor
        : ramp[level] ?? ramp[0];
    const opacity = isEmpty ? ' opacity="0.45"' : '';
    const delay = animate ? ` style="animation-delay:${Math.min(0.9, index * 0.0022).toFixed(3)}s"` : '';
    maxDelay = index;
    if (!isEmpty) {
      const date = new Date(`${day.date}T00:00:00Z`);
      const monthKey = Number.isNaN(date.getTime()) ? '' : `${date.getUTCFullYear()}-${date.getUTCMonth()}`;
      const dayOfMonth = Number.isNaN(date.getTime()) ? 1 : date.getUTCDate();
      if (monthKey && monthKey !== monthCursor) {
        monthCursor = monthKey;
        if (dayOfMonth <= 7) {
          const label = MONTH_SHORT[date.getUTCMonth()] ?? '';
          const last = monthLabels[monthLabels.length - 1];
          if (label && (!last || x - last.x >= 30)) monthLabels.push({ x, label });
        }
      }
    }
    parts.push(
      `<rect${animate && !isEmpty ? ` class="${cellClass}"${delay}` : ''} x="${formatNumber(x)}" y="${formatNumber(y)}" width="${cell}" height="${cell}" rx="3" fill="${escapeXml(fill)}"${opacity}><title>${escapeXml(isEmpty ? '' : `${day.date}: ${day.count} contributions`)}</title></rect>`,
    );
  });
  void maxDelay;

  const gridBottom = y0 + 7 * (cell + gap) - gap;
  const labelY = gridBottom + 18;
  if (props.showMonths !== false) {
    for (const item of monthLabels) {
      parts.push(
        `<text x="${formatNumber(item.x)}" y="${formatNumber(labelY)}" font-family="${escapeXml(FONT_STACKS.mono)}" font-size="10" fill="${escapeXml(theme.color('muted'))}">${escapeXml(item.label)}</text>`,
      );
    }
  }
  if (props.showLegend !== false) {
    const legendLevels = [0, 2, 4, 5];
    const swatch = 10;
    const gapSwatch = 3;
    const legendWidth = legendLevels.length * (swatch + gapSwatch) - gapSwatch;
    const moreWidth = 34;
    const lessWidth = 30;
    // Month labels and the legend both sit on the right edge of the grid.
    // Drop the legend to its own row whenever months are shown so the labels
    // never overlap, and keep them inline when months are hidden.
    const legendY = props.showMonths !== false ? labelY + 17 : labelY;
    const startX = Math.max(x0, layer.w - x0 - legendWidth - moreWidth - lessWidth - 8);
    parts.push(
      `<text x="${formatNumber(startX)}" y="${formatNumber(legendY)}" font-family="${escapeXml(FONT_STACKS.mono)}" font-size="9.5" fill="${escapeXml(theme.color('muted'))}">Less</text>`,
    );
    legendLevels.forEach((level, index) => {
      parts.push(
        `<rect x="${formatNumber(startX + lessWidth + index * (swatch + gapSwatch))}" y="${formatNumber(legendY - 9)}" width="${swatch}" height="${swatch}" rx="2.5" fill="${escapeXml(activeColor && level > 0 ? activeColor : ramp[level] ?? ramp[0])}"/>`,
      );
    });
    parts.push(
      `<text x="${formatNumber(startX + lessWidth + legendWidth + 8)}" y="${formatNumber(legendY)}" font-family="${escapeXml(FONT_STACKS.mono)}" font-size="9.5" fill="${escapeXml(theme.color('muted'))}">More</text>`,
    );
  }

  return parts.join('');
}
